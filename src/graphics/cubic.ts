import type {DiagramPoint as Point} from "./diagram-types.js";
import {between, offsetPoint, directionOf} from "./diagram-vector.js";
import {delta} from "./geometry-clip.js";

/** Tangent handles are vectors relative to their knot, so dragging a knot carries both handles. */
export interface CurveKnot extends Point {
  in?: Point;
  out?: Point;
  smooth?: boolean;
}

const xy = (p: Point) => p.x + "," + p.y;
const add = (p: Point, q: Point) => ({x: p.x + q.x, y: p.y + q.y});
export function cubicSegment(a: CurveKnot, b: CurveKnot) {
  const c = a.out ? add(a, a.out) : between(a, b, 1 / 3);
  const d = b.in ? add(b, b.in) : between(a, b, 2 / 3);
  const command = a.out || b.in ? "C" + xy(c) + " " + xy(d) + " " + xy(b) : "L" + xy(b);
  function cut(t: number) {
    const u = between(a, c, t),
      v = between(c, d, t),
      w = between(d, b, t);
    const left = between(u, v, t),
      right = between(v, w, t);
    return {u, w, left, right, p: between(left, right, t)};
  }
  const at = (t: number) => cut(t).p;
  const angle = (t: number) => {
    const {left, right} = cut(t);
    return directionOf(left, right);
  };
  return {a, b, c, d, cut, at, angle, command};
}
export function curvePath(knots: CurveKnot[]) {
  if (!knots.length) return "";
  return (
    "M" +
    xy(knots[0]) +
    knots
      .slice(1)
      .map((b, i) => cubicSegment(knots[i], b).command)
      .join("")
  );
}

/** Split exactly with de Casteljau subdivision. The curve is unchanged by inserting a point. */
export function splitSegment(knots: CurveKnot[], i: number, t = 0.5): CurveKnot[] {
  if (i < 0 || i + 1 >= knots.length || !(t > 0 && t < 1)) throw new RangeError("Invalid curve split");
  const next = structuredClone(knots);
  const a = next[i],
    b = next[i + 1];
  if (!a.out && !b.in) next.splice(i + 1, 0, between(a, b, t));
  else {
    const {u, w, left, right, p} = cubicSegment(a, b).cut(t);
    a.out = delta(u, a);
    b.in = delta(w, b);
    next.splice(i + 1, 0, {...p, in: delta(left, p), out: delta(right, p), smooth: true});
  }
  return next;
}
export function changeTangent(k: CurveKnot, side: "in" | "out", v: Point, independent = false): CurveKnot {
  const other = side === "in" ? "out" : "in",
    opposite = k[other];
  const next = {...k, [side]: v};
  if (independent) next.smooth = false;
  if (next.smooth && opposite && Math.hypot(v.x, v.y) > 1e-6)
    next[other] = offsetPoint({x: 0, y: 0}, directionOf({x: 0, y: 0}, v) + 180, Math.hypot(opposite.x, opposite.y));
  return next;
}

/** Interpolate a cross-section at a fixed horizontal coordinate, including flat end slopes. */
export function sectionY(knots: CurveKnot[], x: number) {
  const i = knots.findIndex((b) => b.x >= x);
  if (i <= 0) return knots[i < 0 ? knots.length - 1 : 0].y;
  const segment = cubicSegment(knots[i - 1], knots[i]);
  let lo = 0,
    hi = 1;
  for (let j = 0; j < 40; j++) {
    const t = (lo + hi) / 2;
    if (segment.at(t).x < x) lo = t;
    else hi = t;
  }
  return segment.at((lo + hi) / 2).y;
}
