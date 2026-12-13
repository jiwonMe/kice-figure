import {mergeArcs, neighbors} from "topojson-client";
import type {GeometryCollection, Topology, Polygon, MultiPolygon, GeometryObject} from "topojson-specification";
import {atlasAreas, type AtlasArea, type AtlasJoin} from "./world-types.js";

export type WorldTopology = Topology<{countries: GeometryCollection; land: GeometryCollection}>;
const cache = new WeakMap<WorldTopology, Map<string, WorldTopology>>();
const adjacency = new WeakMap<WorldTopology, number[][]>();
const polygon = (g: GeometryObject): g is Polygon | MultiPolygon => g.type === "Polygon" || g.type === "MultiPolygon";
function unkeyed(g: GeometryObject): AtlasArea | undefined {
  const name = g.properties && "name" in g.properties ? g.properties.name : undefined;
  return g.id == null && typeof name === "string" && Object.hasOwn(atlasAreas, name) ? (name as AtlasArea) : undefined;
}
// Neighbours are ranked by shared arcs, never by an inferred affiliation.
export function adjacentAreas(atlas: WorldTopology, id: string) {
  const shapes = atlas.objects.countries.geometries;
  let index = adjacency.get(atlas);
  if (!index) adjacency.set(atlas, (index = neighbors(shapes)));
  const matches = new Set<AtlasArea>();
  for (let i = 0; i < shapes.length; i++)
    if (shapes[i].id === id) {
      for (const j of index[i]) {
        const area = unkeyed(shapes[j]);
        if (area) matches.add(area);
      }
    }
  return [...matches];
}

/** Remove common arcs for this diagram only. The preview, region hit targets,
 * scoped land, borders, label anchor and export must read the same topology. */
export function joinedAtlas(atlas: WorldTopology, entries?: readonly AtlasJoin[]): WorldTopology {
  if (!entries?.length) return atlas;
  const key = JSON.stringify(entries.map(({id, area}) => [id, area]).sort());
  let views = cache.get(atlas);
  if (!views) cache.set(atlas, (views = new Map()));
  const cached = views.get(key);
  if (cached) return cached;
  const countries = atlas.objects.countries;
  const shapes = countries.geometries.filter(polygon);
  const used = new Set<AtlasArea>();
  const targets = new Map<string, (Polygon | MultiPolygon)[]>();
  for (const {id, area} of entries) {
    if (!Object.hasOwn(atlasAreas, area)) throw TypeError("Unknown map area: " + area);
    if (used.has(area)) throw TypeError("A map area can be joined only once: " + area);
    const region = shapes.find((g) => unkeyed(g) === area);
    const group = targets.get(id) ?? shapes.filter((g) => g.id === id);
    if (!region || !group.length || !/^\d{3}$/.test(id))
      throw TypeError("Unknown map area or country: " + area + " / " + id);
    used.add(area);
    group.push(region);
    targets.set(id, group);
  }
  const geometries: GeometryObject[] = [];
  for (const g of countries.geometries) {
    const area = unkeyed(g);
    if (area && used.has(area)) continue;
    const group = typeof g.id === "string" ? targets.get(g.id) : undefined;
    if (!group) geometries.push(g);
    else if (g === group[0]) geometries.push({...g, ...mergeArcs(atlas, group)});
  }
  const result = {...atlas, objects: {...atlas.objects, countries: {...countries, geometries}}};
  if (views.size >= 3) views.delete(views.keys().next().value!);
  views.set(key, result);
  return result;
}
