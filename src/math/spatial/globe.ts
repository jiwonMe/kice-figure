import {tidy} from "../source.js";
import {Projection, expr, type ProjectedSheet} from "./projection.js";
import {lightLine, defaultLight, type Light} from "../lighting.js";

export function shade(
  d: Projection,
  id: string,
  outline: string,
  x: string,
  y: string,
  opacity = 0.075,
  light: Light = defaultLight,
) {
  d.note(
    id,
    "FillRegion(seedX=" +
      expr(x) +
      ", seedY=" +
      expr(y) +
      ', boundaries="' +
      outline +
      '", visible=true, fillColor=0, fillOpacity=' +
      opacity +
      ")",
  );
  d.comment(lightLine(id, light));
}
export function equator(d: Projection, x: string, y: string, r: string, minor: string, width = 1.03, prefix = "") {
  const arc = (a: string, b: string) =>
    'ParametricCurve("' +
    expr(x) +
    "+" +
    expr(r) +
    '*cos(t)", "' +
    expr(y) +
    "+" +
    expr(minor) +
    '*sin(t)", tMin=' +
    expr(a) +
    ", tMax=" +
    expr(b) +
    ")";
  d.path(prefix + "front", arc("pi", "2*pi"), "lineWidth=" + width);
  d.path(prefix + "back", arc("0", "pi"), "lineWidth=" + width + ", lineDash=[4.5,3]");
}

type Globe = ProjectedSheet & {
  radius: number;
  tilt: number;
  diameter?: number;
  line?: number;
  label?: [number, number];
};
export function globe(o: Globe) {
  const d = new Projection(o);
  d.dimension("radius", "구의 반지름", o.radius);
  d.dimension("tilt", "적도 세로 비율", o.tilt);
  d.origin("O", ["bottom", 10.5, 3.4]);
  d.path("sphere", "Circle(center=O, radius=" + expr("radius") + ")", "lineWidth=" + (o.line ?? 2.08));
  shade(d, "glow", "sphere", "originX", "originY");
  equator(d, "originX", "originY", "radius", "radius*tilt");
  const [x, y] = o.label ?? [0.72, 0.83];
  const norm = Math.hypot(x, y);
  const at = (v: number) => tidy(v / norm) + "*radius+" + tidy(o.radius * (v - v / norm));
  d.note(
    "S",
    "Text(x=" +
      expr("originX+" + at(x)) +
      ", y=" +
      expr("originY+" + at(y)) +
      ', text="$S$", isLatex=true, fontSize=16)',
  );
  if (o.diameter !== undefined) {
    d.dimension("turn", "지름 방향 °", o.diameter);
    d.define("phi", "turn*pi/180");
    d.point("U", "FreePoint(" + expr("originX+radius*cos(phi)") + ", " + expr("originY+radius*tilt*sin(phi)") + ")");
    d.point("V", "ReflectPoint(U about O)");
    d.drag("U V", "turn", "front back");
    d.segment("U", "V", "lineWidth=1.03");
  }
  return d.finish("구의 중심 O와 반지름을 공유하는 대원. 위쪽 반원은 뒷면으로 투영되어 점선이 된다.");
}
