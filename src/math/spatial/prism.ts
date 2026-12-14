import {tidy} from "../source.js";
import {Projection, type ProjectedSheet, expr} from "./projection.js";

type Axes = [[number, number], [number, number], [number, number]];
type Cuboid = ProjectedSheet & {
  lengths: [number, number, number];
  axes: Axes;
  construction?: "centroid" | "diagonal";
};

export function cuboid(options: Cuboid) {
  const d = new Projection(options);
  const [ab, ad, ae] = options.lengths;
  const [u, v, w] = options.axes;
  d.dimension("width", "모서리 AB", ab);
  d.dimension("depth", "모서리 AD", ad);
  d.dimension("height", "높이 AE", ae);
  d.point("A", "FreePoint(0, 0)", ["left"]);
  d.project("B", "A", u, "width", ["top-left", 10]);
  d.project("D", "A", v, "depth", ["top"]);
  d.translate("C", "B", "A", "D", ["top"]);
  d.project("E", "A", w, "height", ["bottom-left"]);
  d.translate("F", "B", "A", "E", ["bottom-right"]);
  d.translate("G", "C", "A", "E", ["right"]);
  d.translate("H", "D", "A", "E", ["bottom-right"]);
  const back = options.construction === "diagonal";
  d.edges(["AB", "BC", "CD", "DA", "BF", "CG", "FG"]);
  if (back) d.edges(["DH", "GH"], ["HE", "AE", "EF"]);
  else d.edges(["AE", "EF"], ["DH", "GH", "HE"]);
  if (options.construction === "centroid") {
    d.point("P", "Centroid(B, E, G)", ["bottom", 9, 3.4]);
    d.edges(["BE", "EG", "GB", "DP"]);
  }
  if (back) d.segment("F", "H", "lineWidth=4.08");
  return d.finish("A에서 만나는 세 모서리의 길이와 투영 방향을 바꾸면 나머지 꼭짓점도 평행이동한다.");
}

type Hexagon = ProjectedSheet & {
  side: number;
  heightSquared: number;
  axes: Axes;
  section?: boolean;
};
export function hexagonalPrism(options: Hexagon) {
  const d = new Projection(options);
  const [u, v, w] = options.axes;
  d.dimension("side", "밑면 한 변", options.side);
  d.dimension("heightSq", "높이 제곱", options.heightSquared);
  d.define("height", "sqrt(heightSq)");
  d.origin("B", ["left"]);
  d.project("A", "B", u, "side", ["top"]);
  d.project("C", "B", v, "side", ["top"]);
  // The projected centre is B + BA + BC. AD and BE stay diameters
  // even when the foreshortening of one basis vector is changed.
  d.translate("O", "A", "B", "C");
  d.translate("F", "A", "B", "O", ["top"]);
  d.translate("D", "C", "B", "O", ["top-left"]);
  d.translate("E", "F", "B", "C", ["right"]);
  d.project("H", "B", w, "height", ["left"]);
  for (const [a, b, p] of [
    ["A", "G", "left"],
    ["C", "I", "bottom"],
    ["D", "J", "bottom"],
    ["E", "K", "right"],
    ["F", "L", "bottom"],
  ] as const)
    d.translate(b, a, "B", "H", [p]);
  d.edges(
    ["AB", "BC", "CD", "DE", "EF", "FA", "BH", "CI", "DJ", "EK", "HI", "IJ", "JK"],
    ["AG", "FL", "HG", "GL", "LK"],
  );
  if (options.section) {
    d.point("M", "MidPoint(E, F)", ["top-right"]);
    d.edges(["GI", "IM", "MG"]);
    for (const [q, p] of [
      ["g", "G"],
      ["k", "K"],
      ["f", "F"],
    ]) {
      const n = p === "G" ? 13 : p === "K" ? 9 : 12;
      d.point(q, "Division(L, " + p + ", m=" + expr("1") + ", n=" + expr(String(n)) + ", kind=internal)");
    }
    for (const a of ["g", "k"]) {
      d.translate(a + "f", a, "L", "f");
      d.segment(a, a + "f", "lineWidth=1.06");
      d.segment(a + "f", "f", "lineWidth=1.06");
    }
    // The triangle barycentre is (BA + BC + BM + 2 BH) / 3.
    const center = (i: 0 | 1) =>
      expr(
        (i === 0 ? "originX" : "originY") +
          "+(" +
          tidy(3 * u[i] + 2.5 * v[i]) +
          "*side+" +
          tidy(2 * w[i]) +
          "*height)/3",
      );
    d.note(
      "cut",
      "FillRegion(seedX=" +
        center(0) +
        ", seedY=" +
        center(1) +
        ', boundaries="GI IM MG", visible=true, fillColor=0, fillOpacity=0.15)',
    );
  }
  return d.finish("한 꼭짓점에서 이웃한 두 모서리로 정육각형을 구성하고 윗면의 꼭짓점을 높이만큼 평행이동한다.");
}

type Frustum = ProjectedSheet & {
  upper: number;
  lower: number;
  heightSquared: number;
  axes: Axes;
};
export function squareFrustum(options: Frustum) {
  const d = new Projection(options);
  const [u, v, w] = options.axes;
  d.dimension("upper", "윗면 한 변", options.upper);
  d.dimension("lower", "아랫면 한 변", options.lower);
  d.dimension("heightSq", "높이 제곱", options.heightSquared);
  d.define("ratio", "upper/lower");
  d.point("E", "FreePoint(0, 0)", ["left"]);
  d.project("F", "E", u, "lower", ["bottom"]);
  d.project("H", "E", v, "lower", ["bottom", 20]);
  d.translate("G", "F", "E", "H", ["right"]);
  d.point("O", "MidPoint(E, G)");
  d.project("T", "O", w, "sqrt(heightSq)", undefined);
  for (const [b, a, pos] of [
    ["E", "A", "top-left"],
    ["F", "B", "top"],
    ["G", "C", "top-right"],
    ["H", "D", "top"],
  ] as const) {
    d.point("base" + a, "DilatePoint(" + b + " about O, factor=" + expr("ratio") + ")");
    d.translate(a, "base" + a, "O", "T", [pos, a === "B" ? 20 : 9]);
  }
  d.edges(["AB", "BC", "CD", "DA", "AE", "BF", "CG", "EF", "FG"], ["DH", "HG", "HE"]);
  return d.finish("아랫면을 중심 O에 대해 윗변과 아랫변 길이의 비로 닮음변환한 뒤 높이만큼 평행이동한다.");
}
