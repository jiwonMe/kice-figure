import {Projection, expr, type ProjectedSheet} from "./projection.js";
import {equator} from "./globe.js";

type Tetrahedron = ProjectedSheet & {radius: number; tilt: number; turn: number};

/** Regular tetrahedron whose base circumcircle is a great circle.
 * At fraction t along an edge measured from the apex, the squared
 * distance to the centre in units of R² is t² + 2(1-t)². */
export function tetrahedron(o: Tetrahedron) {
  const d = new Projection(o);
  d.dimension("radius", "구의 반지름", o.radius);
  d.dimension("tilt", "대원 세로 비율", o.tilt);
  d.dimension("turn", "밑면 회전각 °", o.turn);
  d.define("phi", "turn*pi/180");
  d.define("h", "sqrt(2)*radius");
  d.origin("O");
  d.path("rim", "Circle(center=O, radius=" + expr("radius") + ")");
  equator(d, "originX", "originY", "radius", "radius*tilt");
  d.point("A", "FreePoint(" + expr("originX") + ", " + expr("originY+h*sqrt(1-tilt^2)") + ")");
  for (const [v, p, angle] of [
    ["B", "P", "phi+2*pi/3"],
    ["C", "Q", "phi-2*pi/3"],
    ["D", "R", "phi"],
  ]) {
    d.point(
      v,
      "FreePoint(" +
        expr("originX+radius*cos(" + angle + ")") +
        ", " +
        expr("originY+radius*tilt*sin(" + angle + ")") +
        ")",
    );
    d.segment("A", v);
    d.point(p, "Division(A, " + v + ", m=" + expr("1") + ", n=" + expr("2") + ", kind=internal)");
  }
  d.edges(["BC", "CD", "DB", "PQ", "QR", "RP"]);
  d.drag("B C D", "turn", "front back");
  d.drag("P Q R", "radius");
  d.drag("A", "tilt");
  return d.finish(
    "정사면체의 높이는 구의 반지름의 √2배이다. 모서리와 구의 다른 교점들은 A에서 각 모서리를 1 대 2로 내분한다.",
  );
}
