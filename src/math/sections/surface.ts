import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {sample, type Geometry, type Cut} from "./geometry.js";

const coord = (v: number) => Number(v.toFixed(3));
export const chain = (line: Point[]) =>
  line.length ? "M" + line.map((p) => coord(p.x) + "," + coord(p.y)).join("L") : "";
const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

// A linear change in f(x) sweeps a convex frustum between successive cuts.
// Projecting its hull handles both tilts and folds. Consistent winding fills
// overlapping strips once, with no seam or opacity change at their joins.
function hull(points: Point[]) {
  const sorted = points.sort((a, b) => a.x - b.x || a.y - b.y);
  function side(points: Point[]) {
    const result: Point[] = [];
    for (const q of points) {
      while (result.length > 1 && cross(result[result.length - 2], result[result.length - 1], q) <= 0) result.pop();
      result.push(q);
    }
    result.pop();
    return result;
  }
  return [...side(sorted), ...side(sorted.reverse())];
}
export function sweptBody(cuts: Cut[]) {
  let path = "";
  for (let i = 1; i < cuts.length; i++) {
    const ring = hull([...cuts[i - 1].outline, ...cuts[i].outline]);
    if (ring.length > 2) path += chain(ring) + "Z";
  }
  return path;
}

/** Tangency of the two projected partial derivatives on a semicircular roof.
 * Interpolate the derivative from adjacent slices, then locate the outer
 * point on the half arc. A steep falling roof can be wholly occluded. */
export function roundRoof(g: Geometry, cuts: Cut[]) {
  const {X, Y} = g;
  const z = g.project(0, 0, 1).y;
  const a = X.x * Y.y - X.y * Y.x,
    b = X.x * z,
    c = Y.x * z;
  return cuts.map((q, i) => {
    const prev = cuts[Math.max(0, i - 1)],
      next = cuts[Math.min(cuts.length - 1, i + 1)];
    const rate = (next.side - prev.side) / (next.x - prev.x);
    const determinant = (t: number) => a * Math.sin(t) + b * Math.cos(t) + 0.5 * rate * c * (Math.cos(t) - 1);
    let lo = 0,
      hi = Math.PI;
    for (let j = 0; j < 24; j++) {
      const t = (lo + hi) / 2;
      if (determinant(t) < 0) lo = t;
      else hi = t;
    }
    return {point: q.arc(hi), t: hi};
  });
}

export const bodyCuts = (g: Geometry) => sample(g.a, g.b, 72, g.at);
