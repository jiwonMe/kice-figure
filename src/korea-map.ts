import { geoIdentity } from "d3-geo";
import { mapPath } from "./map-path.js";
import { feature, merge } from "topojson-client";
import type { Topology, GeometryCollection, Polygon, MultiPolygon } from "topojson-specification";
import type { GroupMark, Mark } from "vega";
import data from "./korea-20250101.json" with { type: "json" };
import {
  mapLegend,
  regionFill,
  regionLabel,
  validateRegions,
  type MapRegion,
  type MapClasses,
} from "./map-regions.js";

export interface KoreaMapMark {
  type: "koreaMap";
  name?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  level: "province" | "district";
  province?: string;
  landFill?: string;
  stroke?: string;
  strokeWidth?: number;
  fontSize?: number;
  regions?: MapRegion[];
  classes?: MapClasses;
}
export const koreaAttribution = data.attribution;
export const provinces = data.provinces;
const topology = data as unknown as Topology<{ districts: GeometryCollection }>;
const shapes = topology.objects.districts.geometries as (Polygon | MultiPolygon)[];
export const districts = data.objects.districts.geometries.map((g) => g.properties);
export function koreaRegions(m: KoreaMapMark) {
  return (m.level === "province" ? provinces : districts).filter(
    (r) => !m.province || r.id.startsWith(m.province),
  );
}
// Input is already projected (EPSG:5179). Keep aspect ratio, flip northing
// for the SVG y axis, and derive the provinces from the same district arcs.
function geometry() {
  const entries = feature(topology, topology.objects.districts).features.map((f, i) => ({
    ...districts[i],
    geometry: f.geometry,
  }));
  const merged = provinces.map((p) => ({
    ...p,
    geometry: merge(
      topology,
      shapes.filter((s) => String(s.id).startsWith(p.id)),
    ),
  }));
  return { province: merged, district: entries };
}
let cached: ReturnType<typeof geometry> | undefined;
function project(m: KoreaMapMark) {
  const regions = (cached ??= geometry())[m.level].filter((r) => !m.province || r.id.startsWith(m.province));
  if (!regions.length) throw new TypeError(`Unknown province: ${m.province}`);
  const transform = geoIdentity()
    .reflectY(true)
    .fitSize([m.width, m.height], { type: "GeometryCollection", geometries: regions.map((r) => r.geometry) });
  const path = mapPath(transform, 0.05);
  return regions.map((r) => {
    const [x, y] = transform([r.cx, r.cy])!;
    return { id: r.id, name: r.name, x, y, d: path(r.geometry)! };
  });
}
const views = new Map<string, ReturnType<typeof project>>();
export function koreaPaths(m: KoreaMapMark) {
  const key = [m.level, m.province, m.width, m.height].join(":");
  let paths = views.get(key);
  if (!paths) {
    paths = project(m);
    if (views.size >= 8) views.delete(views.keys().next().value!);
    views.set(key, paths);
  }
  return paths;
}
const val = <const T>(value: T) => ({ value });
export function koreaMap(m: KoreaMapMark): GroupMark {
  const rows = validateRegions(
    m.regions ?? [],
    (m.level === "province" ? provinces : districts).map((r) => r.id),
    m.classes,
  );
  const marks: Mark[] = [],
    labels: Mark[] = [];
  for (const { id, name, x, y, d } of koreaPaths(m)) {
    const row = rows.get(id);
    const fill = row && regionFill(row, m.classes);
    marks.push({
      type: "path",
      encode: {
        update: {
          path: val(d),
          description: val(`${name} (${id})`),
          fill: val(fill ?? m.landFill ?? "#ffffff"),
          stroke: val(m.stroke ?? "#222222"),
          strokeWidth: val(m.strokeWidth ?? 0.7),
          strokeJoin: val("round"),
        },
      },
    });
    if (row) labels.push(...regionLabel(row, x, y, m.fontSize ?? 18));
  }
  return {
    type: "group",
    ...(m.name && { name: m.name }),
    description: koreaAttribution,
    encode: { update: { x: val(m.x), y: val(m.y), width: val(m.width), height: val(m.height) } },
    marks: [...marks, ...labels, ...mapLegend(m.classes)],
  };
}
