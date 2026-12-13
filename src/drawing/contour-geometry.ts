import type {DrawingContour, ContourDrawingMark} from "./contour-types.js";
import {cross, delta} from "../graphics/geometry-clip.js";
import {cubicSegment, curvePath} from "../graphics/cubic.js";

function extrema(a: number, b: number, c: number, d: number) {
  const u = -a + 3 * b - 3 * c + d,
    v = 2 * (a - 2 * b + c),
    w = b - a;
  if (Math.abs(u) < 1e-9) return Math.abs(v) > 1e-9 ? [-w / v] : [];
  const h = v * v - 4 * u * w;
  if (h < 0) return [];
  const s = Math.sqrt(h);
  return [(-v + s) / (2 * u), (-v - s) / (2 * u)];
}

export function contourShape(shape: DrawingContour) {
  const {knots, closed} = shape;
  const loop = closed ? [...knots, knots[0]] : knots;
  const segments = loop.slice(1).map((b, i) => cubicSegment(loop[i], b));
  const d = curvePath(loop) + (closed ? "Z" : "");
  let x = Infinity,
    y = Infinity,
    x2 = -Infinity,
    y2 = -Infinity;
  function include(q: {x: number; y: number}) {
    x = Math.min(x, q.x);
    x2 = Math.max(x2, q.x);
    y = Math.min(y, q.y);
    y2 = Math.max(y2, q.y);
  }
  for (const s of segments) {
    include(s.a);
    include(s.b);
    for (const k of ["x", "y"] as const)
      for (const t of extrema(s.a[k], s.c[k], s.d[k], s.b[k])) {
        if (t > 0 && t < 1) include(s.at(t));
      }
  }
  const center = {x: (x + x2) / 2, y: (y + y2) / 2};
  // Contracting a path towards its centre is safe only if the angle around
  // that centre changes monotonically, once. Otherwise use a radial fill.
  function concentric() {
    let previous = delta(segments[0].a, center),
      turn = 0,
      direction = 0;
    for (const segment of segments)
      for (let i = 1; i <= 24; i++) {
        const v = delta(segment.at(i / 24), center);
        const a = Math.atan2(cross(previous, v), v.x * previous.x + v.y * previous.y);
        if (Math.abs(a) > 1e-9) {
          if (direction && Math.sign(a) !== direction) return false;
          direction = Math.sign(a);
        }
        turn += a;
        previous = v;
      }
    return Math.abs(Math.abs(turn) - 2 * Math.PI) < 1e-6;
  }
  const follows = !!(closed && shape.followContour && shape.radialStart !== undefined && concentric());
  return {shape, segments, d, x, y, x2, y2, center, width: x2 - x, height: y2 - y, follows};
}

export function contourLayout(m: ContourDrawingMark) {
  if (new Set(m.shapes.map((p) => p.id)).size !== m.shapes.length) throw Error("Duplicate contour ID");
  return {shapes: m.shapes.map(contourShape), fs: m.fontSize ?? 23};
}
