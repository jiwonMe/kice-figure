import type {MapObject} from "../map-places.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";
import {
  branchRoute,
  insertSite,
  internalSites,
  removeRoute,
  reverseRoute,
  setCorners,
  setRoute,
  withoutSites,
  type RouteSelection,
} from "./edit.js";

export const routeKey = (i: number, site?: number) => (site == null ? "road:" + i : "via:" + i + ":" + site);
export function routePartOf(m: MapObject, key?: string) {
  const found = key && /^(?:road:(\d+)|via:(\d+):(\d+))$/.exec(key);
  if (!found) return;
  const route = Number(found[1] ?? found[2]),
    r = m.routes?.[route];
  if (!r) return;
  const site = found[3] ? Number(found[3]) : undefined;
  if (site != null && !r.via?.[site - 1]) return;
  return {route, r, site};
}
export function routeSelectionOf(m: MapObject, keys: string[]): RouteSelection | undefined {
  const active = routePartOf(m, keys.at(-1));
  if (!active) return;
  return {
    route: active.route,
    points: keys.flatMap((key) => {
      const q = routePartOf(m, key);
      return q?.route === active.route && q.site != null ? [q.site] : [];
    }),
  };
}
export function removeRoutePart(m: MapObject, key: string) {
  const q = routePartOf(m, key);
  if (!q) return;
  return q.site == null ? removeRoute(m, q.route) : setRoute(m, q.route, withoutSites(q.r, [q.site]));
}
export function editRoutePart(
  m: MapObject,
  selection: RouteSelection,
  action: "corner" | "branch" | "reverse" | "select" | "insert",
  point?: DiagramPoint,
) {
  const {route, points} = selection,
    r = m.routes?.[route];
  if (!r) return;
  const result = (next: MapObject, which = points) => ({
    next,
    keys: which.length ? which.map((i) => routeKey(route, i)) : [routeKey(route)],
  });
  switch (action) {
    case "select":
      return result(m, r.via?.map((_, j) => j + 1) ?? []);
    case "insert": {
      const add = point && insertSite(m, r, point);
      if (add) return result(setRoute(m, route, add.route), internalSites(add.route, [add.index]));
      return;
    }
    case "reverse":
      return result(
        setRoute(m, route, reverseRoute(r)),
        points.map((i) => (r.via?.length ?? 0) + 1 - i),
      );
    case "corner": {
      const inner = internalSites(r, points);
      if (!inner.length) return;
      return result(setRoute(m, route, setCorners(r, inner, !inner.every((i) => r.via![i - 1].corner))));
    }
    case "branch": {
      const added = points.length === 1 && branchRoute(m, route, points[0]);
      if (added) return result(added.map, []);
    }
  }
}
