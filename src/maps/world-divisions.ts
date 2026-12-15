import {boundaryMarks, worldInk} from "./boundaries/lines.js";
import {feature, mesh, merge} from "topojson-client";
import {geoPath} from "d3-geo";
import type {GeometryCollection, Topology, MultiPolygon} from "topojson-specification";
import type {Mark} from "vega";
import {mapPath} from "./map-path.js";
import {decodeLine} from "./atlas-code.js";
import {mapProjection} from "./world-projection.js";
import {divisionData} from "./division-store.js";
import {divisionKey, divisionRows, divisionKeys, worldDivisions, divisionParent} from "./division-index.js";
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

function unpack(country: string) {
  const data = divisionData(country);
  if (!data) throw Error("주·도 경계를 불러오는 중입니다.");
  const [arcs, parts, cuts = []] = data;
  const rows = divisionRows(country);
  const units: GeometryCollection = {
    type: "GeometryCollection",
    geometries: parts.map((polygons, i) => ({type: "MultiPolygon", arcs: polygons, id: rows[i][0]})),
  };
  const topology: Topology<{units: GeometryCollection}> = {
    type: "Topology",
    objects: {units},
    arcs: arcs.map((code) => decodeLine(code)),
  };
  const features = feature(topology, units).features;
  const shores = new Map(
    cuts.map(([i, lakes, arcs]) => [i, {lakes, land: feature(topology, {type: "MultiPolygon", arcs, id: rows[i][0]})}]),
  );
  const borders = mesh(topology, units, (a, b) => a !== b);
  return {topology, features, units, borders, shores};
}
const atlas = new Map<string, ReturnType<typeof unpack>>();
function source(country: string) {
  let value = atlas.get(country);
  if (!value) {
    value = unpack(country);
    atlas.set(country, value);
  }
  return value;
}
function project(m: WorldMapMark, key: string) {
  const countries = divisionKeys(key);
  const edges: string[] = [];
  let land = "";
  const projection = mapProjection(m);
  const path = mapPath(projection, m.detail, m.islandMinArea);
  const measure = geoPath(projection);
  const units: CountryPath[] = [];
  const fills = new Map<string, string>();
  for (const country of countries) {
    const {features, borders, shores, topology, units: parts} = source(country);
    // Multi-country sheets get their unified coastline and international
    // borders from world-atlas. Only a standalone atlas needs this outline.
    if (!worldDivisions(key)) land = path(merge(topology, parts.geometries as MultiPolygon[])) ?? "";
    edges.push(path(borders) ?? "");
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
  return {units, fills, land, edges: edges.join(""), path};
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
  const {boundaries = "all"} = opts;
  const rows = validateRegions(
    opts.regions ?? [],
    divisionRows(opts.country === "world" ? "world" : country).map((q) => q[0]),
    m.classes,
    m.categories,
  );
  const {units, fills, edges, path, land} = divisionView(m, key);
  const size = m.fontSize ?? 24,
    ink = m.stroke ?? "#111111",
    base = m.landFill ?? "#ffffff";
  const patterns = new MapPatterns();
  const marks: Mark[] = [];
  const fillGroups = new Map<string, string[]>();
  const styles = new Map<string, string>();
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
    if (row.pattern || (fill && fill !== base)) styles.set(id, JSON.stringify([fill ?? base, row.pattern]));
    labels.push(...regionLabel(row, x, y, size, d));
    cards.add(row, x, y, size);
  }
  for (const [fill, paths] of fillGroups) paint(paths.join(""), fill, ink, 0);
  marks.push(...patterns.marks(), ...underlays);
  let inside = edges;
  if (boundaries === "contrast") {
    const affected = new Set([...styles.keys()].map(divisionParent));
    inside = divisionKeys(country)
      .map((code) => {
        if (worldDivisions(country) && !affected.has(code)) return "";
        const {topology, units} = source(code);
        const lines = mesh(topology, units, (a, b) => a !== b && styles.get(String(a.id)) !== styles.get(String(b.id)));
        return path(lines) ?? "";
      })
      .join("");
  }
  if (boundaries !== "none") marks.push(...boundaryMarks(inside, worldInk(m, "divisions")));
  if (opts.isolate && land) marks.push(...boundaryMarks(land, worldInk(m, "coast")));
  return marks;
}
