import {mesh} from "topojson-client";
import type {GeometryObject} from "topojson-specification";
import type {WorldTopology} from "../world-joins.js";
import type {BorderOverride, WorldMapMark} from "../world-types.js";
import {boundaryVisible} from "../world-borders.js";
import {mapProjection} from "../world-projection.js";
import {mapPath} from "../map-path.js";

export type CountryPair = [string, string];
export type SharedEdge = {id: string; ids: CountryPair};
export type ProjectedEdge = SharedEdge & {d: string};
export const pairId = (a: string, b: string) => (a < b ? a + "/" + b : b + "/" + a);
export function edgeIds(id: string): CountryPair {
  if (!/^\d{3}\/\d{3}$/.test(id)) throw new TypeError("올바른 국경선 ID가 아닙니다. " + id);
  return [id.slice(0, 3), id.slice(4)];
}
type Link = SharedEdge & {arcs: number[]; line?: ReturnType<typeof mesh>};
const byAtlas = new WeakMap<WorldTopology, Map<string, Link>>();
/** TopoJSON uses complementary signed indices for the same arc on opposing
 * sides. Derive actual neighbours once, including exclaves and joined areas.
 * Unnumbered features are left on the default, non-editable border mesh. */
function network(atlas: WorldTopology) {
  const found = byAtlas.get(atlas);
  if (found) return found;
  const owners = new Map<number, string>(),
    links = new Map<string, Link>();
  const visit = (g: GeometryObject) => {
    if (typeof g.id !== "string" || !/^\d{3}$/.test(g.id)) return;
    const rings = g.type === "Polygon" ? g.arcs : g.type === "MultiPolygon" ? g.arcs.flat() : [];
    for (const ring of rings)
      for (const arc of ring) {
        const i = arc < 0 ? ~arc : arc;
        const a = owners.get(i);
        if (!a) owners.set(i, g.id);
        else if (a !== g.id) {
          const id = pairId(a, g.id);
          let link = links.get(id);
          if (!link) links.set(id, (link = {id, ids: edgeIds(id), arcs: []}));
          link.arcs.push(arc);
        }
      }
  };
  for (const g of atlas.objects.countries.geometries) visit(g);
  byAtlas.set(atlas, links);
  return links;
}
export function adjacentPairs(atlas: WorldTopology, allow?: string[]): SharedEdge[] {
  const ids = allow && new Set(allow);
  return [...network(atlas).values()]
    .filter((q) => !ids || q.ids.every((id) => ids.has(id)))
    .map(({id, ids}) => ({id, ids}));
}
function pairLine(atlas: WorldTopology, link: Link) {
  return (link.line ??= mesh(atlas, {type: "LineString", arcs: link.arcs}));
}
const projected = new WeakMap<WorldTopology, Map<string, ProjectedEdge[]>>();
/** The hit targets and the corresponding ink share exactly the same paths. */
export function projectBorders(m: WorldMapMark, atlas: WorldTopology, key: string, allow?: string[]): ProjectedEdge[] {
  let cache = projected.get(atlas);
  if (!cache) projected.set(atlas, (cache = new Map()));
  const identity = key + JSON.stringify(allow ?? null);
  const found = cache.get(identity);
  if (found) return found;
  const ids = allow && new Set(allow);
  const path = mapPath(mapProjection(m), m.detail, m.islandMinArea);
  const result: ProjectedEdge[] = [];
  for (const link of network(atlas).values()) {
    if (ids && !link.ids.every((id) => ids.has(id))) continue;
    const d = path(pairLine(atlas, link));
    if (d) result.push({id: link.id, ids: link.ids, d});
  }
  if (cache.size >= 5) cache.delete(cache.keys().next().value!);
  cache.set(identity, result);
  return result;
}
export function overrideIndex(m: WorldMapMark, codes: readonly string[]) {
  const overrides = new Map<string, BorderOverride>();
  for (const q of m.borderOverrides ?? []) {
    const [a, b] = q.ids;
    if (q.ids.length !== 2 || a === b || !codes.includes(a) || !codes.includes(b))
      throw new TypeError("국경선은 서로 다른 두 국가의 코드로 지정하세요. " + q.ids.join(", "));
    const id = pairId(a, b);
    if (overrides.has(id)) throw new TypeError("같은 국경선이 두 번 지정되었습니다. " + id);
    overrides.set(id, q);
  }
  return overrides;
}

export function inScope(m: WorldMapMark, [a, b]: CountryPair) {
  const scope = m.borderScope;
  return !scope || boundaryVisible(scope.mode, scope.ids.includes(a), scope.ids.includes(b));
}

/** Omit styled edges from the default stroke. Overlaying a dotted line on a
 * solid stroke would leave its gaps filled and print a misleading boundary. */
export function baseMesh(
  atlas: WorldTopology,
  m: WorldMapMark,
  allow: string[] | undefined,
  overrides: Map<string, BorderOverride>,
  codes: readonly string[],
) {
  if (m.borderOverridesOnly) return;
  const allowed = allow && new Set(allow);
  for (const id of m.borderScope?.ids ?? [])
    if (!codes.includes(id)) throw new TypeError("Unknown country ID for borders: " + id);
  return mesh(atlas, atlas.objects.countries, (a, b) => {
    if (a === b) return false;
    const from = String(a.id),
      to = String(b.id);
    if (allowed && (!allowed.has(from) || !allowed.has(to))) return false;
    return !overrides.has(pairId(from, to)) && inScope(m, [from, to]);
  });
}
export function externalEdge(atlas: WorldTopology, allow?: string[]) {
  const ids = allow && new Set(allow);
  return mesh(atlas, atlas.objects.countries, (a, b) => {
    if (!ids) return a === b;
    if (a === b) return ids.has(String(a.id));
    return ids.has(String(a.id)) !== ids.has(String(b.id));
  });
}
