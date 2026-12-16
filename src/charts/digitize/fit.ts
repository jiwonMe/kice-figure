import type {CurveKnot} from "../../graphics/cubic.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {clamp} from "./ink.js";

const dist = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
const scaled = (x: number, y: number) => ({x: +x.toFixed(3), y: +y.toFixed(3)});

/** Fit just the two tangent vectors between fixed samples. Chord distance is
 * a first estimate of the parameter; project onto the curve again to avoid
 * introducing a knot simply because a steep arc has non-uniform speed. */
function section(points: Point[], tolerance: number, depth = 0): CurveKnot[] {
  const a = points[0],
    b = points.at(-1)!;
  if (points.length < 4) return [a, b];
  const x = b.x - a.x,
    y = b.y - a.y,
    length = Math.hypot(x, y);
  const ts = new Float64Array(points.length);
  let straight = length > 0;
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    ts[i] = ts[i - 1] + dist(p, points[i - 1]);
    const t = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (length * length), 0, 1);
    if (straight && Math.hypot(a.x + t * x - p.x, a.y + t * y - p.y) > tolerance) straight = false;
  }
  if (straight) return [a, b];
  const total = ts.at(-1)!;
  if (!total) return [a, b];
  for (let i = 1; i < ts.length; i++) ts[i] /= total;
  let worst = 0,
    split = 0;
  for (let pass = 0; pass < 6; pass++) {
    let uu = 0,
      uv = 0,
      vv = 0,
      ux = 0,
      uy = 0,
      vx = 0,
      vy = 0;
    for (let i = 1; i < points.length - 1; i++) {
      const t = ts[i],
        s = 1 - t,
        u = 3 * s * s * t,
        v = 3 * t * t * s;
      const px = points[i].x - a.x - (v + t * t * t) * x;
      const py = points[i].y - a.y - (v + t * t * t) * y;
      uu += u * u;
      uv += u * v;
      vv += v * v;
      ux += u * px;
      uy += u * py;
      vx += v * px;
      vy += v * py;
    }
    const det = uu * vv - uv * uv;
    if (det < 1e-9) break;
    const cx = (vv * ux - uv * vx) / det,
      cy = (vv * uy - uv * vy) / det;
    const dx = (uu * vx - uv * ux) / det,
      dy = (uu * vy - uv * uy) / det;
    worst = 0;
    for (let i = 1; i < points.length - 1; i++) {
      const t = ts[i],
        s = 1 - t,
        u = 3 * s * s * t,
        v = 3 * t * t * s;
      const ex = a.x + (v + t * t * t) * x + u * cx + v * dx - points[i].x;
      const ey = a.y + (v + t * t * t) * y + u * cy + v * dy - points[i].y;
      const e = ex * ex + ey * ey;
      if (e > worst) {
        worst = e;
        split = i;
      }
      const gx = 3 * (s * s * cx + 2 * s * t * (x + dx - cx) - t * t * dx);
      const gy = 3 * (s * s * cy + 2 * s * t * (y + dy - cy) - t * t * dy);
      const correction = (ex * gx + ey * gy) / (gx * gx + gy * gy + 1e-8);
      ts[i] = clamp(t - correction, ts[i - 1], ts[i + 1]);
    }
    if (worst <= tolerance * tolerance && Math.hypot(cx, cy) < total && Math.hypot(dx, dy) < total)
      return [
        {...a, out: scaled(cx, cy)},
        {...b, in: scaled(dx, dy)},
      ];
  }
  if (depth >= 6) return [a, b];
  const margin = Math.max(1, Math.floor(points.length * 0.15));
  const middle = clamp(split, margin, points.length - 1 - margin);
  const left = section(points.slice(0, middle + 1), tolerance, depth + 1);
  const right = section(points.slice(middle), tolerance, depth + 1);
  return joinKnots(left, right);
}

export function joinKnots(left: CurveKnot[], right: CurveKnot[]) {
  if (!left.length) return right;
  if (!right.length) return left;
  return [...left.slice(0, -1), {...left.at(-1)!, ...right[0]}, ...right.slice(1)];
}

export function fitStroke(points: Point[], tolerance = 1.25) {
  if (points.length < 2) return points as CurveKnot[];
  // Suppress pixel stairs but pin the two points explicitly picked by the user.
  const samples = points.map((q, i) => {
    if (!i || i === points.length - 1) return q;
    const a = points[i - 1],
      b = points[i + 1];
    return scaled((a.x + 2 * q.x + b.x) / 4, (a.y + 2 * q.y + b.y) / 4);
  });
  return section(samples, Math.max(0.25, tolerance));
}
