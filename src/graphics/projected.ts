import type {LinearGradient} from "vega";
import type {DiagramPoint as Point} from "./diagram-types.js";

export const xy = (p: Point) => p.x + "," + p.y;
export const polyline = (...pts: Point[]) => "M" + pts.map(xy).join("L");
export const polygon = (...pts: Point[]) => polyline(...pts) + "Z";

/** A projected ellipse parameterised by a unit circle in the local plane. */
export function ellipsePath(point: (u: number, v: number) => Point, k = 0.5522847498307936) {
  return (
    "M" +
    xy(point(1, 0)) +
    "C" +
    [
      point(1, k),
      point(k, 1),
      point(0, 1),
      point(-k, 1),
      point(-1, k),
      point(-1, 0),
      point(-1, -k),
      point(-k, -1),
      point(0, -1),
      point(k, -1),
      point(1, -k),
      point(1, 0),
    ]
      .map(xy)
      .join(" ") +
    "Z"
  );
}
/** Affine projection of a unit circle arc. Use exact endpoints and cubic tangents. */
export function projectedArc(at: (x: number, y: number) => Point, start: number, sweep: number, connect = false) {
  const n = Math.ceil(Math.abs(sweep) / 90),
    step = (sweep * Math.PI) / (180 * n),
    k = (4 / 3) * Math.tan(step / 4);
  const point = (i: number, offset = 0) => {
    const a = (start * Math.PI) / 180 + step * i,
      c = Math.cos(a),
      s = Math.sin(a);
    return at(c - offset * s, s + offset * c);
  };
  let d = connect ? "" : "M" + xy(point(0));
  for (let i = 0; i < n; i++) d += "C" + [point(i, k), point(i + 1, -k), point(i + 1)].map(xy).join(" ");
  return d;
}
export const ellipse = (p: Point, rx: number, ry: number) =>
  ellipsePath((u, v) => ({x: p.x + u * rx, y: p.y + v * ry}));

/** Normalised front face with a sheared horizontal axis and a depth axis.
 * u runs left to right, v runs bottom to top. z=1 is the back face. */
export function oblique(
  base: Point,
  width: number,
  height: number,
  depth: Point = {x: 0, y: 0},
  skew = 0,
  backWidth = width,
) {
  const at = (u: number, v: number, z = 0) => ({
    x: base.x + (width + (backWidth - width) * z) * (u - 0.5) + depth.x * z,
    y: base.y + skew * (u - 0.5) - height * v + depth.y * z,
  });
  const left = depth.x < 0;
  const top = (u: number, z: number) => at(u, 1, z);
  const face = (u: number, v: number) => at(u, v);
  const side = (z: number, v: number) => at(left ? 0 : 1, v, z);
  const outline = left
    ? polygon(at(0, 0), at(1, 0), at(1, 1), top(1, 1), top(0, 1), at(0, 0, 1))
    : polygon(at(0, 0), at(1, 0), at(1, 0, 1), top(1, 1), top(0, 1), at(0, 1));
  return {at, top, face, side, outline};
}
export type Plane = (u: number, v: number) => Point;
export function quad(f: Plane, x0 = 0, y0 = 0, x1 = 1, y1 = 1) {
  return polygon(f(x0, y0), f(x1, y0), f(x1, y1), f(x0, y1));
}

export const metal: LinearGradient = {
  gradient: "linear",
  x1: 0,
  x2: 1,
  y1: 0,
  y2: 0,
  stops: [
    {offset: 0, color: "#454545"},
    {offset: 0.54, color: "#aaa"},
    {offset: 1, color: "#454545"},
  ],
};
