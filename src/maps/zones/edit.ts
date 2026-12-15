import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {curveRuler} from "../../graphics/curve-ruler.js";
import type {MapObject} from "../map-places.js";
import {maxWaypoints, type MapZone, type RouteWaypoint} from "../world-types.js";
import {gap, groundSite, routeAnchor} from "../routes/draw.js";
import {nearestRoute} from "../routes/edit.js";
import {projectSites, visibleSite} from "../routes/path.js";
import {zonePath} from "./path.js";

export type ZoneSelection = {zone: number; points: number[]; others?: number[]};
export type ZoneStyle = Omit<MapZone, "vertices">;
export const zoneIndices = (p: ZoneSelection) => [p.zone, ...(p.others ?? [])];
const same = (a: RouteWaypoint, b: RouteWaypoint) => a.lon === b.lon && a.lat === b.lat;
const simple = (vertices: RouteWaypoint[]) =>
  vertices.length >= 3 &&
  vertices.length <= maxWaypoints &&
  !vertices.some((p, i) => same(p, vertices[(i + 1) % vertices.length]));

export function appendZone<T extends MapObject>(m: T, draft: RouteWaypoint[], style: ZoneStyle = {}): T {
  const vertices = draft.map(({lon, lat, corner}) => ({lon, lat, ...(corner && {corner})}));
  if (vertices.length > 1 && same(vertices[0], vertices.at(-1)!)) vertices.pop();
  if (!simple(vertices)) return m;
  const points = projectSites(m, vertices);
  const [a, b] = points;
  // Ignore an accidental double click or a straight scratch. Check distance
  // from the first chord, not signed area (a crossed draft can be edited).
  if (!points.some((p) => Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) > 1e-6)) return m;
  return {...m, zones: [...(m.zones ?? []), {...style, vertices}]};
}
export function patchZones<T extends MapObject>(m: T, selection: ZoneSelection, patch: ZoneStyle): T {
  if (!m.zones?.[selection.zone]) return m;
  const ids = new Set(zoneIndices(selection));
  return {...m, zones: m.zones.map((z, i) => (ids.has(i) ? {...z, ...patch} : z))};
}
export function setVertices<T extends MapObject>(m: T, index: number, vertices: RouteWaypoint[]): T {
  const z = m.zones?.[index];
  if (!z || !simple(vertices)) return m;
  return {...m, zones: m.zones!.with(index, {...z, vertices})};
}
export function removeZones<T extends MapObject>(m: T, selection: ZoneSelection): T {
  const z = m.zones?.[selection.zone];
  if (!z) return m;
  if (selection.points.length)
    return setVertices(
      m,
      selection.zone,
      z.vertices.filter((_, i) => !selection.points.includes(i)),
    );
  const ids = new Set(zoneIndices(selection));
  const zones = m.zones!.filter((_, i) => !ids.has(i));
  return {...m, zones: zones.length ? zones : undefined};
}
export function zoneCorners<T extends MapObject>(m: T, selection: ZoneSelection): T {
  const z = m.zones?.[selection.zone],
    ids = selection.points;
  if (!z || !ids.length) return m;
  const make = !ids.every((i) => z.vertices[i]?.corner);
  const next = patchZones(m, selection, {mode: "curve"});
  return setVertices(
    next,
    selection.zone,
    z.vertices.map((p, i) => (ids.includes(i) ? {...p, corner: make || undefined} : p)),
  );
}
export function insertVertex<T extends MapObject>(m: T, index: number, point: Point, corner = false) {
  const z = m.zones?.[index];
  if (!z || z.vertices.length >= maxWaypoints) return;
  const path = zonePath(m, z);
  if (!path) return;
  const closed = z.vertices.concat(z.vertices[0]);
  let at: Point, leg: number;
  if (path.knots) {
    const line = curveRuler(path.knots, true);
    const hit = line.nearest(point);
    at = line.at(hit.at);
    leg = hit.i;
  } else {
    const hit = nearestRoute(
      {...m, pins: [routeAnchor(closed[0]), routeAnchor(closed.at(-1)!)]},
      {from: 0, to: 1, via: closed.slice(1, -1), mode: "greatCircle"},
      point,
    );
    if (!hit) return;
    leg = hit.leg;
    at = hit.point;
  }
  if (gap(at, path.anchors[leg]) < 1e-4 || gap(at, path.anchors[(leg + 1) % path.anchors.length]) < 1e-4) return;
  const site = groundSite(m, at);
  if (!site) return;
  const vertices = z.vertices.toSpliced(leg + 1, 0, {...site, ...(corner && {corner})});
  const next = setVertices(m, index, vertices);
  if (next !== m) return {next, at, pick: {zone: index, points: [leg + 1]}};
}
/** World, Korea and insets have different inverse projections. Translate in
 * paper space. Reject the gesture atomically if any vertex cannot return. */
export function moveZones<T extends MapObject>(m: T, pick: ZoneSelection, delta: Point, shift = false): T {
  const dx = shift && Math.abs(delta.x) < Math.abs(delta.y) ? 0 : delta.x;
  const dy = shift && Math.abs(delta.y) <= Math.abs(delta.x) ? 0 : delta.y;
  if (!dx && !dy) return m;
  let next = m;
  for (const i of zoneIndices(pick)) {
    const z = m.zones?.[i];
    if (!z) return m;
    const ps = projectSites(m, z.vertices);
    const vertices = z.vertices.slice();
    for (const j of pick.points.length ? pick.points : vertices.keys()) {
      const p = ps[j];
      if (!p || !visibleSite(m, vertices[j], p)) return m;
      const site = groundSite(m, {x: p.x + dx, y: p.y + dy});
      if (!site) return m;
      vertices[j] = {...vertices[j], ...site};
    }
    if (!simple(vertices)) return m;
    next = setVertices(next, i, vertices);
  }
  return next;
}
export function pickedZone(
  prior: ZoneSelection | undefined,
  index: number,
  point?: number,
  multi = false,
  drag = false,
): ZoneSelection | undefined {
  if (point != null) {
    const ids = prior?.zone === index ? prior.points : [];
    const points =
      drag && ids.includes(point)
        ? ids
        : !multi
          ? [point]
          : ids.includes(point)
            ? ids.filter((i) => i !== point)
            : [...ids, point];
    return {zone: index, points};
  }
  const ids = prior && !prior.points.length ? zoneIndices(prior) : [];
  if (drag && ids.includes(index)) return prior;
  if (!multi) return {zone: index, points: []};
  const [zone, ...others] = ids.includes(index) ? ids.filter((i) => i !== index) : [index, ...ids];
  return zone === undefined ? undefined : {zone, points: [], others};
}
