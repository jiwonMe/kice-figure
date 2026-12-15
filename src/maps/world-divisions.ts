import {boundaryMarks, worldInk} from "./boundaries/lines.js";
import {merge} from "topojson-client";
import {divisionSource} from "./division-geometry.js";
import {DivisionBorders, divisionPaint} from "./boundaries/divisions.js";
import {geoPath} from "d3-geo";
import type {MultiPolygon} from "topojson-specification";
import type {Mark} from "vega";
import {mapPath} from "./map-path.js";
import {mapProjection} from "./world-projection.js";
import {divisionData} from "./division-store.js";
import {divisionKey, divisionRows, divisionKeys, worldDivisions} from "./division-index.js";
import {regionLabel, regionFill, validateRegions} from "./map-regions.js";
import {MapPatterns} from "./map-patterns.js";
import type {MapCards} from "./map-cards.js";
import type {WorldMapMark} from "./world-types.js";
import type {CountryPath} from "./world-map.js";

export const belgiumSource = "https://data.public.lu/en/datasets/german-speaking-community-of-belgium-2026/";
export const belgiumCredit =
  "Source: SIG-GR / GIS-GR 2026, NGI-Belgium, Statbel. German-speaking community of Belgium. " +
  belgiumSource +
  " · CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ · simplified and combined with Natural Earth.";
export function divisionAttribution(m: WorldMapMark) {
  const note = "Natural Earth 1:10m Admin 1, v5.1.2 · simplified geographic divisions";
  return m.divisions?.scheme === "language" ? note + " · " + belgiumCredit : note;
}

function project(m: WorldMapMark, key: string) {
  const countries = divisionKeys(key);
  const edges = new Map<string, string>();
  let land = "";
  const projection = mapProjection(m);
  const path = mapPath(projection, m.detail, m.islandMinArea);
  const measure = geoPath(projection);
  const units: CountryPath[] = [];
  const fills = new Map<string, string>();
  for (const country of countries) {
    const {features, borders, shores, topology, units: parts} = divisionSource(country);
    // Multi-country sheets get their unified coastline and international
    // borders from world-atlas. Only a standalone atlas needs this outline.
    if (!worldDivisions(key)) land = path(merge(topology, parts.geometries as MultiPolygon[])) ?? "";
    edges.set(country, path(borders) ?? "");
    for (const [i, raw] of features.entries()) {
      const shore = m.lakes && shores.get(i);
      // Keep the entire fill below the water layer to avoid a thin seam.
      // Target the real peninsulas only if their separating lakes are visible.
      const f = shore && (!m.lakes?.names || shore.lakes.every((n) => m.lakes!.names!.includes(n))) ? shore.land : raw;
      if (f !== raw) fills.set(String(raw.id), path(raw) ?? "");
      const d = path(f);
      if (!d) continue;
      const [x, y] = measure.centroid(f);
      if (Number.isFinite(x + y)) units.push({id: String(f.id), x, y, d});
    }
  }
  return {units, fills, land, borders: new DivisionBorders(edges, path)};
}
const cache = new Map<string, ReturnType<typeof project>>();
export function divisionView(m: WorldMapMark, key: string) {
  const country = divisionKey(m.divisions!);
  const full = key + "#" + country + JSON.stringify(m.lakes ? (m.lakes.names ?? true) : false);
  let value = cache.get(full);
  if (!value) {
    value = project(m, country);
    if (cache.size >= 4) cache.delete(cache.keys().next().value!);
    cache.set(full, value);
  }
  return value;
}
export function divisionPaths(m: WorldMapMark, key: string, ids?: string[]) {
  if (!divisionKeys(divisionKey(m.divisions!)).every(divisionData)) return [];
  const {units} = divisionView(m, key);
  return ids ? units.filter((r) => ids.includes(r.id)) : units;
}
const val = <T>(value: T) => ({value});
export function divisionLayer(m: WorldMapMark, key: string, cards: MapCards, labels: Mark[], underlays: Mark[] = []) {
  const opts = m.divisions!;
  const country = divisionKey(opts);
  const rows = validateRegions(
    opts.regions ?? [],
    divisionRows(opts.country === "world" ? "world" : country).map((q) => q[0]),
    m.classes,
    m.categories,
  );
  const {units, fills, borders, land} = divisionView(m, key);
  const size = m.fontSize ?? 24,
    ink = m.stroke ?? "#111111",
    base = m.landFill ?? "#ffffff";
  const patterns = new MapPatterns();
  const marks: Mark[] = [];
  const fillGroups = new Map<string, string[]>();
  const styles = opts.boundaries === "contrast" ? divisionPaint(m, rows.values()) : undefined;
  function paint(d: string, fill: string, line: string, width: number, dash?: number[]) {
    if (d)
      marks.push({
        type: "path",
        encode: {
          update: {
            path: val(d),
            fill: val(fill),
            stroke: val(line),
            strokeWidth: val(width),
            strokeJoin: val("round" as const),
            ...(dash?.length && {strokeDash: val(dash)}),
          },
        },
      });
  }
  if (opts.isolate && land) paint(land, base, ink, 0);
  for (const {id, x, y, d} of units) {
    const row = rows.get(id);
    if (!row) continue;
    const fill = regionFill(row, m.classes);
    if (fill) {
      const paths = fillGroups.get(fill) ?? [];
      paths.push(fills.get(id) ?? d);
      fillGroups.set(fill, paths);
    }
    patterns.add(fills.get(id) ?? d, row.pattern);
    labels.push(...regionLabel(row, x, y, size, d));
    cards.add(row, x, y, size);
  }
  for (const [fill, paths] of fillGroups) paint(paths.join(""), fill, ink, 0);
  marks.push(...patterns.marks(), ...underlays);
  marks.push(...borders.draw(m, styles));
  if (opts.isolate && land) marks.push(...boundaryMarks(land, worldInk(m, "coast")));
  return marks;
}
