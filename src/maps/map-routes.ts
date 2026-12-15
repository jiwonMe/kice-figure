import {geoInterpolate, type GeoProjection} from "d3-geo";
import {DiagramPainter} from "../graphics/diagram.js";
import {drawTrack, trackWidth} from "../graphics/route-stroke.js";
import {routePath} from "./routes/path.js";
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
  if (r.via?.length) return;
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
  // Drawn frontiers are rendered together below the coastline and city labels.
  if (r.boundary) return [];
  const g = routePath(m, r, world);
  if (!g) return [];
  const {d, rulers, anchors} = g;
  const a = anchors[0],
    b = anchors[anchors.length - 1];
  const start = m.pins![r.from],
    end = m.pins![r.to];
  const ink = r.stroke ?? m.stroke ?? "#111111";
  const clipped = m.type === "koreaMap" && anchors.some((p) => !inSheet(m, p));
  if (clipped && !r.via?.length) return [];
  const width = trackWidth(r);
  const painter = new DiagramPainter(width);
  if (r.track) drawTrack(painter, d, rulers, r, width, ink, r.dash);
  else painter.path(d, width, undefined, ink, r.via?.length ? "round" : undefined, r.dash);
  const marks = painter.marks;
  if (r.arrow) {
    for (const last of [false, true]) {
      if (r.arrow !== "both" && r.arrow !== (last ? "end" : "start")) continue;
      const tip = last ? b : a,
        pin = last ? end : start;
      if (!inSheet(m, tip) || !available(m, pin.lon, pin.lat)) continue;
      const tangent = g.tangent(last);
      if (!tangent) continue;
      const mark = arrow(tip, tangent, pin, r.headSize ?? 8, ink);
      if (mark) marks.push(mark);
    }
  }
  if (clipped)
    return [{type: "group", clip: true, encode: {update: {width: val(m.width), height: val(m.height)}}, marks}];
  return marks;
}
