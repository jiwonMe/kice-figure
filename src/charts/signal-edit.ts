import { t as tr } from "../i18n/index.js";
import {signalAxes} from "./signal-scales.js";
import type {SignalPlotMark, SampleTrace, SignalTrace, SignalKnot, SignalAxis, PeriodicTrace} from "./signal-types.js";
import {nextId, scienceSheet} from "../science-edit.js";
import {removeStep} from "./signal-steps.js";
import {splitSegment} from "../graphics/cubic.js";
import {maxCycles, waveGeometry} from "./signal-geometry.js";
import {address, display, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";

export function signalPart(m: SignalPlotMark, key: string) {
  if (key === "legend" && m.legend) return {kind: "legend", i: 0, j: 0} as const;
  if (key === "origin" || key === "xAxis" || key === "yAxis" || (key === "grid" && m.grid))
    return {kind: key, i: 0, j: 0} as const;
  const aux = /^(ticks:)?aux:(\d+)(?::(\d+))?$/.exec(key);
  if (aux) {
    const i = +aux[2],
      axis = m.aux?.[i];
    if (!axis) return;
    if (!aux[1] && !aux[3]) return {kind: "aux", i, j: 0} as const;
    if (aux[1] && axis.ticks?.[+aux[3]]) return {kind: "auxTick", i, j: +aux[3]} as const;
    return;
  }
  const tick = /^ticks:([xy]Axis):(\d+)$/.exec(key);
  if (tick) {
    const axis = tick[1] as "xAxis" | "yAxis",
      i = +tick[2];
    if (m[axis].ticks?.[i]) return {kind: "ticks", axis, i, j: 0} as const;
  }
  for (const kind of ["bands", "guides", "insets"] as const) {
    if (!key.startsWith(kind + ":")) continue;
    const i = Number(key.slice(kind.length + 1));
    if (m[kind]?.[i]) return {kind, i, j: 0} as const;
  }
  const step = /^steps:(.+):(\d+)$/.exec(key);
  if (step) {
    const i = m.series.findIndex((q) => q.id === step[1]),
      s = m.series[i],
      j = +step[2];
    if (s?.kind === "steps" && s.intervals[j]) return {kind: "steps", i, j} as const;
  }
  const probe = /^probes:(.+):(\d+)$/.exec(key);
  if (probe) {
    const i = m.series.findIndex((q) => q.id === probe[1]),
      s = m.series[i],
      j = +probe[2];
    if (s?.kind === "wave" && s.probes?.[j]) return {kind: "probes", i, j} as const;
  }
  const match = /^knots:(.+):(\d+)$/.exec(key);
  if (match) {
    const i = m.series.findIndex((q) => q.id === match[1]),
      s = m.series[i],
      j = +match[2];
    if (s?.kind === "curve" && s.knots[j]) return {kind: "knots", i, j} as const;
  }
  if (key.startsWith("series:")) {
    const i = m.series.findIndex((s) => s.id === key.slice(7));
    if (i >= 0) return {kind: "series", i, j: 0} as const;
  }
}

function withoutSample(knots: SignalKnot[], j: number) {
  const next = structuredClone(knots);
  const [removed] = next.splice(j, 1);
  const after = next[j];
  if (after && j === 0) {
    delete after.breakBefore;
    delete after.breakDash;
    delete after.breakWidth;
  } else if (removed.breakBefore && after && !after.breakBefore) {
    after.breakBefore = true;
    if (removed.breakDash) after.breakDash = removed.breakDash;
    if (removed.breakWidth) after.breakWidth = removed.breakWidth;
  }
  return next;
}

export function removeSignalPart(m: SignalPlotMark, key: string) {
  const part = signalPart(m, key);
  if (!part) return m;
  const {kind, i, j} = part,
    next = structuredClone(m);
  if (kind === "legend") {
    delete next.legend;
    return next;
  }
  if (kind === "aux") {
    const a = next.aux![i],
      key = a.axis === "x" ? "xScale" : "yScale";
    next.series = next.series.map((s) => (s.kind === "curve" && s[key] === a.id ? bindScale(m, s, a.axis) : s));
    next.aux!.splice(i, 1);
  } else if (kind === "auxTick") next.aux![i].ticks!.splice(j, 1);
  else if (kind === "grid") delete next.grid;
  else if (kind === "bands" || kind === "guides" || kind === "insets") next[kind]?.splice(i, 1);
  else if (kind === "ticks") next[part.axis].ticks!.splice(i, 1);
  else if (kind === "series") {
    const [removed] = next.series.splice(i, 1);
    for (const a of [next.xAxis, next.yAxis, ...(next.aux ?? [])])
      for (const t of a.ticks ?? []) if (t.reading?.series === removed.id) delete t.reading;
  } else if (kind === "steps") {
    const s = next.series[i];
    if (s.kind !== "steps" || s.intervals.length < 2) return m;
    next.series[i] = removeStep(s, j);
  } else if (kind === "probes") (next.series[i] as PeriodicTrace).probes!.splice(j, 1);
  else if (kind === "knots") {
    const s = next.series[i] as SampleTrace;
    if (s.knots.length <= (s.markersOnly ? 1 : 2)) return m;
    s.knots = withoutSample(s.knots, j);
  } else return m;
  return next;
}
export function splitTrace(s: SampleTrace, i: number, t = 0.5): SampleTrace {
  if (s.knots[i + 1]?.breakBefore) throw Error("Cannot split a discontinuity");
  const knots: SignalKnot[] = splitSegment(s.knots, i, t);
  const a = knots[i],
    b = knots[i + 2],
    p = knots[i + 1];
  if (a.linkX && a.linkX === b.linkX && !a.out?.x && !b.in?.x) {
    p.linkX = a.linkX;
    p.x = a.x;
  }
  if (a.linkY && a.linkY === b.linkY && !a.out?.y && !b.in?.y) {
    p.linkY = a.linkY;
    p.y = a.y;
  }
  return {...s, knots};
}
export function appendSample(s: SampleTrace): SampleTrace {
  const end = s.knots.at(-1)!,
    prev = s.knots.at(-2) ?? end;
  return {...s, knots: [...s.knots, {x: end.x + (end.x - prev.x || 1), y: end.y}]};
}
export function freezeWave(s: PeriodicTrace): SampleTrace {
  const {
    start: _,
    end: _e,
    amplitude: _a,
    crest: _c,
    period: _p,
    offset: _o,
    decay: _d,
    waveform: _f,
    taper: _t,
    probes: _r,
    ...style
  } = s;
  let {knots, probes} = waveGeometry(s);
  const marked = new Set<number>();
  for (const probe of probes.sort((a, b) => a.x - b.x)) {
    let j = knots.findIndex((k) => k.x >= probe.x);
    if (j < 0) j = knots.length - 1;
    const x = probe.x;
    if (j > 0 && knots[j].x > x) {
      const a = knots[j - 1];
      knots = splitSegment(knots, j - 1, (x - a.x) / (knots[j].x - a.x));
    }
    // Two labels may deliberately refer to the same sample.
    if (marked.has(x)) {
      const {out} = knots[j];
      delete knots[j].out;
      knots.splice(j + 1, 0, {...probe, out, breakBefore: true});
    } else knots[j] = {...knots[j], ...probe};
    marked.add(x);
  }
  return {...style, kind: "curve", knots};
}
export function waveLimits(s: PeriodicTrace) {
  const span = s.end - s.start;
  return {
    maxSpan: Math.min(s.period * maxCycles, s.decay ? 40 / Math.abs(s.decay) : Infinity),
    minPeriod: span / maxCycles,
    maxDecay: 40 / span,
  };
}
export function addTrace(m: SignalPlotMark, kind: SignalTrace["kind"]) {
  const id = nextId(m.series, "S"),
    a = m.xAxis,
    b = m.yAxis;
  const x = a.min ?? 0,
    y = b.min ?? 0,
    span = a.max - x,
    h = b.max - y;
  const mid = y + h * 0.5,
    r = h * 0.316;
  const base = {id, start: x, end: x + span * 0.84};
  const trace: SignalTrace =
    kind === "steps"
      ? {
          id,
          kind,
          start: x,
          intervals: [0.85, 0.3, 0.65].map((height, j) => ({
            end: x + (j + 1) * span * 0.28,
            value: y + h * height,
          })),
        }
      : kind === "curve"
        ? {
            id,
            kind,
            knots: [
              {x, y: mid - r},
              {x: x + span * 0.39, y: mid + r},
              {x: x + span * 0.75, y: mid},
            ],
          }
        : {...base, kind, amplitude: r, offset: mid, period: span * 0.37, crest: x + span * 0.0925};
  if (m.series.length % 2 === 1) trace.dash = [7, 4];
  return {next: {...m, series: [...m.series, trace]}, key: "series:" + id};
}

export function makeSignalPlot(cx: number, cy: number, k = 1): SignalPlotMark {
  const label = (text: string, dx: number, dy: number) => ({text, dx: dx * k, dy: dy * k});
  return {
    type: "signalPlot",
    x: cx - 165 * k,
    y: cy,
    fontSize: 21 * k,
    strokeWidth: 2.38 * k,
    xAxis: {
      unit: 71 * k,
      max: 5.46,
      ticks: [1, 2, 3, 4, 5].map((at) => ({at, label: label(String(at), 0, 18)})),
      title: label("시간 (s)", -21, 39),
    },
    yAxis: {unit: 67 * k, max: 1.63, min: -1.49, title: label("변위", -31, 3)},
    origin: label("0", -13, 12),
    series: [{kind: "wave", id: "S1", start: 0, end: 4.8, period: 2, amplitude: 1, crest: 0.5}],
  };
}

export function sampleSheet(s: SampleTrace, path: Path): Sheet {
  const rows = s.knots.map((p, i) => [
    {value: i + 1, locked: true},
    {value: p.x},
    {value: p.y},
    {value: p.label?.text},
    {value: p.dot},
    {value: p.breakBefore ? 1 : 0},
  ]);
  return {
    rows,
    headers: [tr("점"), "X", "Y", tr("표기"), tr("반지름"), tr("끊기")],
    append: () => [[path, appendSample(s).knots]],
    removeRow: (i) => (s.knots.length <= (s.markersOnly ? 1 : 2) ? [] : [[path, withoutSample(s.knots, i)]]),
    write({row, col}, matrix) {
      const next = structuredClone(s.knots);
      matrix.forEach((line, j) =>
        line.forEach((raw, i) => {
          const r = row + j,
            c = col + i,
            addr = address(r, c);
          if (c < 0 || c > 5 || r < 0 || r > next.length) throw Error(tr('{0} 표 범위를 벗어났습니다.', addr));
          if (!next[r]) next.push({x: NaN, y: NaN});
          const p: SignalKnot = next[r];
          if (rows[r] && display(rows[r][c].value) === raw) return;
          if (c === 0) throw Error(tr('{0} 점 번호는 자동으로 정해집니다.', addr));
          if (c === 3) {
            if (raw) p.label = {...p.label, text: raw};
            else delete p.label;
          } else if (c === 4 && !raw) delete p.dot;
          else if (c === 5) {
            if (raw && raw !== "0" && raw !== "1") throw Error(tr('{0} 끊기는 0 또는 1입니다.', addr));
            if (raw === "1" && r > 0) p.breakBefore = true;
            else delete p.breakBefore;
          } else {
            const v = Number(raw);
            if (!raw.trim() || !Number.isFinite(v)) throw Error(tr('{0} 숫자를 입력하세요.', addr));
            if (c === 4 && v < 0) throw Error(tr('{0} 반지름은 0 이상이어야 합니다.', addr));
            p[c === 1 ? "x" : c === 2 ? "y" : "dot"] = v;
          }
        }),
      );
      if (next.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y)))
        throw Error(tr('새 점에는 X와 Y가 모두 필요합니다.'));
      return [[path, next]];
    },
  };
}
export function waveSheet(s: PeriodicTrace, path: Path): Sheet {
  const sheet = scienceSheet(
    [s],
    path,
    [
      {key: "start", name: tr("시작"), numeric: true},
      {key: "end", name: tr("끝"), numeric: true},
      {key: "crest", name: tr("마루 X"), numeric: true},
      {key: "period", name: tr("주기"), numeric: true},
      {key: "amplitude", name: tr("진폭"), numeric: true},
      {key: "offset", name: tr("기준 Y"), numeric: true, optional: true},
      {key: "decay", name: tr("감쇠"), numeric: true, optional: true},
    ],
    (next) => waveGeometry(next[0]),
  );
  return {...sheet, write: (addr, values) => [[path, (sheet.write(addr, values)[0][1] as PeriodicTrace[])[0]]]};
}
export function axisTicks(a: Pick<SignalAxis, "min" | "max">, count: number) {
  const lo = a.min ?? 0,
    delta = (a.max - lo) / count;
  return Array.from({length: count + 1}, (_, i) => {
    const at = +(lo + i * delta).toPrecision(6);
    return {at, label: {text: String(at)}};
  });
}

export function addSignalAxis(m: SignalPlotMark, axis: "x" | "y") {
  const a = axis === "x" ? m.xAxis : m.yAxis,
    items = m.aux ?? [];
  const farSide = !(m.frame && a.farSide);
  const n = items.filter((v) => v.axis === axis && !!v.farSide === farSide).length;
  const item = {
    axis,
    id: nextId(items, axis.toUpperCase()),
    max: a.max,
    min: a.min,
    ticks: axisTicks(a, 4),
    farSide,
    offset: n * (m.fontSize ?? 26) * 3.2,
    reverse: a.reverse,
  };
  return {next: {...m, aux: [...items, item]}, key: "aux:" + items.length};
}

/** Re-express a curve on another scale without moving its printed points. */
export function bindScale(m: SignalPlotMark, s: SampleTrace, axis: "x" | "y", id?: string): SampleTrace {
  const key = axis === "x" ? "xScale" : "yScale";
  const next = {...s},
    other = axis === "x" ? "yGuide" : "xGuide";
  if (id) next[key] = id;
  else delete next[key];
  const {view} = signalAxes(m);
  const a = view(s)[axis],
    b = view(next)[axis];
  const num = (v: number) => +v.toPrecision(13);
  const absolute = (v: number) => num(b.inverse(a.position(v)));
  const relative = (v: number) => num((v * a.unit) / b.unit);
  next.knots = s.knots.map((k) => {
    const q = {...k, [axis]: absolute(k[axis])};
    if (s[key] !== id) delete q[axis === "x" ? "linkX" : "linkY"];
    if (k.in) q.in = {...k.in, [axis]: relative(k.in[axis])};
    if (k.out) q.out = {...k.out, [axis]: relative(k.out[axis])};
    const g = k[other];
    if (g?.to !== undefined) q[other] = {...g, to: absolute(g.to)};
    return q;
  });
  if (axis === "y" && s.baseline !== undefined) next.baseline = absolute(s.baseline);
  return next;
}
