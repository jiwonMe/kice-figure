import {Projection, type ProjectedSheet, expr, hidden, type Label} from "./projection.js";

type Chords =
  | {kind: "parallel"; area: number}
  | {kind: "vertical"; chordSquared: number}
  | {kind: "trapezoid"; chord: number; areaRatio: number};

type Cylinder = ProjectedSheet & {
  radius: number;
  height: number;
  tilt: number;
  turn: number;
  // Optional foreshortening for the oblique views in printed papers.
  verticalScale?: number;
  construction?: Chords;
};

/** Orthographic circular bases. Both halves of the lower rim and all
 * the chord ends use the same angular coordinates. */
export function cylinder(o: Cylinder) {
  const d = new Projection(o);
  const s = o.construction;
  d.dimension("radius", "밑면 반지름", o.radius);
  if (s?.kind === "trapezoid") {
    d.dimension("chord", "현 CD", s.chord);
    d.dimension("areaRatio", "두 넓이의 비", s.areaRatio);
    // AB = 2R, CH' = DH = h, dist(H, AB) = q.
    // (2R+CD) hypot(h,q) / 2 = ratio * R q.
    d.define("q", "sqrt(radius^2-chord^2/4)");
    d.define("height", "q*sqrt((2*areaRatio*radius/(2*radius+chord))^2-1)");
  } else d.dimension("height", "높이", o.height);
  d.dimension("tilt", "밑면 세로 비율", o.tilt);
  d.dimension("turn", "지름 방향 °", o.turn);
  d.define("phi", "turn*pi/180");
  d.define("rise", o.verticalScale ? "height*" + o.verticalScale : "height*sqrt(1-tilt^2)");
  d.origin("O", s ? undefined : ["bottom", 10, 3.1]);
  const point = (id: string, x: string, y: string, label?: Label) =>
    d.point(id, "FreePoint(" + expr("originX" + x) + ", " + expr("originY" + y) + ")", label);
  point("T", "", "+rise", s ? undefined : ["top", 10, 3.1]);
  const rim = (top: boolean, start: string, end: string) =>
    'ParametricCurve("' +
    expr("originX") +
    "+" +
    expr("radius") +
    '*cos(t)", "' +
    expr(top ? "originY+rise" : "originY") +
    "+" +
    expr("radius*tilt") +
    '*sin(t)", tMin=' +
    expr(start) +
    ", tMax=" +
    expr(end) +
    ")";
  d.path("topRim", rim(true, "0", "2*pi"));
  d.path("nearRim", rim(false, "pi", "2*pi"));
  d.path("farRim", rim(false, "0", "pi"), hidden);
  d.point("L", "PointOnPath(nearRim, t=" + expr("0") + ")");
  d.point("R", "PointOnPath(nearRim, t=" + expr("1") + ")");
  d.translate("U", "L", "O", "T");
  d.translate("V", "R", "O", "T");
  d.edges(["LU", "RV"]);
  point("B", "+radius*cos(phi)", "+radius*tilt*sin(phi)", ["bottom-right"]);
  d.point("A", "ReflectPoint(B about O)", ["top-left"]);
  d.segment("A", "B");
  d.drag("A B", "turn", "nearRim farRim");
  d.drag("T", s?.kind === "trapezoid" ? "areaRatio" : "height");
  d.drag("C", "turn", "topRim");
  if (s) {
    d.drag("D", s.kind === "vertical" ? "chordSq" : "turn", "topRim");
    if (s.kind === "trapezoid") d.drag("H", "turn", "nearRim farRim");
  }
  if (!s) {
    d.segment("O", "T", hidden);
    d.translate("C", "B", "O", "T", ["bottom-right", 9.5]);
    d.edges(["BC", "TC"]);
    return d.finish("밑면의 반지름, 높이, 투영 비율과 지름 방향을 바꾸면 두 원과 모선이 함께 변한다.");
  }
  if (s.kind === "parallel") {
    // The altitude of ABC is area / R. Its horizontal component
    // determines the offset between the two parallel chords.
    d.dimension("area", "삼각형 ABC 넓이", s.area);
    d.define("sweep", "asin(sqrt((area/radius)^2-height^2)/radius)");
    d.define("angleC", "phi+pi-sweep");
    d.define("angleD", "phi+sweep");
  } else if (s.kind === "trapezoid") {
    d.define("sweep", "acos(chord/(2*radius))");
    d.define("angleC", "phi+sweep");
    d.define("angleD", "phi+pi-sweep");
  } else {
    d.dimension("chordSq", "CD 제곱", s.chordSquared);
    d.define("angleD", "phi+2*asin(sqrt(chordSq)/(2*radius))");
  }
  if (s.kind === "vertical") d.translate("C", "B", "O", "T", ["bottom-right", 9.5]);
  else point("C", "+radius*cos(angleC)", "+rise+radius*tilt*sin(angleC)", ["top"]);
  point("D", "+radius*cos(angleD)", "+rise+radius*tilt*sin(angleD)", ["top"]);
  d.edges(["BC", "CD"]);
  if (s.kind === "parallel") {
    d.segment("C", "A");
    return d.finish("AB는 지름이다. 삼각형 ABC의 넓이와 원기둥의 높이에서 평행한 현 CD의 위치를 구한다.");
  }
  if (s.kind === "trapezoid") {
    d.translate("H", "D", "T", "O", ["top-right"]);
    d.edges(["AD", "AH", "HB"], ["DH"]);
    for (const [i, y] of [
      [1, "originY-radius*tilt*0.84"],
      [2, "originY+rise+radius*tilt*0.84"],
    ] as const)
      d.note(
        "cap" + i,
        "Text(x=" +
          expr("originX-radius*0.854") +
          ", y=" +
          expr(y) +
          ', text="$C_{' +
          i +
          '}$", isLatex=true, fontSize=16)',
      );
    return d.finish("지름 AB와 평행한 현 CD, 수선의 발 H. 사다리꼴 ABCD와 삼각형 ABH의 넓이의 비로 높이를 정한다.");
  }
  return d.finish("지름 AB의 끝 B에서 모선을 따라 C를 잡고 현 CD의 길이에서 중심각을 구한다.");
}
