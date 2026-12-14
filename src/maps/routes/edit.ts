import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {MapObject} from "../map-places.js";
import {removeMapItems} from "../map-edit.js";
import {pinProjector} from "../pin-coordinates.js";
import {maxWaypoints, type MapRoute, type RouteWaypoint} from "../world-types.js";
import {gap, groundSite, routeAnchor} from "./draw.js";
import {pair, routeMode, routePath, routeSites} from "./path.js";

/** The same address is used by both editors. Index 0 is the first pin,
 * 1…n are via points, and n+1 is the last pin. */
export type RouteSelection = {route: number; points: number[]};
export function routeSelection(m: MapObject, selection?: RouteSelection) {
  if (!selection) return;
  const r = m.routes?.[selection.route];
  if (!r) return;
  const last = (r.via?.length ?? 0) + 1;
  return {...selection, points: selection.points.filter((i) => i >= 0 && i <= last)};
}
export function setRoute<T extends MapObject>(m: T, index: number, route: MapRoute): T {
  if (!m.routes?.[index]) return m;
  return {...m, routes: m.routes.with(index, route)};
}
export function reverseRoute(r: MapRoute): MapRoute {
  return {
    ...r,
    from: r.to,
    to: r.from,
    ...(r.via && {via: [...r.via].reverse()}),
    ...(r.bend != null && {bend: -r.bend}),
  };
}
export function internalSites(r: MapRoute, points: number[]) {
  return points.filter((i) => i > 0 && i <= (r.via?.length ?? 0));
}
export function setCorners(r: MapRoute, points: number[], corner: boolean): MapRoute {
  if (!r.via?.length) return r;
  return {
    ...r,
    mode: "curve",
    via: r.via.map((p, j) => (points.includes(j + 1) ? {...p, corner: corner || undefined} : p)),
  };
}
export function withoutSites(r: MapRoute, points: number[]): MapRoute {
  if (!r.via?.length) return r;
  const via = r.via.filter((_, i) => !points.includes(i + 1));
  return {...r, via: via.length ? via : undefined};
}
export function removeRoute(m: MapObject, index: number): MapObject {
  const r = m.routes?.[index];
  if (!r) return m;
  const routes = m.routes!.filter((_, i) => i !== index);
  const unused = [r.from, r.to].filter((i) => {
    const p = m.pins?.[i];
    return (
      p?.routeAnchor &&
      p.symbol === "none" &&
      !p.label &&
      !p.card &&
      !p.area &&
      !p.readout &&
      !p.windRose &&
      !p.pie &&
      p.value == null &&
      p.band == null &&
      !routes.some((a) => a.from === i || a.to === i)
    );
  });
  const next = {...m, routes};
  return unused.length
    ? removeMapItems(
        next,
        unused.map((i) => "pin:" + i),
      )
    : next;
}
/** Apply one gesture atomically. A failed inverse for one member must not
 * distort the rest of a selection. Moving a shared pin updates every branch. */
export function moveSites<T extends MapObject>(m: T, selection: RouteSelection, delta: Point, axis = false): T {
  const {route, points} = selection,
    r = m.routes?.[route];
  if (!r || !points.length || (!delta.x && !delta.y)) return m;
  const sites = routeSites(m, r);
  const dx = axis && Math.abs(delta.x) < Math.abs(delta.y) ? 0 : delta.x;
  const dy = axis && Math.abs(delta.y) <= Math.abs(delta.x) ? 0 : delta.y;
  const project = pinProjector(m);
  const moved = new Map<number, RouteWaypoint>();
  for (const i of points) {
    const p = sites[i];
    if (!p) return m;
    const [x, y] = project(pair(p));
    const to = groundSite(m, {x: x + dx, y: y + dy});
    if (!to) return m;
    moved.set(i, to);
  }
  const all = sites.map((p, i) => moved.get(i) ?? p);
  if (all.some((p, i) => i > 0 && p.lon === all[i - 1].lon && p.lat === all[i - 1].lat)) return m;
  let pins = m.pins!;
  for (const [i, id] of [
    [0, r.from],
    [sites.length - 1, r.to],
  ]) {
    const p = moved.get(i);
    if (p) pins = pins.with(id, {...pins[id], ...p});
  }
  const via = r.via?.map((p, i) => (moved.has(i + 1) ? {...p, ...moved.get(i + 1)} : p));
  return setRoute({...m, pins}, route, {...r, via});
}

/** A streamed geodesic can be split across the antimeridian or clipped
 * at a globe rim. Recover the leg by projecting the individual arcs, never
 * by connecting the ends of two visible pieces across the page. */
export function nearestRoute(m: MapObject, r: MapRoute, q: Point) {
  const sites = routeMode(m, r) === "greatCircle" && r.via?.length ? routeSites(m, r) : undefined;
  let best: {leg: number; point: Point; distance: number; fraction: number} | undefined;
  const inspect = (view: MapObject, route: MapRoute, leg?: number) => {
    const g = routePath(view, route);
    if (!g) return;
    for (const line of g.rulers) {
      if (line.length < 1e-6) continue;
      const hit = line.nearest(q);
      if (!best || hit.distance < best.distance)
        best = {leg: leg ?? hit.i, point: line.at(hit.at), distance: hit.distance, fraction: hit.at};
    }
  };
  if (sites) {
    for (let i = 0; i < sites.length - 1; i++) {
      const pins = [sites[i], sites[i + 1]].map(routeAnchor);
      inspect({...m, pins}, {from: 0, to: 1, mode: "greatCircle"}, i);
    }
  } else inspect(m, r);
  return best;
}
export function insertSite(m: MapObject, r: MapRoute, q: Point, corner = false) {
  if ((r.via?.length ?? 0) >= maxWaypoints) return;
  const hit = nearestRoute(m, r, q);
  if (!hit) return;
  const p = groundSite(m, hit.point);
  if (!p) return;
  const sites = routeSites(m, r);
  const project = pinProjector(m);
  for (const i of [hit.leg, hit.leg + 1]) {
    const [x, y] = project(pair(sites[i]));
    if (gap(hit.point, {x, y}) < 0.002) return {route: r, index: i};
  }
  const via = [...(r.via ?? [])];
  let i = hit.leg;
  // A legacy two-pin curve stores its shape as a signed midpoint offset.
  // Keep the apex when inserting away from the midpoint.
  if (!via.length && r.mode === "curve" && r.bend && Math.abs(hit.fraction - 0.5) > 0.12) {
    const mid = routePath(m, r)?.rulers[0].at(0.5);
    const apex = mid && groundSite(m, mid);
    if (apex) {
      via.push(apex);
      if (hit.fraction > 0.5) i++;
    }
  }
  via.splice(i, 0, corner ? {...p, corner: true} : p);
  return {route: {...r, bend: undefined, via}, index: i + 1};
}
/** Convert an interior point into a shared anchor without putting a dot
 * or two new arrowheads in the published figure. */
export function branchRoute<T extends MapObject>(m: T, index: number, site: number) {
  const r = m.routes?.[index];
  if (!r?.via?.[site - 1]) return;
  const pins = [...m.pins!, routeAnchor(r.via[site - 1])];
  const pin = pins.length - 1;
  function half(from: number, to: number, via: RouteWaypoint[], arrow?: MapRoute["arrow"]): MapRoute {
    return {...r!, from, to, via: via.length ? via : undefined, bend: undefined, arrow};
  }
  const first = half(
    r.from,
    pin,
    r.via.slice(0, site - 1),
    r.arrow === "both" || r.arrow === "start" ? "start" : undefined,
  );
  const second = half(pin, r.to, r.via.slice(site), r.arrow === "both" || r.arrow === "end" ? "end" : undefined);
  const routes = m.routes!.with(index, first).concat(second);
  return {map: {...m, pins, routes} as T, pin};
}
