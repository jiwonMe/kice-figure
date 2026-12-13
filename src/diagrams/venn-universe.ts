import type {DiagramSet, SetDiagramMark} from "../types.js";

export type Universe = {x: number; y: number; width: number; height: number; cornerRadius?: number};
type Point = {x: number; y: number};
type Span = [number, number];
export function encloseSets(m: SetDiagramMark) {
  const pad = (m.fontSize ?? 20) * 1.25;
  const x = Math.min(...m.sets.map((s) => s.x - s.rx)) - pad;
  const y = Math.min(...m.sets.map((s) => s.y - s.ry)) - pad;
  return {
    x,
    y,
    width: Math.max(...m.sets.map((s) => s.x + s.rx)) + pad - x,
    height: Math.max(...m.sets.map((s) => s.y + s.ry)) + pad - y,
    cornerRadius: pad * 0.5,
  };
}
export const corner = (b: Universe) => Math.min(b.width / 2, b.height / 2, b.cornerRadius ?? 0);

function margin(b: Universe, p: Point) {
  const r = corner(b),
    dx = Math.abs(p.x - b.x - b.width / 2) - b.width / 2 + r,
    dy = Math.abs(p.y - b.y - b.height / 2) - b.height / 2 + r;
  return r - (Math.hypot(Math.max(0, dx), Math.max(0, dy)) + Math.min(0, Math.max(dx, dy)));
}
export function membersAt(m: SetDiagramMark, p: Point) {
  const members = m.sets.filter((s) => Math.hypot((p.x - s.x) / s.rx, (p.y - s.y) / s.ry) <= 1).map((s) => s.name);
  return members.length || (m.universe && margin(m.universe, p) >= 0) ? members : undefined;
}

export function outsidePosition(sets: DiagramSet[], b: Universe) {
  const target = {x: b.x + b.width * 0.9, y: b.y + b.height * 0.16};
  const clearance = (p: Point) =>
    Math.min(
      margin(b, p),
      ...sets.map((s) => (Math.hypot((p.x - s.x) / s.rx, (p.y - s.y) / s.ry) - 1) * Math.min(s.rx, s.ry)),
    );
  const space = Math.min(b.width, b.height) * 0.075;
  if (clearance(target) >= space) return target;
  let score = -Infinity,
    best: Point | undefined;
  for (let i = 0; i < 25; i++)
    for (let j = 0; j < 25; j++) {
      const p = {x: b.x + ((i + 0.5) * b.width) / 25, y: b.y + ((j + 0.5) * b.height) / 25};
      const gap = clearance(p);
      const value =
        Math.min(1, gap / space) - 0.25 * Math.hypot((p.x - target.x) / b.width, (p.y - target.y) / b.height);
      if (gap > 0 && value > score) {
        score = value;
        best = p;
      }
    }
  return best;
}

function slab(v: number, d: number, lo: number, hi: number): Span {
  if (Math.abs(d) < 1e-12) return v < lo || v > hi ? [Infinity, -Infinity] : [-Infinity, Infinity];
  return d > 0 ? [(lo - v) / d, (hi - v) / d] : [(hi - v) / d, (lo - v) / d];
}

/** Clip a straight hatch against a rounded rectangle. Its two central
 * rectangles and four corner disks have a convex union. */
export function universeSpan(b: Universe, p: Point, d: Point): Span | undefined {
  const {x, y, width: w, height: h} = b;
  const r = corner(b);
  let start = Infinity,
    end = -Infinity;
  const add = (a: number, b: number) => {
    if (a < b) {
      start = Math.min(a, start);
      end = Math.max(b, end);
    }
  };
  function rect(dx: number, dy: number) {
    const [l, u] = slab(p.x, d.x, x + dx, x + w - dx);
    const [t, v] = slab(p.y, d.y, y + dy, y + h - dy);
    add(Math.max(l, t), Math.min(u, v));
  }
  rect(0, r);
  if (r) {
    rect(r, 0);
    for (const cx of [x + r, x + w - r])
      for (const cy of [y + r, y + h - r]) {
        const a = cx - p.x,
          c = cy - p.y,
          m = d.x * d.x + d.y * d.y;
        const center = (a * d.x + c * d.y) / m;
        const delta = (r * r) / m - ((a * d.y - c * d.x) / m) ** 2;
        if (delta > 0) add(center - Math.sqrt(delta), center + Math.sqrt(delta));
      }
  }
  if (start < end) return [start, end];
}
