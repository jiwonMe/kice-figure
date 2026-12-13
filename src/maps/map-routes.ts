import {geoInterpolate, geoPath, type GeoProjection} from "d3-geo";
import type {Mark} from "vega";
import type {MapObject} from "./map-places.js";
import {koreaProjector} from "./pin-coordinates.js";
import type {MapPin, MapRoute} from "./world-types.js";
import {mapProjection, onGlobe} from "./world-projection.js";

type Point = {x: number; y: number};
const val = <const V>(value: V) => ({value});
const point = (a: number[]): Point => ({x: a[0], y: a[1]});
const pair = (p: MapPin): [number, number] => [p.lon, p.lat];
const fmt = (p: Point) => p.x.toFixed(3) + "," + p.y.toFixed(3);
const inSheet = (m: MapObject, p: Point) => p.x >= 0 && p.y >= 0 && p.x <= m.width && p.y <= m.height;

function arc(a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy);
  if (!(len > 1e-6) || !Number.isFinite(len)) return;
  const x = (a.x + b.x) / 2,
    y = (a.y + b.y) / 2;
  const normal = {x: -dy / len, y: dx / len};
  const at = (v: number) => ({x: x + normal.x * v, y: y + normal.y * v});
  return {len, normal, at, bend: (q: Point) => (q.x - x) * normal.x + (q.y - y) * normal.y};
}

// Korea's SGIS atlas uses a projected plane, with optional independently
// placed islands. Only the global atlas can split a route at its seam.
const available = (m: MapObject, lon: number, lat: number) => m.type === "koreaMap" || onGlobe(m, lon, lat);
export function routeGrip(m: MapObject, r: MapRoute, world?: GeoProjection) {
  const project = m.type === "koreaMap" ? koreaProjector(m) : (world ?? mapProjection(m));
  const start = m.pins?.[r.from],
    end = m.pins?.[r.to];
  if (!start || !end || !available(m, start.lon, start.lat) || !available(m, end.lon, end.lat)) return;
  const a = point(project(pair(start))!),
    b = point(project(pair(end))!);
  const axis = arc(a, b);
  if (!axis || !inSheet(m, a) || !inSheet(m, b)) return;
  let bend = 0,
    mid = axis.at(0);
  if (r.mode === "curve") {
    bend = r.bend ?? 0;
    mid = axis.at(bend);
  } else if (r.mode !== "straight" && (m.type === "worldMap" || r.mode === "greatCircle")) {
    const ll = geoInterpolate(pair(start), pair(end))(0.5);
    if (!available(m, ...ll)) return;
    mid = point(project(ll)!);
    // Leave routes split across the edge of the world geodesic.
    if (Math.hypot(mid.x - axis.at(0).x, mid.y - axis.at(0).y) > axis.len * 0.6) return;
    bend = axis.bend(mid);
  }
  if (!inSheet(m, mid)) return;
  return {
    a,
    b,
    mid,
    bend,
    normal: axis.normal,
    length: axis.len,
    angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
  };
}
function terminal(d: string, last: boolean) {
  const sections = d.split("M").filter(Boolean);
  const coords = (last ? sections.at(-1) : sections[0])?.split("L");
  if (!coords || coords.length < 2) return;
  const p = last ? coords.at(-2)! : coords[1];
  return point(p.split(",").map(Number));
}

function arrow(end: Point, control: Point, pin: MapPin, length: number, ink: string): Mark | undefined {
  const dx = end.x - control.x,
    dy = end.y - control.y,
    len = Math.hypot(dx, dy);
  if (len < 0.001) return;
  const offset = pin.area || pin.symbol === "none" ? 0 : (pin.radius ?? 5);
  const a = dx / len,
    b = dy / len;
  const at = (u: number, v: number) =>
    fmt({x: end.x - a * (offset + u * length) - b * v * length, y: end.y - b * (offset + u * length) + a * v * length});
  return {
    type: "path",
    encode: {
      update: {
        path: val("M" + at(0, 0) + "L" + at(1, 0.34) + "L" + at(0.78, 0) + "L" + at(1, -0.34) + "Z"),
        fill: val(ink),
        strokeWidth: val(0),
      },
    },
  };
}

export function routeMarks(m: MapObject, world: GeoProjection | undefined, r: MapRoute): Mark[] {
  const project = m.type === "koreaMap" ? koreaProjector(m) : (world ?? mapProjection(m));
  const start = m.pins?.[r.from],
    end = m.pins?.[r.to];
  if (!start || !end || r.from === r.to) throw new TypeError(m.type + ".routes needs two distinct pin indices");
  const a = point(project(pair(start))!),
    b = point(project(pair(end))!);
  const ink = r.stroke ?? m.stroke ?? "#111111";
  let d: string | null, control: Point | undefined;
  if (m.type === "koreaMap" && (!inSheet(m, a) || !inSheet(m, b))) return [];
  const manual = r.mode === "straight" || r.mode === "curve" || (m.type === "koreaMap" && !r.mode);
  if (manual) {
    if (!available(m, start.lon, start.lat) || !available(m, end.lon, end.lat)) return [];
    const axis = arc(a, b);
    if (!axis) return [];
    if (r.mode === "curve") control = axis.at(2 * (r.bend ?? 0));
    d = "M" + fmt(a) + (control ? "Q" + fmt(control) + " " : "L") + fmt(b);
  } else {
    if (m.type === "koreaMap") {
      // The geographic midpoint is only meaningful on the continuous main
      // map. Across separate insets the line is a diagram connector.
      const path = geoInterpolate(pair(start), pair(end));
      const points = Array.from({length: 33}, (_, i) => point(project(path(i / 32))!));
      const limit = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y) / 5);
      const broken = points.some(
        (q, i) => !inSheet(m, q) || (i > 0 && Math.hypot(q.x - points[i - 1].x, q.y - points[i - 1].y) > limit),
      );
      d = "M" + (broken ? [a, b] : points).map(fmt).join("L");
    } else
      d = geoPath((world ?? mapProjection(m)).precision(0.1)).digits(2)({
        type: "LineString",
        coordinates: [pair(start), pair(end)],
      });
  }
  if (!d) return [];
  const marks: Mark[] = [
    {
      type: "path",
      encode: {
        update: {
          path: val(d),
          fill: val("transparent"),
          stroke: val(ink),
          strokeWidth: val(r.strokeWidth ?? 1.5),
          ...(r.dash && {strokeDash: val(r.dash)}),
        },
      },
    },
  ];
  if (r.arrow) {
    for (const last of [false, true]) {
      if (r.arrow !== "both" && r.arrow !== (last ? "end" : "start")) continue;
      const tip = last ? b : a,
        pin = last ? end : start;
      if (!inSheet(m, tip) || !available(m, pin.lon, pin.lat)) continue;
      const tangent = control ?? (manual ? (last ? a : b) : terminal(d, last));
      if (!tangent) continue;
      const mark = arrow(tip, tangent, pin, r.headSize ?? 8, ink);
      if (mark) marks.push(mark);
    }
  }
  return marks;
}
