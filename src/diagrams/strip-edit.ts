import { t as tr } from "../i18n/index.js";
import type {IntervalStripMark, StripAnchor, StripRow, StripSpan} from "./strip-types.js";
import {stripLayout} from "./strip-geometry.js";
import {nextId, scienceSheet} from "../science-edit.js";
import type {Path} from "../workspace/figure-path.js";
const precise = (v: number) => +v.toFixed(5);
export function stripPart(m: IntervalStripMark, key: string) {
  if (key === "diagram" || (key === "envelope" && m.envelope)) return {kind: key, i: 0, j: 0} as const;
  const i = m.rows.findIndex((q) => key === "rows:" + q.id);
  if (i >= 0) return {kind: "rows", i, j: 0} as const;
  const b = /^bands:(\d+):(\d+)$/.exec(key);
  if (b && m.rows[+b[1]]?.bands[+b[2]]) return {kind: "bands", i: +b[1], j: +b[2]} as const;
  const s = m.sites?.findIndex((q) => key === "sites:" + q.id) ?? -1;
  if (s !== -1) return {kind: "sites", i: m.rows.findIndex((q) => q.id === m.sites![s].row), j: s} as const;
  if (/^spans:\d+$/.test(key)) {
    const j = Number(key.slice(6)),
      span = m.spans?.[j];
    if (span) return {kind: "spans", i: m.rows.findIndex((q) => q.id === span.row), j} as const;
  }
}

const ends = ["from", "to"] as const;
export function removeStripPart(m: IntervalStripMark, key: string): IntervalStripMark {
  const part = stripPart(m, key);
  if (!part || part.kind === "diagram") return m;
  const next = structuredClone(m),
    {i, j} = part,
    r = next.rows[i];
  const {spans} = stripLayout(m);
  const detach = (id: string) => {
    const site = next.sites!.find((q) => q.id === id)!;
    for (const s of next.spans ?? []) for (const k of ends) if (s[k] === id) s[k] = site.at;
    next.sites = next.sites!.filter((q) => q.id !== id);
  };
  switch (part.kind) {
    case "envelope":
      delete next.envelope;
      break;
    case "rows": {
      if (next.rows.length === 1) return m;
      for (const s of next.sites ?? []) if (s.row === r.id) detach(s.id);
      next.rows.splice(i, 1);
      for (const t of next.sites ?? []) if (t.reading) t.reading.rows = t.reading.rows.filter((id) => id !== r.id);
      for (const t of next.rows) if (t.rungs?.row === r.id) delete t.rungs;
      if (next.spans) next.spans = next.spans.filter((s) => s.row !== r.id);
      break;
    }
    case "sites":
      detach(m.sites![j].id);
      break;
    case "spans":
      next.spans!.splice(j, 1);
      break;
    case "bands": {
      if (r.bands.length <= 1) return m;
      const last = j === r.bands.length - 1,
        lost = last ? j : j + 1;
      // The neighbour inherits the freed space. A bracket anchored to the
      // disappearing boundary becomes a free point, preserving its position.
      if (last) r.bands[j - 1].end = r.bands[j].end;
      r.bands.splice(j, 1);
      if (!j) delete r.bands[0].gap;
      for (const [n, s] of (next.spans ?? []).entries())
        if (s.row === r.id)
          for (const k of ends) {
            const a = s[k];
            if (typeof a !== "object") continue;
            if (a.edge === lost) s[k] = spans[n][k];
            else if (a.edge > lost) a.edge--;
          }
      break;
    }
  }
  return next;
}
export function splitStripBand(m: IntervalStripMark, i: number, j: number) {
  const next = structuredClone(m),
    row = next.rows[i],
    b = row.bands[j];
  const {a, b: end} = stripLayout(m).rows[i].bands[j];
  const at = precise((a + end) / 2 / m.unit);
  if (!(at * m.unit > a && at * m.unit < end)) return {key: "bands:" + i + ":" + j, next: m};
  row.bands.splice(j, 0, {...b, end: at});
  delete b.gap;
  delete b.label;
  delete b.divider;
  for (const s of next.spans ?? [])
    if (s.row === row.id)
      for (const k of ends) {
        const v = s[k];
        if (typeof v === "object" && v.edge > j) v.edge++;
      }
  return {key: "bands:" + i + ":" + (j + 1), next};
}
export function addStripRow(m: IntervalStripMark, i: number, style: NonNullable<StripRow["style"]> | "copy") {
  const {fs, rows, bottom} = stripLayout(m),
    q = rows[i],
    id = nextId(m.rows, "R");
  const y = bottom + fs * (style === "axis" ? 2.7 : 1.65);
  const row: StripRow =
    style === "copy"
      ? {...structuredClone(q.r), id, y}
      : {
          id,
          y,
          style,
          start: q.r.start,
          height: fs * (style === "axis" ? 0.085 : style === "bar" ? 0.37 : 1.28),
          bands: [{end: q.edges.at(-1)!, fill: style === "bar" ? "black" : style === "arrow" ? "#ddd" : "white"}],
        };
  delete row.rungs;
  const next = {...m, rows: [...m.rows, row]};
  if (style === "copy" && m.sites)
    next.sites = m.sites.map((s) =>
      s.reading?.rows.includes(q.r.id) ? {...s, reading: {...s.reading, rows: [...s.reading.rows, id]}} : s,
    );
  return {key: "rows:" + id, next};
}
export function addStripSite(m: IntervalStripMark, i: number) {
  const {fs, rows} = stripLayout(m),
    row = rows[i],
    id = nextId(m.sites ?? [], "E");
  const lo = row.edges[0],
    hi = row.edges.at(-1)!;
  const inside = (m.sites ?? []).filter((q) => q.row === row.r.id && q.at > lo && q.at < hi).map((q) => q.at);
  const anchors = [lo, ...inside.sort((a, b) => a - b), hi];
  let size = 0,
    at = lo;
  for (const [j, q] of anchors.slice(1).entries())
    if (q - anchors[j] > size) {
      at = (q + anchors[j]) / 2;
      size = q - anchors[j];
    }
  const site = {id, row: row.r.id, at: precise(at), radius: fs * 0.17, caption: {text: id, dy: row.half + fs * 0.93}};
  return {key: "sites:" + id, next: {...m, sites: [...(m.sites ?? []), site]}};
}
export function addStripSpan(m: IntervalStripMark, i: number, style: NonNullable<StripSpan["style"]>, band?: number) {
  const {fs, rows, spans} = stripLayout(m),
    r = rows[i],
    row = r.r.id;
  const from = band ?? 0,
    to = band !== undefined ? band + 1 : r.edges.length - 1;
  const side = style === "dimension" ? "top" : "bottom";
  const above = spans.filter(
    (q) => q.row.r.id === row && q.spec.side === side && q.from < r.edges[to] && q.to > r.edges[from],
  );
  const gap = above.length ? Math.max(...above.map((q) => q.gap)) + fs * 1.68 : undefined;
  const span: StripSpan = {row, side, style, from: {edge: from}, to: {edge: to}, gap, label: {text: "A"}};
  return {key: "spans:" + spans.length, next: {...m, spans: [...(m.spans ?? []), span]}};
}
export function stripSnap(
  m: IntervalStripMark,
  index: number,
  key: "from" | "to",
  v: number,
  snap = true,
): StripAnchor {
  const g = stripLayout(m),
    q = g.spans[index];
  const low = key === "from",
    other = low ? q.to : q.from;
  const valid = (x: number) => (low ? x < other : x > other);
  const options: StripAnchor[] = [...q.row.edges.map((_, edge) => ({edge})), ...g.sites.map((q) => q.spec.id)];
  const value = (a: StripAnchor) => g.value(q.row, a);
  if (snap) {
    const nearest = options
      .filter((t) => valid(value(t)))
      .sort((a, b) => Math.abs(value(a) - v) - Math.abs(value(b) - v))[0];
    if (nearest !== undefined && Math.abs(value(nearest) - v) * m.unit <= Math.min(g.fs * 0.32, 7)) return nearest;
  }
  const proposed = precise(v);
  return valid(proposed) ? proposed : other + (low ? -1 : 1) * Math.min(0.5 / m.unit, (q.to - q.from) / 2);
}
/** Clamp interactive drags at the first invalid layout, including dependent
 * brackets, gaps, arrowheads and bridges to other rows. */
export function stripLimit(
  m: IntervalStripMark,
  original: number,
  target: number,
  mutate: (n: IntervalStripMark, v: number) => void,
) {
  const next = structuredClone(m);
  const valid = (v: number) => {
    mutate(next, v);
    try {
      stripLayout(next);
      return true;
    } catch {
      return false;
    }
  };
  target = precise(target);
  if (valid(target)) return target;
  let good = original,
    bad = target;
  for (let i = 0; i < 22; i++) {
    const mid = (good + bad) / 2;
    if (valid(mid)) good = mid;
    else bad = mid;
  }
  return valid(precise(good)) ? precise(good) : good;
}
export function stripSheets(m: IntervalStripMark, base: Path, i: number) {
  const sites = scienceSheet(
    m.sites ?? [],
    [...base, "sites"],
    [
      {key: "id", name: "지점", locked: true},
      {key: "row", name: "행", locked: true},
      {key: "at", name: "위치", numeric: true},
    ],
    (sites) => {
      stripLayout({...m, sites});
    },
  );
  const row = m.rows[i];
  const bands = scienceSheet(
    row.bands,
    [...base, "rows", i, "bands"],
    [
      {key: "end", name: "끝 위치", numeric: true},
      {key: "gap", name: "앞 간격", numeric: true, optional: true},
      {key: "fill", name: "색", optional: true},
      {key: "highlight", name: "밝은 색", optional: true},
    ],
    (bands) => {
      if (bands.some((q) => (q.gap ?? 0) < 0)) throw Error(tr('간격은 음수가 될 수 없습니다.'));
      stripLayout({...m, rows: m.rows.map((r, k) => (k === i ? {...r, bands} : r))});
    },
  );
  return {sites, bands};
}
export function toggleReading(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id];
}
export function makeReadingStrip(x: number, y: number, k = 1): IntervalStripMark {
  return {
    type: "intervalStrip",
    x: x - 128 * k,
    y,
    fontSize: 23 * k,
    strokeWidth: k,
    unit: 2.4 * k,
    rows: ["A", "B"].map((id, i) => ({
      id,
      y: (i * 54 - 12) * k,
      height: 47 * k,
      bands: [{end: 100, fill: "white"}],
      strokeWidth: 1.28 * k,
      label: {text: id, dx: 143 * k, dy: -23.5 * k},
    })),
    sites: ["Ⅰ", "Ⅱ", "Ⅲ"].map((id, i) => ({
      id,
      at: 20 + 30 * i,
      row: "A",
      label: {text: id},
      arrow: 26 * k,
      arrowFrom: "top",
      head: 10 * k,
      reading: {width: 13 * k, rows: i === 0 ? ["A"] : i === 1 ? ["B"] : ["A", "B"]},
    })),
  };
}

export function makeIntervalStrip(x: number, y: number, k = 1, timeline = false): IntervalStripMark {
  const base = {
    type: "intervalStrip" as const,
    x: x - 208 * k,
    y: y - (timeline ? 13 : 3) * k,
    unit: 4.16 * k,
    fontSize: 21 * k,
    strokeWidth: 1.13 * k,
  };
  if (timeline) {
    const sites = [12, 49, 85].map((at, i) => ({
      id: "E" + (i + 1),
      at,
      row: "R1",
      radius: 4 * k,
      arrow: 37 * k,
      caption: {text: ["첫 번째 사건", "두 번째 사건", "세 번째 사건"][i], dy: 54 * k},
    }));
    return {
      ...base,
      rows: [{id: "R1", style: "axis", height: 2.3 * k, bands: [{end: 100}], y: 0, label: {text: "시간", dy: 19 * k}}],
      sites,
      spans: sites
        .slice(1)
        .map((s, i) => ({
          row: "R1",
          from: sites[i].id,
          to: s.id,
          side: "top",
          style: "dimension",
          label: {text: i ? "B" : "A"},
        })),
    };
  }
  return {
    ...base,
    rows: [
      {
        id: "R1",
        style: "tube",
        height: 32 * k,
        y: -32 * k,
        strokeWidth: 1.17 * k,
        bands: [
          {end: 27, fill: "#999", highlight: "#eee", label: {text: "A"}},
          {end: 62, fill: "#eee", label: {text: "B"}},
          {end: 100, label: {text: "C"}},
        ],
      },
      {
        id: "R2",
        style: "bar",
        y: 46 * k,
        height: 10 * k,
        bands: [
          {end: 50, fill: "#999"},
          {end: 100, fill: "#333", gap: 3 * k},
        ],
      },
    ],
    spans: [
      {row: "R1", from: {edge: 0}, to: {edge: 2}, side: "top", style: "square", label: {text: "구간 Ⅰ"}},
      {row: "R2", from: {edge: 1}, to: {edge: 2}, side: "bottom", label: {text: "구간 Ⅱ"}},
    ],
  };
}
