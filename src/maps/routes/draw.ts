import {simplifyStroke} from "../../drawing/free-drawing.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {MapObject} from "../map-places.js";
import {pinLocation, pinProjector} from "../pin-coordinates.js";
import {maxWaypoints, type MapRoute, type MapPin, type RouteWaypoint} from "../world-types.js";
import {inSheet, pair, visibleSite} from "./path.js";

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
    if (constrain && origin) {
      const dx = pos.x - origin.x,
        dy = pos.y - origin.y;
      if (Math.abs((x - origin.x) * dy - (y - origin.y) * dx) > 1e-7 * Math.hypot(dx, dy)) continue;
    }
    if (d <= radius && visibleSite(m, p, {x, y})) {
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

export type DraftSite = RouteWaypoint & {pin?: number};
export function captureSite(m: MapObject, q: RoutePoint): DraftSite | undefined {
  const p = q.pin != null ? m.pins?.[q.pin] : groundSite(m, q);
  if (!p) return;
  return {lon: p.lon, lat: p.lat, ...(q.corner && {corner: true}), ...(q.pin != null && {pin: q.pin})};
}
export function appendRoute<T extends MapObject>(m: T, points: RoutePoint[], style: RouteStyle = {}): T {
  if (points.length < 2 || points.length > maxWaypoints + 2) return m;
  const draft: DraftSite[] = [];
  for (const p of points) {
    const q = captureSite(m, p);
    if (!q) return m;
    draft.push(q);
  }
  return appendSites(m, draft, style);
}
/** A draft stays in degrees so panning the map during drawing never
 * reinterprets the sites that were placed before the view changed. */
export function appendSites<T extends MapObject>(m: T, points: DraftSite[], style: RouteStyle = {}): T {
  if (points.length < 2 || points.length > maxWaypoints + 2) return m;
  const pins = [...(m.pins ?? [])];
  const endpoint = (q: DraftSite) => {
    if (q.pin != null) {
      const p = m.pins?.[q.pin];
      return p && p.lon === q.lon && p.lat === q.lat ? q.pin : undefined;
    }
    return pins.push(routeAnchor(q)) - 1;
  };
  const from = endpoint(points[0]),
    to = endpoint(points.at(-1)!);
  if (from == null || to == null || from === to) return m;
  const via: RouteWaypoint[] = points.slice(1, -1).map(({lon, lat, corner}) => ({lon, lat, ...(corner && {corner})}));
  const sites = [pins[from], ...via, pins[to]];
  if (sites.some((p, i) => i > 0 && p.lon === sites[i - 1].lon && p.lat === sites[i - 1].lat)) return m;
  const route: MapRoute = {mode: "curve", ...style, from, to, ...(via.length && {via})};
  return {...m, pins, routes: [...(m.routes ?? []), route]};
}
