import {mesh} from "topojson-client";
import type {GeometryCollection, Topology} from "topojson-specification";
import type {BorderScope, WorldMapMark} from "./world-types.js";

// Filter shared arcs before projecting. Coastlines belong to the land mesh.
// The same border must appear once regardless of the order of a selection.
export function boundaryVisible(mode: BorderScope["mode"], a: boolean, b: boolean) {
  switch (mode) {
    case "between":
      return a && b;
    case "each":
      return a || b;
    case "outline":
      return a !== b;
    case "hideWithin":
      return !(a && b);
  }
}
export function setBorders(m: WorldMapMark, ids: string[], mode?: BorderScope["mode"]): WorldMapMark {
  return {...m, borders: true, borderScope: mode && ids.length ? {ids: [...new Set(ids)].sort(), mode} : undefined};
}

type Atlas = Topology<{countries: GeometryCollection; land: GeometryCollection}>;
const cache = new WeakMap<Atlas, Map<string, ReturnType<typeof mesh>>>();
export function scopedBorders(atlas: Atlas, scope: BorderScope, codes: readonly string[]) {
  const ids = new Set(scope.ids);
  const key = scope.mode + ":" + [...ids].sort().join("/");
  let paths = cache.get(atlas);
  if (!paths) {
    paths = new Map();
    cache.set(atlas, paths);
  }
  const cached = paths.get(key);
  if (cached) return cached;
  for (const id of ids) if (!codes.includes(id)) throw new TypeError("Unknown country ID for borders: " + id);
  const shape = mesh(
    atlas,
    atlas.objects.countries,
    (a, b) => a !== b && boundaryVisible(scope.mode, ids.has(String(a.id)), ids.has(String(b.id))),
  );
  if (paths.size >= 6) paths.delete(paths.keys().next().value!);
  paths.set(key, shape);
  return shape;
}
