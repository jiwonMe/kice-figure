import {simplifyStroke} from "../../drawing/free-drawing.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {MapObject} from "../map-places.js";
import {pinLocation, pinProjector} from "../pin-coordinates.js";
import {maxWaypoints, type MapRoute, type MapPin, type RouteWaypoint} from "../world-types.js";
import {inSheet, pair} from "./path.js";

export type RoutePoint = Point & {pin?: number; corner?: boolean};
export type RouteStyle = Omit<MapRoute, "from" | "to" | "via">;
export const gap = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
export function routeAnchor({lon, lat}: RouteWaypoint): MapPin {
  return {lon, lat, label: "", symbol: "none", routeAnchor: true};
}
/** Use the actual inverse projection (including inset frames). Don't clamp
 * to a globe edge, skip across an inset or silently move off the page. */
export function groundSite(m: MapObject, q: Point) {
  if (!inSheet(m, q)) return;
  const ll = pinLocation(m, q.x, q.y);
  if (!ll || !Number.isFinite(ll[0] + ll[1]) || Math.abs(ll[0]) > 180 || Math.abs(ll[1]) > 90) return;
  const [x, y] = pinProjector(m)(ll);
  if (!(gap(q, {x, y}) < 0.01)) return;
  return {lon: +ll[0].toFixed(8), lat: +ll[1].toFixed(8)};
}
export function snapSite(m: MapObject, q: Point, radius: number, origin?: Point, constrain = false): RoutePoint {
  let pos = {x: q.x, y: q.y};
  if (constrain && origin) {
    const a = (Math.round((Math.atan2(q.y - origin.y, q.x - origin.x) * 4) / Math.PI) * Math.PI) / 4;
    const r = gap(q, origin);
    pos = {x: origin.x + r * Math.cos(a), y: origin.y + r * Math.sin(a)};
  }
  if (!m.pins?.length || radius <= 0) return pos;
  const project = pinProjector(m);
  let hit: RoutePoint = pos;
  for (const [pin, p] of m.pins.entries()) {
    const [x, y] = project(pair(p));
    const d = gap(pos, {x, y});
    if (d <= radius && inSheet(m, {x, y})) {
      hit = {x, y, pin};
      radius = d;
    }
  }
  return hit;
}

/** Reduce a dragged stroke in screen space, preserving both ends. Clicked
 * vertices are never fed to the simplifier. */
export function traceRoute(points: RoutePoint[], unit: number) {
  let error = 1.2 * Math.max(0.001, unit);
  let result = points;
  if (points.length > 2) {
    do {
      result = simplifyStroke(points, error);
      error *= 1.5;
    } while (result.length > maxWaypoints + 2);
  }
  return result;
}

export function appendRoute<T extends MapObject>(m: T, points: RoutePoint[], style: RouteStyle = {}): T {
  if (points.length < 2 || points.length > maxWaypoints + 2) return m;
  const pins = [...(m.pins ?? [])];
  const endpoint = (q: RoutePoint) => {
    if (q.pin != null) return m.pins?.[q.pin] ? q.pin : undefined;
    const p = groundSite(m, q);
    if (p) return pins.push(routeAnchor(p)) - 1;
  };
  const from = endpoint(points[0]),
    to = endpoint(points.at(-1)!);
  if (from == null || to == null || from === to) return m;
  const via: RouteWaypoint[] = [];
  for (const q of points.slice(1, -1)) {
    const p = groundSite(m, q);
    if (!p) return m;
    via.push(q.corner ? {...p, corner: true} : p);
  }
  const sites = [pins[from], ...via, pins[to]];
  if (sites.some((p, i) => i > 0 && p.lon === sites[i - 1].lon && p.lat === sites[i - 1].lat)) return m;
  const route: MapRoute = {mode: "curve", ...style, from, to, ...(via.length && {via})};
  return {...m, pins, routes: [...(m.routes ?? []), route]};
}
