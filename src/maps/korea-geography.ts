import { t } from "../i18n/index.js";
import {geoIdentity, geoPath, geoStream} from "d3-geo";
import {feature, merge, mesh} from "topojson-client";
import type {Topology, GeometryCollection, Polygon, MultiPolygon} from "topojson-specification";
import type {Geometry, MultiPolygon as GeoMulti} from "geojson";
import data from "./data/korea-20250101.json" with {type: "json"};
import type {KoreaMapMark} from "./korea-map.js";
import {peninsulaLand, neighboringLines} from "./korea-peninsula.js";
import {mapPath} from "./map-path.js";

export const koreaAttribution = data.attribution;
export const provinces = data.provinces;
export const districts = data.objects.districts.geometries.map((g) => g.properties);
const topology = data as unknown as Topology<{districts: GeometryCollection}>;
const shapes = topology.objects.districts.geometries as (Polygon | MultiPolygon)[];
export type RegionInfo = {id: string; name: string; province?: string; cx: number; cy: number};
type Area = RegionInfo & {geometry: Geometry};
const metro = new Set(["11", "26", "27", "28", "29", "30", "31"]);
// General (non-autonomous) wards inherit the four-digit city prefix.
// A city/county map also shows a metropolitan city as one province.
export function cityCode(d: (typeof districts)[number]) {
  const p = d.id.slice(0, 2);
  if (metro.has(p)) return p;
  return /시.+구$/.test(d.name) ? d.id.slice(0, 4) + "0" : d.id;
}
function merged(ids: string[]) {
  const wanted = new Set(ids);
  return merge(
    topology,
    shapes.filter((s) => wanted.has(String(s.id))),
  );
}
const cityIds = new Map<string, string[]>();
for (const r of districts) {
  const key = cityCode(r);
  const members = cityIds.get(key) ?? [];
  members.push(r.id);
  cityIds.set(key, members);
}
export function regionMembers(level: KoreaMapMark["level"], id: string) {
  if (level === "city") return [...(cityIds.get(id) ?? [])];
  if (level === "province") return districts.filter((d) => d.id.startsWith(id)).map((d) => d.id);
  return districts.some((d) => d.id === id) ? [id] : [];
}
function geometry() {
  const entries = feature(topology, topology.objects.districts).features.map((f, i) => ({
    ...districts[i],
    geometry: f.geometry,
  }));
  const province = provinces.map((p) => ({...p, geometry: merged(regionMembers("province", p.id))}));
  const byId = new Map(entries.map((r) => [r.id, r]));
  const city = [...cityIds].map(([id, ids]): Area => {
    if (metro.has(id)) return province.find((p) => p.id === id)!;
    const first = byId.get(ids[0])!;
    if (ids.length === 1) return first;
    const geometry = merged(ids);
    const [cx, cy] = geoPath().centroid(geometry);
    return {id, geometry, cx, cy, province: first.province, name: first.name.split("시")[0] + "시"};
  });
  return {province, district: entries, city};
}
let cached: ReturnType<typeof geometry> | undefined;
export function allRegions(level: KoreaMapMark["level"]): RegionInfo[] {
  if (level === "province") return provinces;
  if (level === "district") return districts;
  return (cached ??= geometry()).city;
}
export function koreaScope(m: KoreaMapMark) {
  if (m.province && m.provinces) throw Error(t('시도 합성 범위와 단일 시도 중 하나만 지정하세요.'));
  const scope = m.provinces ?? (m.province ? [m.province] : provinces.map((p) => p.id));
  if (!scope.length || scope.some((id) => !provinces.some((p) => p.id === id)))
    throw Error("Unknown province: " + scope.join(", "));
  return scope;
}
export function koreaRegions(m: KoreaMapMark) {
  const scope = koreaScope(m);
  return allRegions(m.level).filter(
    (r) => scope.includes(r.id.slice(0, 2)) && (!m.include || m.include.includes(r.id)),
  );
}

export type KoreaView = {east: number; north: number; km: number; rotation?: number};
export type KoreaInset = {
  area: "ulleung" | "dokdo" | "jeju";
  x: number;
  y: number;
  width: number;
  height: number;
  padding?: number;
  /** Limit a Jeju inset to the main island so remote groups do not shrink it. */
  mainIsland?: boolean;
};
export const insetTitle = {ulleung: "울릉도", dokdo: "독도", jeju: "제주도"};
export type KoreaPath = {id: string; name: string; x: number; y: number; d: string};
type ShapeFrame = {id: string; geometry: Geometry; cx: number; cy: number; name: string};
// All island paths are real rings of the same SGIS topology. Separated
// longitude clusters in Ulleung-gun distinguish Ulleungdo from Dokdo.
function cluster(r: ShapeFrame, available: Set<string>, area?: string): ShapeFrame | undefined {
  const p = r.id.slice(0, 2);
  if (p === "50") return area === "jeju" || (!area && !available.has("jeju")) ? r : undefined;
  if ((r.id !== "47940" && r.id !== "47") || r.geometry.type !== "MultiPolygon") return area ? undefined : r;
  const coordinates = r.geometry.coordinates.filter((rings) => {
    const e = rings[0][0][0];
    const key = e > 1350000 ? "dokdo" : e > 1280000 ? "ulleung" : "";
    return area ? area === key : !available.has(key);
  });
  if (!coordinates.length) return;
  const geometry: GeoMulti = {type: "MultiPolygon", coordinates};
  if (!area) return {...r, geometry};
  const [cx, cy] = geoPath().centroid(geometry);
  return {...r, geometry, cx, cy};
}
const geoCollection = (areas: ShapeFrame[]) => ({
  type: "GeometryCollection" as const,
  geometries: areas.map((r) => r.geometry),
});
function projection(m: KoreaMapMark, main: ShapeFrame[]) {
  const {width, height, view} = m;
  const f = geoIdentity().reflectY(true);
  if (!view) return f.fitSize([width, height], geoCollection(main));
  f.angle(view.rotation ?? 0).scale(width / (view.km * 1000));
  const [dx, dy] = f([view.east, view.north])!;
  return f.translate([width / 2 - dx, height / 2 - dy]).clipExtent([
    [0, 0],
    [width, height],
  ]);
}
// At exam scale some island chains are smaller than a printed dot.
// Filter only secondary rings outside the insets. Keep the largest land
// mass of each selected administrative unit even with a large threshold.
const planar = geoPath();
function islandArea(ring: number[][][]) {
  return planar.area({type: "Polygon", coordinates: ring}) / 1e6;
}
function simplifyIslands(r: ShapeFrame, threshold: number) {
  if (!threshold || r.geometry.type !== "MultiPolygon") return r;
  const sizes = r.geometry.coordinates.map(islandArea);
  const keep = Math.min(threshold, Math.max(...sizes));
  const geometry: GeoMulti = {
    type: "MultiPolygon",
    coordinates: r.geometry.coordinates.filter((_, i) => sizes[i] >= keep),
  };
  return {...r, geometry};
}
const outlineCache = new Map<string, ReturnType<typeof merged>>();
function outlineSource(ids: string[]) {
  const key = ids.join(",");
  let shape = outlineCache.get(key);
  if (!shape) {
    if (outlineCache.size >= 8) outlineCache.delete(outlineCache.keys().next().value!);
    shape = merged(ids);
    outlineCache.set(key, shape);
  }
  return shape;
}
function outlineFor(
  m: KoreaMapMark,
  main: ShapeFrame[],
  areas: Set<string>,
  transform: ReturnType<typeof geoIdentity>,
  mainland = false,
  whole?: GeoMulti,
) {
  const ids = main.flatMap((s) => regionMembers(m.level, s.id));
  const full = whole ?? outlineSource(ids);
  const largest = mainland ? Math.max(...full.coordinates.map(islandArea)) : 0;
  const coordinates = full.coordinates.filter((q) => {
    if (largest && islandArea(q) < largest) return false;
    if (islandArea(q) < (m.islandMinKm2 ?? 0)) return false;
    const [x, y] = q[0][0];
    if (y > 1900000 && x > 1280000 && areas.has(x > 1350000 ? "dokdo" : "ulleung")) return false;
    return true;
  });
  return mapPath(transform, m.detail ?? 0.05)({type: "MultiPolygon", coordinates}) ?? "";
}
function project(m: KoreaMapMark) {
  const scope = koreaScope(m);
  const all = (cached ??= geometry())[m.level] as Area[];
  const src = all.filter((r) => scope.includes(r.id.slice(0, 2)) && (!m.include || m.include.includes(r.id)));
  if (!src.length || (m.include && m.include.some((id) => !src.some((r) => r.id === id))))
    throw Error(t('지도 범위의 행정구역 코드를 확인하세요.'));
  const insets = m.insets ?? [];
  const areas = new Set(insets.map((q) => q.area));
  if (areas.size !== insets.length) throw Error(t('같은 지역의 삽도는 한 번만 넣을 수 있습니다.'));
  const parts = (key?: string) => src.map((q) => cluster(q, areas, key)).filter((q): q is ShapeFrame => !!q);
  const main = (areas.size ? parts() : src).map((r) => simplifyIslands(r, m.islandMinKm2 ?? 0));
  if (!main.length) throw Error(t('주 지도에 표시할 지역을 남겨 두세요.'));
  const pen =
    m.peninsula && !m.include && scope.length === provinces.length
      ? peninsulaLand(outlineSource(main.flatMap((r) => regionMembers(m.level, r.id))))
      : undefined;
  const visible = pen ? main.concat({id: "north", name: "한반도 북부", cx: 0, cy: 0, geometry: pen.north}) : main;
  const transform = projection(m, visible);
  const path = mapPath(transform, m.detail ?? 0.05);
  const northernPath = pen ? (path(simplifyIslands(visible.at(-1)!, m.islandMinKm2 ?? 0).geometry) ?? "") : "";
  const divider = pen ? (path(pen.line) ?? "") : "";
  const context =
    pen && m.peninsula?.neighbors && m.peninsula.neighbors !== "none"
      ? (mapPath(
          geoIdentity()
            .reflectY(true)
            .angle(transform.angle())
            .scale(transform.scale())
            .translate(transform.translate())
            .clipExtent([
              [0, 0],
              [m.width, m.height],
            ]),
          m.detail ?? 0.05,
        )(neighboringLines(m.peninsula.neighbors)) ?? "")
      : "";
  let interior = "";
  const [east, north] = transform.invert([m.width / 2, m.height / 2])!;
  const scale = transform.scale() * 1000;
  const view: KoreaView = {east, north, km: m.width / scale, ...(m.view?.rotation ? {rotation: m.view.rotation} : {})};
  const paths = new Map<string, KoreaPath>();
  const insetViews: {frame: KoreaInset; project: typeof transform}[] = [];
  const waterLayers: {transform: typeof transform; clip: string; districts: Set<string>}[] = [];
  const level = m.level;
  function draw(f: ReturnType<typeof geoIdentity>, parts: ShapeFrame[]) {
    const polygons: string[] = [],
      ids: string[] = [];
    const path = mapPath(f, m.detail ?? 0.05);
    for (const r of parts) {
      const d = path(r.geometry);
      if (!d) continue;
      polygons.push(d);
      ids.push(r.id);
      const old = paths.get(r.id);
      if (old) {
        old.d += d;
        continue;
      }
      const [x, y] = f([r.cx, r.cy])!;
      paths.set(r.id, {id: r.id, name: r.name, x, y, d});
    }
    if (pen && m.boundaries !== false && ids.length > 1) {
      const key = new Map(ids.flatMap((id) => regionMembers(level, id).map((code) => [code, id] as const)));
      const lines = mesh(topology, topology.objects.districts, (a, b) => {
        const u = key.get(String(a.id)),
          v = key.get(String(b.id));
        return a !== b && !!u && !!v && u !== v;
      });
      interior += path(lines) ?? "";
    }
    if (polygons.length) {
      // Regional cutouts use their own projection. Build their clipping masks
      // only when water is requested, reusing the displayed district paths.
      let clip: string | undefined, local: Set<string> | undefined;
      waterLayers.push({
        transform: f,
        get clip() {
          return (clip ??= polygons.join(""));
        },
        get districts() {
          return (local ??= new Set(ids.flatMap((id) => regionMembers(level, id))));
        },
      });
    }
  }
  draw(transform, main);
  const outline = m.outline ? outlineFor(m, main, areas, transform, m.outline.mainland, pen?.whole) : "";
  let coast =
    m.boundaries === false || pen
      ? m.outline && !m.outline.mainland
        ? outline
        : outlineFor(m, main, areas, transform, false, pen?.whole)
      : "";
  for (const b of insets) {
    const selected = parts(b.area);
    const q =
      b.area === "jeju" && b.mainIsland
        ? selected.map((r) => {
            const part = simplifyIslands(r, Infinity);
            const [cx, cy] = geoPath().centroid(part.geometry);
            return {...part, cx, cy};
          })
        : selected;
    if (!q.length) throw Error(t('현재 지도에 {0} 경계가 없습니다.', t(insetTitle[b.area])));
    const inset = geoIdentity().reflectY(true);
    const pad = Math.min(
      b.padding ?? (b.area === "dokdo" ? 0.34 : 0.24) * Math.min(b.width, b.height),
      Math.min(b.width, b.height) * 0.48,
    );
    inset.fitExtent(
      [
        [b.x + pad, b.y + pad],
        [b.x + b.width - pad, b.y + b.height - pad],
      ],
      geoCollection(q),
    );
    insetViews.unshift({frame: b, project: inset});
    if (m.boundaries === false || pen) {
      // Merge Jeju's two cities. The other inset geometries have already
      // been separated from the Gyeongbuk mainland in cluster().
      const geometry =
        b.area === "jeju" && q.length > 1
          ? simplifyIslands(
              {...q[0], geometry: outlineSource(q.flatMap((r) => regionMembers(m.level, r.id)))},
              b.mainIsland ? Infinity : 0,
            ).geometry
          : geoCollection(q);
      coast += mapPath(inset, m.detail ?? 0.05)(geometry) ?? "";
    }
    draw(inset, q);
  }
  let division = "";
  if (m.provinceLines && m.level !== "province") {
    const ids = new Set(src.flatMap((s) => regionMembers(m.level, s.id)));
    const lines = mesh(
      topology,
      topology.objects.districts,
      (a, b) =>
        a !== b &&
        ids.has(String(a.id)) &&
        ids.has(String(b.id)) &&
        String(a.id).slice(0, 2) !== String(b.id).slice(0, 2),
    );
    division = mapPath(transform, m.detail ?? 0.05)(lines) ?? "";
  }
  // Measure the main land only. Inset outlines have their own scale.
  const footprint = (point: (x: number, y: number) => void) => {
    const noop = () => {};
    geoStream(
      geoCollection(visible),
      transform.stream({point, lineStart: noop, lineEnd: noop, polygonStart: noop, polygonEnd: noop, sphere: noop}),
    );
  };
  // The callout follows only the visible land on the main sheet. Island
  // cutouts have their own projection and must never pull this box away.
  function provinceBounds(province: string) {
    const land = main.filter((r) => r.id.startsWith(province));
    if (!land.length) return;
    const [[x, y], [right, bottom]] = geoPath(transform).bounds(geoCollection(land));
    if (right > x && bottom > y) return {x, y, width: right - x, height: bottom - y};
  }
  return {
    provinceBounds,
    paths: [...paths.values()],
    view,
    waterLayers,
    insetViews,
    scale,
    division,
    outline,
    coast,
    north:northernPath,
    divider,
    interior,
    context,
    transform,
    footprint,
  };
}
const views = new Map<string, ReturnType<typeof project>>();
export function koreaLayout(m: KoreaMapMark) {
  const key = JSON.stringify([
    m.level,
    m.province,
    m.provinces,
    m.include,
    m.width,
    m.height,
    m.view,
    m.insets,
    m.boundaries !== false,
    !!m.peninsula,
    m.peninsula?.neighbors,
    !!m.provinceLines,
    !!m.outline,
    m.outline?.mainland,
    m.islandMinKm2,
    m.detail,
  ]);
  let v = views.get(key);
  if (!v) {
    v = project(m);
    if (views.size >= 10) views.delete(views.keys().next().value!);
    views.set(key, v);
  }
  return v;
}
// A moving camera already has an explicit centre and scale. Reprojecting
// every district just to invert one cursor position is unnecessary.
export function koreaCamera(m: KoreaMapMark) {
  if (!m.view) return koreaLayout(m);
  const transform = projection(m, []);
  return {view: m.view, transform, scale: transform.scale() * 1000};
}
export function koreaPaths(m: KoreaMapMark) {
  return koreaLayout(m).paths;
}
