import {Projection, expr, type ProjectedSheet} from "./projection.js";
import {shade, equator} from "./globe.js";
import {tidy} from "../source.js";

type Pair = [number, number];
type View = ProjectedSheet & {
  // Projections of unit vectors in three-space.
  xAxis: Pair;
  yAxis: Pair;
  rise: number;
  limits: [Pair, Pair, Pair];
  captions: [Pair, Pair, Pair];
  tilt: number;
};
const style = "lineWidth=1.06";
const dashed = style + ", lineDash=[5,3]";

function axes(d: Projection, o: View, radius: string, upper?: string) {
  for (const [i, k] of ["x", "y", "z"].entries()) {
    const [a, b] = [o.xAxis, o.yAxis, [0, o.rise]][i];
    const [lo, hi] = o.limits[i];
    const [x, y] = o.captions[i];
    const length = Math.hypot(a, b);
    const at = (id: string, r: string) => {
      d.point(
        k + id,
        "FreePoint(" +
          expr("originX+(" + tidy(a / length) + ")*(" + r + ")") +
          ", " +
          expr("originY+(" + tidy(b / length) + ")*(" + r + ")") +
          ")",
      );
    };
    at("Start", String(lo));
    at("Tip", String(hi));
    if (i === 2) {
      at("Back", upper ? "-(" + radius + ")*(1+" + o.rise + ")" : "-" + radius);
      at("Front", (upper ?? radius) + (upper ? "*(1+" + o.rise + ")" : ""));
    } else if (upper) {
      // The nearer sphere occludes just the portion between its intersections.
      const line = k + "Line";
      d.path(line, "Line(" + k + "Start -> " + k + "Tip)", "isGuide=true");
      const back = a > 0 ? 0 : 1;
      d.point(k + "Back", "Intersect(top, " + line + ", index=" + back + ")");
      d.point(k + "Front", "Intersect(top, " + line + ", index=" + (1 - back) + ")");
    } else {
      at("Back", "-" + radius);
      const t = tidy(length / Math.hypot(a, b / o.tilt));
      at("Front", radius + "*" + t);
    }
    d.segment(k + "Start", k + "Back", style);
    if (!upper || i !== 2) {
      d.segment(k + "Back", "O", dashed);
      d.segment("O", k + "Front", dashed);
    } else d.segment(k + "Back", k + "Front", dashed);
    d.path(k + "Axis", "Vector(" + k + "Front -> " + k + "Tip)", style);
    d.note(
      k + "Label",
      "Text(x=" +
        expr("originX+(" + x + ")") +
        ", y=" +
        expr("originY+(" + y + ")") +
        ', text="$' +
        k +
        '$", isLatex=true, fontSize=16)',
    );
  }
}

type Orthogonal = View & {radius: number; cosine: number};
export function orthogonalLoci(o: Orthogonal) {
  const d = new Projection(o);
  d.dimension("radius", "구의 반지름", o.radius);
  d.dimension("cosine", "두 반지름의 코사인", o.cosine);
  // OP ⟂ AP and OQ ⟂ BQ give the two cutting planes X=R²/a
  // and Y=R²/b. The angle of their common radii fixes X.
  d.define("planeY", "radius/sqrt(2)");
  d.define("planeX", "sqrt(radius^2*(1+cosine)/2-planeY^2)");
  d.define("a", "radius^2/planeX");
  d.define("b", "radius^2/planeY");
  d.origin("O", ["bottom-left", 17]);
  d.path("sphere", "Circle(center=O, radius=" + expr("radius") + ")", style);
  shade(d, "glow", "sphere", "originX", "originY");
  equator(d, "originX", "originY", "radius", "radius*" + o.tilt);
  axes(d, o, "radius");
  const project = (id: string, u: Pair, len: string) =>
    d.point(
      id,
      "FreePoint(" + expr("originX+(" + u[0] + ")*" + len) + ", " + expr("originY+(" + u[1] + ")*" + len) + ")",
      ["top", 17, 3.4],
    );
  project("A", o.xAxis, "a");
  project("B", o.yAxis, "b");
  d.drag("A", "cosine");
  for (const [pt, fixed, axis, cross] of [
    ["P", "planeX", o.xAxis, o.yAxis],
    ["Q", "planeY", o.yAxis, o.xAxis],
  ] as const) {
    const r = "r" + pt;
    d.define(r, "sqrt(radius^2-" + fixed + "^2)");
    const x = expr("originX+(" + axis[0] + ")*" + fixed) + "+" + expr("(" + cross[0] + ")*" + r) + "*sin(t)";
    const y =
      expr("originY+(" + axis[1] + ")*" + fixed) +
      "+" +
      expr("(" + cross[1] + ")*" + r) +
      "*sin(t)+" +
      expr(o.rise + "*" + r) +
      "*cos(t)";
    d.path(
      "locus" + pt,
      'ParametricCurve("' + x + '", "' + y + '", tMin=' + expr("-pi") + ", tMax=" + expr("pi") + ")",
      "isGuide=true",
    );
    d.point(pt, "PointOnPath(locus" + pt + ", t=0.5)", ["top", 17, 3.4]);
  }
  return d.finish(
    "AP와 OP, BQ와 OQ가 이루는 두 직각에서 구와 평면의 교선을 구한다. P와 Q는 각각의 교선 위를 움직인다.",
  );
}

type Tangent = View & {lower: number; upper: number};
export function tangentSpheres(o: Tangent) {
  const d = new Projection(o);
  d.dimension("small", "위 구 반지름", o.upper);
  d.dimension("large", "아래 구 반지름", o.lower);
  d.define("rise", "sqrt(" + tidy(o.rise * o.rise) + ")");
  d.origin("O");
  d.note(
    "originLabel",
    "Text(x=" +
      expr("originX-0.705") +
      ", y=" +
      expr("originY-1.27") +
      ', text="$\\mathrm{O}$", isLatex=true, fontSize=16)',
  );
  d.define("lo", "originY-rise*large");
  d.define("hi", "originY+rise*small");
  d.define("distance", "rise*(large+small)");
  d.define("arcLimit", "acos((distance^2+large^2-small^2)/(2*distance*large))");
  d.point("B", "FreePoint(" + expr("originX") + ", " + expr("lo") + ")", ["bottom", 0, 3.4, ""]);
  d.point("A", "FreePoint(" + expr("originX") + ", " + expr("hi") + ")", ["bottom", 0, 3.4, ""]);
  d.drag("A", "small");
  d.drag("B", "large");
  // The exterior circles touch at the origin in space but overlap in
  // projection. Compute the limits of the rear arc from their centres.
  const outline = (a: string, b: string) =>
    'ParametricCurve("' +
    expr("originX") +
    "+" +
    expr("large") +
    '*cos(t)", "' +
    expr("lo") +
    "+" +
    expr("large") +
    '*sin(t)", tMin=' +
    expr(a) +
    ", tMax=" +
    expr(b) +
    ")";
  d.path("bottom", outline("pi/2+arcLimit", "5*pi/2-arcLimit"));
  d.path("behind", outline("pi/2-arcLimit", "pi/2+arcLimit"), "lineWidth=1.14, lineDash=[4.4,3.2]");
  shade(d, "underTone", "bottom behind", "originX", "lo", 0.25, {x: 0.357, y: 0.245, radius: 0.657});
  equator(d, "originX", "lo", "large", "large*" + o.tilt, 1.05, "lower");
  d.path("top", "Circle(center=A, radius=" + expr("small") + ")");
  shade(d, "overTone", "top", "originX", "hi", 0.22, {x: 0.358, y: 0.327, radius: 0.726});
  equator(d, "originX", "hi", "small", "small*" + o.tilt, 1.07, "upper");
  axes(d, o, "large", "small");
  return d.finish("두 구가 원점 O에서 외접한다. 양의 z축과 음의 z축에 있는 중심을 끌어 각 반지름을 조절한다.");
}
