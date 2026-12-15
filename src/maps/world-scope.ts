import atlasData from "world-atlas/countries-10m.json" with {type: "json"};
import {divisionOwners} from "./division-index.js";
import {rejoinDateLine} from "./date-line.js";
import {merge, mesh} from "topojson-client";
import {geoArea} from "d3-geo";
import type {GeometryCollection, Topology, MultiPolygon, Polygon} from "topojson-specification";
import type {WorldMapMark} from "./world-types.js";
import {boundaryVisible} from "./world-borders.js";

type Atlas = Topology<{countries: GeometryCollection; land: GeometryCollection}>;

const topology = atlasData as unknown as Atlas;
export const countryIds = [
  ...new Set(topology.objects.countries.geometries.flatMap((g) => (typeof g.id === "string" ? [g.id] : []))),
];
// Scope changes which countries supply the background. Off-scope rows are
// kept in the document so a teacher can restore the surrounding map.
export function visibleCountries(m: WorldMapMark) {
  if (m.divisions?.isolate) return divisionOwners(m.divisions);
  let codes = m.include?.length ? m.include : undefined;
  if (m.exclude?.length) {
    const hidden = new Set(m.exclude);
    for (const id of hidden)
      if (!countryIds.includes(id)) throw new TypeError("Unknown country ID for background: " + id);
    codes = (codes ?? countryIds).filter((id) => !hidden.has(id));
  }
  if (!codes || !m.divisions) return codes;
  // An explicitly enabled subdivision layer always brings its parent back.
  return [...new Set([...codes, ...divisionOwners(m.divisions)])];
}
/** Excluding one country from the world must not erase all geographic
 * areas without ISO codes. An explicit whitelist still shows only its IDs. */
export function countryFilter(m: WorldMapMark, allow?: string[]) {
  const ids = new Set(allow);
  const allOther = !m.include?.length && !m.divisions?.isolate;
  return (id: string | number | undefined) => !allow || (typeof id === "string" ? ids.has(id) : allOther);
}
export function setBackgroundHidden(m: WorldMapMark, ids: string[], hidden: boolean): WorldMapMark {
  const next = new Set(m.exclude);
  for (const id of ids) {
    if (!countryIds.includes(id)) throw new TypeError("Unknown country ID for background: " + id);
    if (hidden) next.add(id);
    else next.delete(id);
  }
  return {...m, exclude: next.size ? [...next].sort() : undefined};
}
/** Labels and keys follow the same background as the geographic renderer.
 * A global subdivision layer keeps country features even when isolated. */
export function displayedCountries(m: WorldMapMark) {
  if (m.divisions?.isolate && m.divisions.country !== "world") return [];
  const allow = visibleCountries(m);
  return allow ? (m.countries ?? []).filter((r) => allow.includes(r.id)) : (m.countries ?? []);
}
type Land = ReturnType<typeof merge>;
const cache = new WeakMap<Atlas, Map<string, Land>>();

function selectedLand(atlas: Atlas, m: WorldMapMark, ids: string[], visible: ReturnType<typeof countryFilter>) {
  let entries = cache.get(atlas);
  if (!entries) cache.set(atlas, (entries = new Map()));
  const key = (m.include?.length || m.divisions?.isolate ? "list:" : "all:") + [...ids].sort().join("/");
  const cached = entries.get(key);
  if (cached) return cached;
  const shapes = atlas.objects.countries.geometries.filter(
    (g): g is Polygon | MultiPolygon => visible(g.id) && (g.type === "Polygon" || g.type === "MultiPolygon"),
  );
  const land = merge(atlas, shapes);
  // Quantised tiny islands can have their outer rings reversed. D3 treats a
  // counter-clockwise exterior as a spherical complement.
  for (const [outer] of land.coordinates)
    if (geoArea({type: "Polygon", coordinates: [outer]}) > 2 * Math.PI) outer.reverse();
  land.coordinates = rejoinDateLine(land.coordinates, atlas.transform?.scale[1]);
  if (entries.size >= 6) entries.delete(entries.keys().next().value!);
  entries.set(key, land);
  return land;
}

export function scopedBackground(atlas: Atlas, m: WorldMapMark, include: string[], codes: readonly string[]) {
  for (const id of [...include, ...(m.borderScope?.ids ?? [])])
    if (!codes.includes(id)) throw TypeError("Unknown country ID for background: " + id);
  const visible = countryFilter(m, include);
  const scope = m.borderScope;
  const selected = new Set(scope?.ids);
  return {
    land: selectedLand(atlas, m, include, visible),
    // The outer boundary is already drawn by the merged land. Clip border
    // selection to edges whose two sides are both visible.
    borders: m.borders
      ? mesh(atlas, atlas.objects.countries, (a, b) => {
          if (a === b || !visible(a.id) || !visible(b.id)) return false;
          return !scope || boundaryVisible(scope.mode, selected.has(String(a.id)), selected.has(String(b.id)));
        })
      : undefined,
  };
}
