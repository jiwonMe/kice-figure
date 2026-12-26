import { t as tr } from "../i18n/index.js";
import type {PeriodChartMark, PeriodRow} from "./period-types.js";
import {periodLayout} from "./period-geometry.js";
import {address, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";

export function makePeriod(cx: number, cy: number, k = 1): PeriodChartMark {
  const gap = {kind: "hatch" as const, angle: 0, spacing: 7 * k, size: 0.82 * k};
  return {
    type: "periodChart",
    x: cx - 189 * k,
    y: cy - 69 * k,
    length: 436 * k,
    max: 100,
    heading: 73 * k,
    fontSize: 19 * k,
    strokeWidth: 1.1 * k,
    rows: [
      {
        thickness: 54 * k,
        title: {text: "지질\n시대"},
        periods: [{end: 59, label: {text: "고생대"}}, {label: {text: "중생대"}}],
      },
      {
        thickness: 54 * k,
        title: {text: "지질\n계통"},
        periods: [
          {end: 15, label: {text: "A"}},
          {end: 30, pattern: {...gap}},
          {end: 59, label: {text: "B"}},
          {end: 73, pattern: {...gap}},
          {label: {text: "C"}},
        ],
      },
    ],
    key: {x: 368 * k, y: 132 * k, width: 28 * k, height: 17 * k, label: {text: "결층"}, pattern: {...gap}},
  };
}
export function makeColumn(cx: number, cy: number, k = 1): PeriodChartMark {
  return {
    type: "periodChart",
    vertical: true,
    x: cx - 53 * k,
    y: cy - 112 * k,
    length: 224 * k,
    max: 300,
    fontSize: 17 * k,
    strokeWidth: k,
    rows: [
      {
        thickness: 157 * k,
        periods: [
          {end: 36},
          {end: 66, fill: "#ccc", label: {text: "A", dx: 105 * k, leader: true}},
          {end: 120},
          {end: 168, pattern: {kind: "hatch", angle: -45, spacing: 6 * k}, label: {text: "B", haloWidth: 4 * k}},
          {end: 252},
          {end: 286, fill: "#888", label: {text: "C", dx: 105 * k, leader: true}},
          {},
        ],
      },
    ],
    ticks: [0, 66, 252, 300].map((at) => ({at, label: {text: String(at), dx: -21 * k}})),
    title: {text: "시간", dx: -72 * k},
  };
}
export function periodPart(m: PeriodChartMark, key: string) {
  const [kind, a, b] = key.split(":"),
    i = Number(a),
    j = Number(b);
  if (kind === "diagram" || (kind === "key" && m.key) || (kind === "title" && m.title))
    return {kind, i: 0, j: 0} as const;
  if (kind === "tick" && m.ticks?.[i]) return {kind, i, j: 0} as const;
  if (kind === "row" && m.rows[i]) return {kind, i, j: 0} as const;
  if (kind === "period" && m.rows[i]?.periods[j]) return {kind, i, j} as const;
}
/** Midpoints are in domain units, independent of the printed scale. */
export function splitPeriod(m: PeriodChartMark, i: number, j: number) {
  const {from, to} = periodLayout(m).rows[i].periods[j];
  const next = structuredClone(m),
    list = next.rows[i].periods;
  const right = {...list[j]};
  delete right.label;
  if (right.pattern) right.pattern = {...right.pattern};
  list[j].end = (from + to) / 2;
  list.splice(j + 1, 0, right);
  return {key: "period:" + i + ":" + (j + 1), next};
}
export function addPeriodRow(m: PeriodChartMark, i: number) {
  const next = structuredClone(m),
    row = next.rows[i];
  const after = i + (row.titleSpan ?? 1);
  const newRow: PeriodRow = {
    thickness: row.thickness,
    periods: row.periods.map(({end}) => (end === undefined ? {} : {end})),
  };
  const header = next.rows.find((q, j) => j < after && j + (q.titleSpan ?? 1) > after);
  if (header) header.titleSpan!++;
  next.rows.splice(after, 0, newRow);
  return {key: "row:" + after, next};
}
export function removePeriodPart(m: PeriodChartMark, key: string) {
  const q = periodPart(m, key);
  if (!q || q.kind === "diagram") return m;
  const {kind, i, j} = q,
    next = structuredClone(m);
  if (kind === "title" || kind === "key") delete next[kind];
  else if (kind === "tick") next.ticks!.splice(i, 1);
  else if (kind === "row") {
    if (m.rows.length === 1) return m;
    const h = next.rows.find((r, k) => k <= i && k + (r.titleSpan ?? 1) > i);
    if (h?.titleSpan && h.titleSpan > 1) {
      h.titleSpan--;
      if (h === next.rows[i]) {
        const {periods, thickness} = next.rows[i + 1];
        next.rows[i + 1] = {...h, periods, thickness};
      }
    }
    next.rows.splice(i, 1);
  } else {
    const list = next.rows[i].periods;
    if (list.length === 1) return m;
    const [p] = list.splice(j, 1);
    if (j > 0) {
      if (j === list.length) delete list[j - 1].end;
      else list[j - 1].end = p.end;
    }
  }
  return next;
}
export function resizeDomain(m: PeriodChartMark, min: number, max: number) {
  if (max <= min) throw RangeError(tr('끝값은 시작값보다 커야 합니다.'));
  const next = structuredClone(m),
    first = m.min ?? 0;
  const map = (v: number) => min + (max - min) * ((v - first) / (m.max - first));
  for (const row of next.rows) for (const p of row.periods) if (p.end !== undefined) p.end = map(p.end);
  for (const t of next.ticks ?? []) t.at = map(t.at);
  return {...next, min, max};
}

/** A shared boundary moves together until detached. A free boundary
 * magnetises to nearby ticks and to periods in neighbouring rows. */
export function moveBoundary(m: PeriodChartMark, i: number, j: number, target: number, free = false, snap = 5) {
  const {rows, scale, min, max} = periodLayout(m),
    p = rows[i].periods[j];
  if (p.final) return m;
  const next = structuredClone(m),
    v = p.to;
  let lo = min,
    hi = max;
  const linked = rows.flatMap(({periods}) => periods.filter((q) => !q.final && q.to === v && (!free || q === p)));
  for (const q of linked) {
    lo = Math.max(lo, q.from);
    hi = Math.min(hi, rows[q.i].periods[q.j + 1].to);
  }
  const minWidth = Math.min((v - lo) * 0.5, (hi - v) * 0.5, 0.5 / scale);
  const value = Math.min(hi - minWidth, Math.max(lo + minWidth, target));
  let chosen = value,
    best = snap / scale;
  if (!free)
    for (const t of [...rows.flatMap((r) => r.periods.map((q) => q.to)), ...(m.ticks?.map((q) => q.at) ?? [])]) {
      if (t !== v && t > lo && t < hi && Math.abs(t - value) < best) {
        chosen = t;
        best = Math.abs(t - value);
      }
    }
  for (const q of linked) next.rows[q.i].periods[q.j].end = chosen;
  return next;
}
export function periodSheet(m: PeriodChartMark, i: number, base: Path): Sheet {
  const {periods} = periodLayout(m).rows[i];
  return {
    headers: [tr("시작"), tr("끝"), tr("구간 표기"), tr("채움색")],
    rows: periods.map(({p, from, to, final}) => [
      {value: from, locked: true},
      {value: to, locked: final},
      {value: p.label?.text},
      {value: p.fill},
    ]),
    write(start, matrix) {
      const rows = structuredClone(m.rows);
      matrix.forEach((r, u) =>
        r.forEach((value, v) => {
          const y = start.row + u,
            x = start.col + v,
            p = rows[i].periods[y];
          if (!p || x < 1 || x > 3) return;
          if (x === 1 && !periods[y].final) {
            if (!value.trim() || !Number.isFinite(Number(value))) throw Error(tr('{0}에 숫자를 입력하세요.', address(y, x)));
            p.end = Number(value);
          }
          if (x === 2) p.label = {...p.label, text: value};
          if (x === 3) {
            if (value.trim()) p.fill = value.trim();
            else delete p.fill;
          }
        }),
      );
      try {
        periodLayout({...m, rows});
      } catch {
        throw Error(tr('경계는 시간축의 시작과 끝 사이에서 순서대로 커져야 합니다.'));
      }
      return [[[...base, "rows"], rows]];
    },
  };
}
