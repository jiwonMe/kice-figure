import type {IntervalStripMark, StripAnchor, StripRow} from "./strip-types.js";
import {between} from "../graphics/diagram-vector.js";
import {cubicSegment} from "../graphics/cubic.js";
import {ellipse, projectedArc, xy} from "../graphics/projected.js";

export function stripRow(r: StripRow, unit: number, fs: number) {
  const {y, height: h, style = "bar", curve} = r;
  const edges = [r.start ?? 0, ...r.bands.map((b) => b.end)];
  if (style === "axis" && r.bands.length !== 1) throw Error("An axis has one interval. Use sites to divide it.");
  if ((style === "arrow" || style === "axis") && curve) throw Error("Only bars and tubes can bend.");
  if (!r.bands.length || edges.some((x, i) => i > 0 && x <= edges[i - 1]))
    throw RangeError("Strip boundaries must increase");
  const last = edges.length - 1,
    left = edges[0] * unit,
    right = edges[last] * unit,
    w = right - left;
  const tube = style === "tube",
    axis = style === "axis",
    half = axis ? 0 : h / 2;
  const cap = tube ? (r.cap ?? h * 0.2) : 0;
  const head = style === "arrow" ? Math.min(w * 0.5, r.head ?? h * 1.69) : 0;
  const k = curve?.out ?? 0,
    l = curve?.in ?? 0,
    e = curve?.end ?? 0;
  const center = cubicSegment({x: left, y, out: {x: w / 3, y: k}}, {x: right, y: y + e, in: {x: -w / 3, y: l - e}});
  const at = (x: number, dy = 0) => ({x, y: center.at((x - left) / w).y + dy});
  const slope = (t: number) => (3 * ((1 - t) ** 2 * k + 2 * (1 - t) * t * (l - k) + t * t * (e - l))) / w;
  // The cubic is linear in X. This restricts it exactly at each boundary,
  // so adjacent bands meet even when the parent strip is bent.
  function edge(a: number, b: number, dy: number) {
    const u = at(a, dy),
      v = at(b, dy),
      d = (b - a) / 3;
    if (!curve) return "L" + xy(v);
    return (
      "C" +
      [
        xy({x: a + d, y: u.y + d * slope((a - left) / w)}),
        xy({x: b - d, y: v.y - d * slope((b - left) / w)}),
        xy(v),
      ].join(" ")
    );
  }
  function seam(x: number, down: boolean) {
    if (!cap) return "L" + xy(at(x, down ? half : -half));
    const c = at(x);
    return projectedArc(
      (u, v) => ({x: c.x + cap * u * (r.face === "left" ? -1 : 1), y: c.y - v * half}),
      down ? 90 : -90,
      down ? 180 : -180,
      true,
    );
  }
  function region(a: number, b: number, tip = 0) {
    if (axis) return "M" + xy(at(a)) + edge(a, b, 0);
    const head = tip ? "L" + [at(b, -h), at(b + tip), at(b, h), at(b, half)].map(xy).join("L") : seam(b, true);
    return "M" + xy(at(a, -half)) + edge(a, b, -half) + head + edge(b, a, half) + seam(a, false) + "Z";
  }
  const bands = r.bands.map((spec, i) => {
    const a = edges[i] * unit + (spec.gap ?? 0),
      b = edges[i + 1] * unit - (i === last - 1 ? head : 0);
    if (!(b > a)) throw RangeError("A gap or arrowhead consumes its entire band");
    const d = region(a, b, i === last - 1 ? head : 0);
    const divider = "M" + xy(at(a, -half)) + seam(a, true);
    return {spec, d, divider, a, b, mid: at((a + b) / 2)};
  });
  const start = at(left),
    end = at(right),
    d = region(left, right - head, head);
  const tip = tube ? ellipse(r.face === "left" ? start : end, cap, half) : undefined;
  const output =
    r.output &&
    (() => {
      const {gap = fs * 0.69, dy = 0, length} = r.output;
      const start = {x: end.x + gap, y: end.y + dy};
      return {
        start,
        end: {x: start.x + length, y: start.y},
        mid: {x: start.x + length / 2, y: start.y},
        gap,
        dy,
        length,
      };
    })();
  const strokeWidth = r.strokeWidth ?? (style === "bar" ? 0 : 1.12);
  return {
    r,
    style,
    edge,
    edges,
    output,
    left,
    right,
    w,
    h,
    half,
    head,
    cap,
    at,
    center,
    start,
    end,
    d,
    tip,
    strokeWidth,
    bands,
    mid: at((left + right) / 2),
    labelGap: fs * 0.98,
  };
}
export type StripRowLayout = ReturnType<typeof stripRow>;

function brace(row: StripRowLayout, a: number, b: number, shift: number, depth: number) {
  const p = (x: number, y: number) => xy(row.at(x, shift + y));
  const w = Math.min((b - a) * 0.2, Math.abs(depth) * 1.09),
    mid = (a + b) / 2;
  return (
    "M" +
    p(a, -depth) +
    "Q" +
    p(a, 0) +
    " " +
    p(a + w, 0) +
    row.edge(a + w, mid - w, shift) +
    "Q" +
    p(mid, 0) +
    " " +
    p(mid, depth) +
    "Q" +
    p(mid, 0) +
    " " +
    p(mid + w, 0) +
    row.edge(mid + w, b - w, shift) +
    "Q" +
    p(b, 0) +
    " " +
    p(b, -depth)
  );
}
export function stripLayout(m: IntervalStripMark) {
  const fs = m.fontSize ?? 25,
    unit = m.unit;
  const rows = m.rows.map((r) => stripRow(r, unit, fs));
  function find(id: string) {
    const row = rows.find((q) => q.r.id === id);
    if (!row) throw Error("Unknown strip row: " + id);
    return row;
  }
  if (!rows.length || new Set(m.rows.map((q) => q.id)).size !== rows.length)
    throw Error("Distinct strip row IDs are required");
  const sites = (m.sites ?? []).map((spec) => {
    const row = find(spec.row),
      pos = row.at(spec.at * unit);
    const sign = spec.arrowFrom === "top" ? -1 : 1;
    const tick = spec.tick ?? 0,
      tail = sign * (row.half + (spec.arrow ?? 0));
    const reading = spec.reading;
    if (reading) for (const id of reading.rows) find(id);
    const stripes = reading
      ? rows.flatMap((other) => {
          if (other.style === "axis") return [];
          const a = Math.max(other.left, pos.x - reading.width / 2),
            b = Math.min(other.right, pos.x + reading.width / 2);
          if (!(b > a)) return [];
          const gap = Math.min(other.half, other.strokeWidth / 2);
          const h = other.half - gap;
          const path =
            "M" + xy(other.at(a, -h)) + other.edge(a, b, -h) + "L" + xy(other.at(b, h)) + other.edge(b, a, h) + "Z";
          return [{row: other.r.id, path, mid: other.at((a + b) / 2), enabled: reading.rows.includes(other.r.id)}];
        })
      : [];
    return {
      spec,
      row,
      pos,
      tick,
      tail,
      sign,
      stripes,
      top: -Math.max(row.half, -tail, tick / 2) - fs * 0.69,
      bottom: Math.max(row.half, tail, tick / 2) + fs * 0.55,
    };
  });
  if (new Set(sites.map((q) => q.spec.id)).size !== sites.length) throw Error("Distinct site IDs are required");
  function value(row: StripRowLayout, a: StripAnchor) {
    if (typeof a === "number") return a;
    const v = typeof a === "string" ? sites.find((q) => q.spec.id === a)?.spec.at : row.edges[a.edge];
    if (v === undefined) throw Error("Unknown site or strip boundary");
    return v;
  }
  const spans = (m.spans ?? []).map((spec) => {
    const row = find(spec.row),
      from = value(row, spec.from),
      to = value(row, spec.to);
    if (!(to > from)) throw RangeError("A strip interval must have positive length");
    const sign = spec.side === "top" ? -1 : 1,
      style = spec.style ?? "brace";
    const depth = spec.depth ?? fs * (style === "brace" ? 0.15 : style === "square" ? 0.33 : 0.44);
    const gap = spec.gap ?? fs * (style === "dimension" ? 0.85 : style === "brace" ? 0.34 : 0.5);
    const inset = Math.min((to - from) * unit * 0.45, spec.inset ?? 0);
    const shift = sign * (row.half + gap),
      a = row.at(from * unit + inset, shift),
      b = row.at(to * unit - inset, shift);
    const follow = row.r.curve && style !== "dimension" ? (x: number, y: number) => row.at(x, shift + y) : undefined;
    if (style === "dimension" && row.r.curve) {
      const samples = Array.from({length: 33}, (_, i) => sign * row.at(a.x + ((b.x - a.x) * i) / 32, shift).y);
      a.y = b.y = sign * Math.max(...samples);
    }
    const mid = follow ? follow((a.x + b.x) / 2, 0) : between(a, b),
      length = Math.hypot(b.x - a.x, b.y - a.y);
    const d =
      style === "brace"
        ? brace(row, a.x, b.x, shift, sign * depth)
        : style === "dimension"
          ? "M" + xy(a) + "L" + xy(b)
          : "M" +
            xy({...a, y: a.y - sign * depth}) +
            "L" +
            xy(a) +
            row.edge(a.x, b.x, shift) +
            "L" +
            xy({...b, y: b.y - sign * depth});
    const dy = style === "dimension" ? 0 : sign * fs * 0.76;
    return {spec, row, style, from, to, a, b, mid, d, gap, sign, depth, length, dy};
  });
  const ladders = rows.flatMap((row) => {
    const q = row.r.rungs;
    if (!q) return [];
    const other = find(q.row);
    if (row === other) throw Error("Rungs need two different rows");
    const a = Math.max(row.left, other.left),
      b = Math.min(row.right, other.right);
    if (a >= b) throw Error("Rungs require a shared horizontal interval");
    const positions = Array.from({length: q.count}, (_, i) => a + ((b - a) * (i + 0.5)) / q.count);
    return [{row, other, spec: q, positions, a, b}];
  });
  const left = Math.min(...rows.map((r) => r.left)),
    right = Math.max(...rows.map((r) => r.right));
  const top = Math.min(...rows.map((r) => r.r.y - r.half)),
    bottom = Math.max(...rows.map((r) => r.r.y + r.half));
  const center = {x: (left + right) / 2, y: (top + bottom) / 2};
  return {fs, unit, rows, sites, spans, ladders, value, center, left, right, top, bottom};
}
