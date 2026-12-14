import {geoInterpolate, geoPath, type GeoProjection} from "d3-geo";
import {curveRuler, roundedPath, type CurveRuler} from "../../graphics/curve-ruler.js";
import type {CurveKnot} from "../../graphics/cubic.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {koreaProjector} from "../pin-coordinates.js";
import type {MapRoute, RouteWaypoint} from "../world-types.js";
import {mapProjection, onGlobe} from "../world-projection.js";
import type {MapObject} from "../map-places.js";

export const inSheet = (m: MapObject, p: Point) => p.x >= 0 && p.y >= 0 && p.x <= m.width && p.y <= m.height;
export const visibleSite = (m: MapObject, site: RouteWaypoint, p: Point) =>
  inSheet(m, p) && (m.type === "koreaMap" || onGlobe(m, site.lon, site.lat));
export const pair = (p: RouteWaypoint): [number, number] => [p.lon, p.lat];
const point = (v: number[]): Point => ({x: v[0], y: v[1]});
export const routeMode = (m: MapObject, r: MapRoute) => r.mode ?? (m.type === "koreaMap" ? "straight" : "greatCircle");

export function routeSites(m: MapObject, r: MapRoute) {
  const start = m.pins?.[r.from],
    end = m.pins?.[r.to];
  if (!start || !end || r.from === r.to) throw new TypeError(m.type + ".routes needs two distinct pin indices");
  return [start, ...(r.via ?? []), end] as RouteWaypoint[];
}
export function projectSites(m: MapObject, sites: RouteWaypoint[], world?: GeoProjection) {
  const project = m.type === "koreaMap" ? koreaProjector(m) : (world ?? mapProjection(m));
  return sites.map((q) => point(project(pair(q))!));
}
/** d3 resamples geodesics and splits them at the seam and horizon.
 * Preserve those breaks in hit testing, railroad ties and direction arrows. */
function projectedLines(d: string): CurveRuler[] {
  return d
    .split("M")
    .filter(Boolean)
    .flatMap((block) => {
      const nodes = block.split("L").map((p) => point(p.split(",").map(Number)));
      return nodes.length > 1 ? [curveRuler(nodes)] : [];
    });
}
function koreanLeg(m: MapObject, a: RouteWaypoint, b: RouteWaypoint, project: ReturnType<typeof koreaProjector>) {
  const path = geoInterpolate(pair(a), pair(b));
  const nodes = Array.from({length: 33}, (_, i) => point(project(path(i / 32))));
  const first = nodes[0],
    last = nodes[nodes.length - 1];
  const limit = Math.max(1, Math.hypot(first.x - last.x, first.y - last.y) / 5);
  // A great circle between separate inset frames has no continuous paper trace.
  if (nodes.some((p, i) => !inSheet(m, p) || (i > 0 && Math.hypot(p.x - nodes[i - 1].x, p.y - nodes[i - 1].y) > limit)))
    return [first, last];
  return nodes;
}

/** Elevated quadratic expressed as a cubic for exact tangents and hit tests. */
function bendNodes(a: Point, b: Point, bend: number): CurveKnot[] {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy);
  if (len < 1e-6) return [a, b];
  const u = dx / 3,
    v = dy / 3,
    k = (4 * bend) / (3 * len);
  return [
    {...a, out: {x: u - k * dy, y: v + k * dx}},
    {...b, in: {x: -u - k * dy, y: -v + k * dx}},
  ];
}

export function routePath(m: MapObject, r: MapRoute, world?: GeoProjection) {
  const sites = routeSites(m, r);
  const anchors = projectSites(m, sites, world);
  const mode = routeMode(m, r);
  if (m.type === "koreaMap" && anchors.some((p) => !Number.isFinite(p.x + p.y))) return;
  let d = "",
    rulers: CurveRuler[] = [];
  if (mode === "greatCircle" && m.type === "worldMap") {
    d =
      geoPath((world ?? mapProjection(m)).precision(0.1)).digits(3)({
        type: "LineString",
        coordinates: sites.map(pair),
      }) ?? "";
    rulers = projectedLines(d);
  } else {
    if (m.type === "worldMap" && sites.some((q) => !onGlobe(m, q.lon, q.lat))) return;
    let knots: CurveKnot[] = anchors;
    if (mode === "greatCircle" && m.type === "koreaMap") {
      const project = koreaProjector(m);
      knots = sites.slice(1).flatMap((q, i) => koreanLeg(m, sites[i], q, project).slice(i ? 1 : 0));
    } else if (mode === "curve") {
      knots =
        sites.length === 2
          ? bendNodes(anchors[0], anchors[1], r.bend ?? 0)
          : roundedPath(anchors.map((p, i) => (sites[i].corner ? {...p, smooth: false} : p)));
    }
    const line = curveRuler(knots);
    d = line.d;
    rulers = [line];
  }
  if (!rulers.some((line) => line.length > 1e-6)) return;
  const tangent = (last: boolean) => {
    const line = last ? rulers[rulers.length - 1] : rulers[0];
    const tip = last ? anchors[anchors.length - 1] : anchors[0],
      edge = line.at(last ? 1 : 0);
    if (Math.hypot(tip.x - edge.x, tip.y - edge.y) > 0.05) return;
    const n = Math.min(0.25, 0.1 / line.length);
    return line.at(last ? 1 - n : n);
  };
  return {d, rulers, sites, anchors, tangent};
}
