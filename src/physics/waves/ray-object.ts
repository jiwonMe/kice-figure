import type {RayAnchor, RayObject} from "./ray-types.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {between, directionOf, offsetPoint} from "../../graphics/diagram-vector.js";
import {ellipsePath, polygon, polyline, quad, xy} from "../../graphics/projected.js";
import type {DiagramPainter} from "../../graphics/diagram.js";

export function rayObjectLayout(obj: RayObject, point: (a: RayAnchor) => Point, surfaceAngle?: number) {
  const pivot = point(obj.at);
  if (obj.kind === "eye") {
    const {size, angle = 0} = obj;
    const pos = (a: number, b: number) =>
      offsetPoint(offsetPoint(pivot, angle, (a * size) / 36), angle - 90, (b * size) / 36);
    const outline = ellipsePath((u, v) => pos(u * 16 - 3, v * 19 - 10));
    return {kind: obj.kind, prop: obj, pivot, pos, angle, outline} as const;
  }
  const end = point(obj.end),
    image = point(obj.image),
    angle = directionOf(pivot, end);
  const {width: w} = obj;
  const length = (p: Point) => Math.hypot(p.x - pivot.x, p.y - pivot.y);
  const upper = length(end),
    lower = length(image);
  const side = (at: Point, theta: number, t: number) => offsetPoint(at, theta - 90, w * (t - 0.5));
  // Cut both portions on the same line. At grazing incidence fall back to
  // a perpendicular cap instead of extending the clipped seam to infinity.
  const sine = Math.sin(((angle - (surfaceAngle ?? angle)) * Math.PI) / 180);
  const shaft = (a: number, b: number) =>
    a === 0 && surfaceAngle !== undefined && Math.abs(sine) > 0.23
      ? offsetPoint(pivot, surfaceAngle, (w * (b - 0.5)) / sine)
      : side(offsetPoint(pivot, angle, a * upper), angle, b);
  const project = (q: Point) => {
    const axis = directionOf(pivot, q),
      len = length(q);
    const tip = obj.kind === "pencil" ? Math.min(obj.tipLength ?? w * 1.46, len * 0.52) : 0;
    const body = (a: number, b: number) => side(offsetPoint(pivot, axis, len * a), axis, b);
    const a = body(len ? (len - tip) / len : 0, 0),
      b = body(len ? (len - tip) / len : 0, 1);
    const left = shaft(0, 1),
      right = shaft(0, 0);
    const outline = polygon(left, a, q, b, right);
    return {q, tip, a, b, axis, outline, body, lowerMid: between(pivot, q)};
  };
  const apparent = project(image),
    extension = obj.extension ? project(offsetPoint(pivot, angle + 180, obj.extension)) : undefined;
  const cap = obj.kind === "pencil" ? Math.min(obj.capLength ?? w * 0.86, upper * 0.4) : 0;
  const outline = quad(shaft) + apparent.outline;
  return {
    kind: obj.kind,
    prop: obj,
    pivot,
    end,
    image,
    apparent,
    extension,
    shaft,
    upper,
    lower,
    angle,
    outline,
    cap,
  } as const;
}
export type RayObjectLayout = ReturnType<typeof rayObjectLayout>;

export function drawRayObject(p: DiagramPainter, shape: RayObjectLayout) {
  if (shape.kind === "eye") {
    const {
      pos: q,
      prop: {size},
    } = shape;
    const v = (x: number, y: number) => xy(q(x, y));
    const scale = size / 36;
    p.path(
      "M" + v(-20, 2) + "C" + [v(-19, -9), v(-9, -26), v(4, -31), v(-11, -20), v(-10, -8), v(-17, 1)].join(" ") + "Z",
      0,
      "#4c4c4c",
    );
    p.path(
      "M" +
        v(-9, 3) +
        "Q" +
        v(3, -14) +
        " " +
        v(11, -11) +
        "Q" +
        v(10, -1) +
        " " +
        v(6, 5) +
        "Q" +
        v(-2, 5) +
        " " +
        v(-9, 3) +
        "Z",
      scale * 0.8,
      "white",
    );
    const iris = q(1, 0.3);
    p.circle(iris.x, iris.y, 4.94 * scale, 0, "black");
    const glint = q(-0.65, -1.28);
    p.circle(glint.x, glint.y, scale, 0, "white");
    p.path("M" + v(-8, 3) + "Q" + v(-3, -10) + " " + v(12, -15), scale * 1.85, undefined, "black", "round");
    for (let j = 0; j < 8; j++) {
      const t = j / 8,
        x = 10 - 15 * t,
        y = -13.5 + 7 * t + 3 * t * t;
      p.path(
        "M" +
          v(x, y) +
          "q" +
          xy({x: q(1, -2).x - q(0, 0).x, y: q(1, -2).y - q(0, 0).y}) +
          " " +
          xy({x: q(1 - t * 4, -4).x - q(0, 0).x, y: q(1 - t * 4, -4).y - q(0, 0).y}),
        scale * 0.73,
      );
    }
    return;
  }
  const {prop: o, shaft, cap, apparent: a, extension: e, upper} = shape;
  const sw = o.strokeWidth ?? 1,
    fill = o.fill ?? "white";
  if (e) {
    p.path(e.outline, sw, undefined, "black", "butt", o.dash ?? [4.8, 2.45]);
    if (e.tip) p.path(polyline(e.a, e.b), sw * 0.8, undefined, "black", "butt", o.dash ?? [4.8, 2.45]);
  }
  p.path(quad(shaft), sw, fill);
  if (cap) p.path(quad(shaft, 1 - cap / upper, 0, 1, 1), sw, "#808080");
  p.path(a.outline, sw, fill);
  if (a.tip) p.path(polygon(a.a, a.q, a.b), sw, "#6c6c6c");
}
