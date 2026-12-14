import type {DiagramPoint as Vec} from "../diagram-types.js";

const tau = Math.PI * 2;
const eps = 1e-7;
export type Edge = {a: Vec; b: Vec; arc?: {center: Vec; radius: number; start: number; sweep: number}};
const length = (a: Vec, b: Vec) => Math.hypot(b.x - a.x, b.y - a.y);
const onCircle = (center: Vec, r: number, t: number) => ({
  x: center.x + r * Math.cos(t),
  y: center.y + r * Math.sin(t),
});
export const circleEdge = (center: Vec, radius: number, start = 0, sweep = tau): Edge => ({
  a: onCircle(center, radius, start),
  b: onCircle(center, radius, start + sweep),
  arc: {center, radius, start, sweep},
});
export function polyline(points: Vec[], closed = false): Edge[] {
  const edges: Edge[] = [];
  for (let i = 1; i < points.length; i++) edges.push({a: points[i - 1], b: points[i]});
  if (closed && points.length > 2) edges.push({a: points.at(-1)!, b: points[0]});
  return edges;
}
export const edgePath = ({a, b, arc}: Edge) => {
  if (!arc) return `M${a.x} ${a.y}L${b.x} ${b.y}`;
  const {radius: r, sweep, center} = arc;
  if (Math.abs(sweep) >= tau - eps)
    return `M${center.x - r} ${center.y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  return `M${a.x} ${a.y}A${r} ${r} 0 ${Math.abs(sweep) > Math.PI ? 1 : 0} ${sweep > 0 ? 1 : 0} ${b.x} ${b.y}`;
};
const fraction = (e: Edge, p: Vec) => {
  const x = e.b.x - e.a.x,
    y = e.b.y - e.a.y;
  const n = x * x + y * y;
  return n < eps * eps ? 0 : ((p.x - e.a.x) * x + (p.y - e.a.y) * y) / n;
};
const onArc = (arc: NonNullable<Edge["arc"]>, t: number) => {
  const d = ((((t - arc.start) * Math.sign(arc.sweep)) % tau) + tau) % tau;
  return d <= Math.abs(arc.sweep) + eps || tau - d < eps;
};
const angle = (p: Vec, o: Vec) => Math.atan2(p.y - o.y, p.x - o.x);
export function closestPoint(e: Edge, p: Vec): Vec {
  const {a, b, arc} = e;
  if (arc) {
    const t = angle(p, arc.center);
    if (onArc(arc, t)) return onCircle(arc.center, arc.radius, t);
    return length(p, a) < length(p, b) ? a : b;
  }
  const t = fraction(e, p);
  if (t <= 0) return a;
  if (t >= 1) return b;
  return {x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y)};
}
const contains = (e: Edge, p: Vec) => (e.arc ? onArc(e.arc, angle(p, e.arc.center)) : within(fraction(e, p)));
const within = (t: number) => t >= -1e-10 && t <= 1 + 1e-10;
function pair(base: Vec, x: number, y: number, h2: number): Vec[] {
  if (h2 < -eps) return [];
  if (h2 <= eps * eps) return [base];
  const h = Math.sqrt(h2);
  return [
    {x: base.x + x * h, y: base.y + y * h},
    {x: base.x - x * h, y: base.y - y * h},
  ];
}

/** Exact intersections with finite domains. Coincident paths have no
 * isolated intersection. A tangent supplies one candidate. */
export function crossings(a: Edge, b: Edge): Vec[] {
  if (a.arc && b.arc) {
    const {center: c, radius: r} = a.arc,
      {center: o, radius: s} = b.arc;
    const d = length(o, c);
    if (d < eps || d > r + s + eps || d < Math.abs(r - s) - eps) return [];
    const x = (o.x - c.x) / d,
      y = (o.y - c.y) / d;
    const k = (r * r - s * s + d * d) / (2 * d);
    return pair({x: c.x + x * k, y: c.y + y * k}, -y, x, r * r - k * k).filter((p) => contains(a, p) && contains(b, p));
  }
  if (a.arc) return crossings(b, a);
  const len = length(a.a, a.b);
  if (len < eps) return [];
  const x = (a.b.x - a.a.x) / len,
    y = (a.b.y - a.a.y) / len;
  const point = (d: number) => ({x: a.a.x + x * d, y: a.a.y + y * d});
  if (b.arc) {
    const {center: c, radius: r} = b.arc;
    const u = c.x - a.a.x,
      v = c.y - a.a.y;
    const h = u * y - v * x;
    return pair(point(u * x + v * y), x, y, r * r - h * h).filter((p) => contains(a, p) && contains(b, p));
  }
  const dx = b.b.x - b.a.x,
    dy = b.b.y - b.a.y;
  const den = x * dy - y * dx;
  if (Math.abs(den) <= 1e-11 * Math.hypot(dx, dy)) return [];
  const u = b.a.x - a.a.x,
    v = b.a.y - a.a.y;
  const d = (u * dy - v * dx) / den;
  if (!within(d / len) || !within((u * y - v * x) / den)) return [];
  return [point(d)];
}

export function closeTo(e: Edge, p: Vec, reach: number) {
  if (e.arc) return Math.abs(length(p, e.arc.center) - e.arc.radius) <= reach;
  const {a, b} = e;
  return (
    Math.min(a.x, b.x) <= p.x + reach &&
    Math.max(a.x, b.x) >= p.x - reach &&
    Math.min(a.y, b.y) <= p.y + reach &&
    Math.max(a.y, b.y) >= p.y - reach
  );
}
