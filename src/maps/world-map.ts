import { geoArea, geoBounds, geoConicConformalRaw, geoPath, geoProjection, type GeoRawProjection } from "d3-geo";
import { bindText } from "../print/text-source.js";
import { mapPath } from "./map-path.js";
import { mapLegend, regionFill, regionLabel, validateRegions, type MapClasses, type MapRegion } from "./map-regions.js";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import atlas from "world-atlas/countries-10m.json" with { type: "json" };
import type { GroupMark, Mark } from "vega";

export interface MapPin {
  lon: number;
  lat: number;
  label: string;
  dx?: number;
  dy?: number;
  leader?: boolean;
  radius?: number;
  fill?: string;
  strokeWidth?: number;
  /** An oriented, dashed ellipse instead of a point, in print units. */
  area?: { rx: number; ry: number; angle?: number };
}
export interface WorldMapMark {
  type: "worldMap";
  name?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  projection?: "miller" | "equirectangular" | "conic";
  parallel?: number;
  routes?: { from: number; to: number; strokeWidth?: number; stroke?: string }[];
  centralMeridian: number;
  /** Local y of the equator; scale is pixels per degree of longitude. */
  equator: number;
  scale: number;
  stretchY?: number;
  waterFill?: string;
  landFill?: string;
  stroke?: string;
  strokeWidth?: number;
  borders?: boolean;
  equatorLabel?: boolean;
  fontSize?: number;
  countries?: MapRegion[];
  classes?: MapClasses;
  pins?: MapPin[];
}

// The editor uses this same inverse to turn a drag back into lon/lat.
export function mapProjection(m: WorldMapMark) {
  const k = m.stretchY ?? 1;
  const miller = (m.projection ?? "miller") === "miller";
  const raw: GeoRawProjection = (lon, lat) => [lon, k * (miller ? Math.asinh(Math.tan(0.8 * lat)) / 0.8 : lat)];
  raw.invert = (x, y) => [x, miller ? Math.atan(Math.sinh((0.8 * y) / k)) / 0.8 : y / k];
  if (m.projection === "conic") {
    const parallel = ((m.parallel ?? 45) * Math.PI) / 180;
    const conic = geoConicConformalRaw(parallel, parallel);
    const stretched: GeoRawProjection = (lon, lat) => {
      const [x, y] = conic(lon, lat);
      return [x, y * k];
    };
    stretched.invert = (x, y) => conic.invert!(x, y / k);
    return configure(stretched);
  }
  return configure(raw);
  function configure(proj: GeoRawProjection) {
    return geoProjection(proj)
      .rotate([-m.centralMeridian, 0])
      .scale((m.scale * 180) / Math.PI)
      .translate([m.width / 2, m.equator])
      .clipExtent([
        [0, 0],
        [m.width, m.height],
      ]);
  }
}

type WorldTopology = Topology<{ countries: GeometryCollection; land: GeometryCollection }>;
const topology = atlas as unknown as WorldTopology;
const { countries } = topology.objects;
export const countryIds = [...new Set(countries.geometries.flatMap((g) => (typeof g.id === "string" ? [g.id] : [])))];
function shapes(source: WorldTopology) {
  const { countries, land } = source.objects;
  const continents = feature(source, land);
  const regions = feature(source, countries).features;
  // Quantization in world-atlas 10m reverses a few tiny Maldivian rings.
  // D3 would fill their spherical complements, including the entire ocean.
  // Normalize decoded coordinates, not shared arcs or the imported JSON.
  for (const { geometry } of [...continents.features, ...regions]) {
    if (geometry.type !== "MultiPolygon") continue;
    for (const polygon of geometry.coordinates) {
      const ring = polygon[0];
      if (geoArea({ type: "Polygon", coordinates: [ring] }) > 2 * Math.PI) ring.reverse();
    }
  }
  return { land: continents, borders: mesh(source, countries, (a, b) => a !== b), countries: regions };
}
// Keep the interactive atlas separate so previews never evict or replace print data.
const atlases = new WeakMap<WorldTopology, ReturnType<typeof shapes>>();
function geography(source: WorldTopology) {
  let geo = atlases.get(source);
  if (!geo) {
    geo = shapes(source);
    atlases.set(source, geo);
  }
  return geo;
}
// Frame the significant land masses of each country without allowing a
// distant dependency to shrink its mainland to a dot. geoBounds handles
// countries which straddle the antimeridian.
export function countryExtent(ids: string[]) {
  const polygons: number[][][][] = [];
  for (const f of geography(topology).countries) {
    if (typeof f.id !== "string" || !ids.includes(f.id)) continue;
    const shape = f.geometry;
    const parts =
      shape.type === "MultiPolygon" ? shape.coordinates : shape.type === "Polygon" ? [shape.coordinates] : [];
    const ranked = parts
      .map((rings) => ({ rings, area: geoArea({ type: "Polygon", coordinates: rings }) }))
      .sort((a, b) => b.area - a.area);
    for (const part of ranked) if (part.area >= ranked[0].area * 0.028) polygons.push(part.rings);
  }
  if (!polygons.length) return;
  return geoBounds({ type: "MultiPolygon", coordinates: polygons });
}
const paths = new Map<string, { land: string; borders: string }>();
function viewKey(m: WorldMapMark) {
  return JSON.stringify([
    m.width,
    m.height,
    m.scale,
    m.centralMeridian,
    m.equator,
    m.stretchY,
    m.projection,
    m.parallel,
  ]);
}
export type CountryPath = { id: string; x: number; y: number; d: string };
const countryPaths = new Map<string, CountryPath[]>();
// Hit regions and printed labels use the same clipped geography and centroid.
// Only build the full set in the map editor, never for a style-only edit.
export function worldPaths(m: WorldMapMark, ids?: string[]): CountryPath[] {
  const key = viewKey(m);
  const previous = countryPaths.get(key);
  if (previous) return ids ? previous.filter((r) => ids.includes(r.id)) : previous;
  const path = mapPath(mapProjection(m));
  const byId = new Map<string, CountryPath>();
  const largest = new Map<string, number>();
  for (const f of geography(topology).countries) {
    const id = f.id;
    if (typeof id !== "string" || (ids && !ids.includes(id))) continue;
    const d = path(f);
    if (!d) continue;
    const area = path.area(f);
    const prev = byId.get(id);
    if (prev && largest.get(id)! >= area) {
      prev.d += d;
      continue;
    }
    const [x, y] = path.centroid(f);
    if (!Number.isFinite(x + y)) continue;
    largest.set(id, area);
    byId.set(id, { id, x, y, d: (prev?.d ?? "") + d });
  }
  const all = [...byId.values()];
  if (!ids) {
    if (countryPaths.size >= 3) countryPaths.delete(countryPaths.keys().next().value!);
    countryPaths.set(key, all);
  }
  return all;
}
const val = <const T>(value: T) => ({ value });
export function worldMap(m: WorldMapMark, previewAtlas?: WorldTopology): GroupMark {
  const projection = mapProjection(m);
  const path = previewAtlas ? geoPath(projection).digits(2) : mapPath(projection);
  const geo = geography(previewAtlas ?? topology);
  const { width, height, equator } = m;
  const key = viewKey(m) + (m.borders ? "b" : "");
  let cached = previewAtlas ? undefined : paths.get(key);
  if (!cached) {
    cached = { land: path(geo.land) ?? "", borders: m.borders ? (path(geo.borders) ?? "") : "" };
    if (!previewAtlas) {
      if (paths.size >= 6) paths.delete(paths.keys().next().value!);
      paths.set(key, cached);
    }
  }
  const ink = m.stroke ?? "#111111",
    weight = m.strokeWidth ?? 0.65,
    size = m.fontSize ?? 24;
  const marks: Mark[] = [
    {
      type: "rect",
      encode: { update: { width: val(width), height: val(height), fill: val(m.waterFill ?? "#e6e6e6") } },
    },
  ];
  function outline(d: string, fill: string, dashed = false) {
    if (!d) return;
    marks.push({
      type: "path",
      encode: {
        update: {
          path: val(d),
          fill: val(fill),
          stroke: val(ink),
          strokeWidth: val(weight),
          strokeJoin: val("round"),
          ...(dashed && { strokeDash: { value: [2, 1.5] } }),
        },
      },
    });
  }
  outline(cached.land, m.landFill ?? "#ffffff");
  const labels: Mark[] = [];
  for (const [id, row] of validateRegions(m.countries ?? [], countryIds, m.classes)) {
    let matches = geo.countries.filter((f) => f.id === id);
    if (!matches.length && previewAtlas) matches = geography(topology).countries.filter((f) => f.id === id);
    const fill = regionFill(row, m.classes);
    if (fill) for (const shape of matches) outline(path(shape) ?? "", fill);
    if (row.label || row.radius) {
      const largest = matches.sort((a, b) => path.area(b) - path.area(a))[0];
      const [x, y] = path.centroid(largest);
      labels.push(...regionLabel(row, x, y, size));
    }
  }
  outline(cached.borders, "transparent", true);
  marks.push(...labels);
  function line(x: number, y: number, x2: number, y2: number) {
    marks.push({
      type: "rule",
      encode: {
        update: { x: val(x), y: val(y), x2: val(x2), y2: val(y2), stroke: val(ink), strokeWidth: val(0.85) },
      },
    });
  }
  function label(x: number, y: number, text: string, fontSize: number) {
    marks.push({
      type: "text",
      encode: {
        update: {
          x: val(x),
          y: val(y),
          text: val(text),
          fontSize: val(fontSize),
          align: val("center"),
          baseline: val("middle"),
          font: val("kice:math"),
          fill: val(ink),
        },
      },
    });
  }
  if (m.equatorLabel && m.projection !== "conic" && equator >= 0 && equator <= height) {
    line(0, equator, 7, equator);
    label(17, equator, "0°", size * 0.75);
  }
  for (const route of m.routes ?? []) {
    const a = m.pins?.[route.from],
      b = m.pins?.[route.to];
    if (!a || !b || route.from === route.to) throw new TypeError("worldMap.routes needs two distinct pin indices");
    const d = geoPath(projection.precision(0.1)).digits(2)({
      type: "LineString",
      coordinates: [
        [a.lon, a.lat],
        [b.lon, b.lat],
      ],
    });
    if (d)
      marks.push({
        type: "path",
        encode: {
          update: {
            path: val(d),
            fill: val("transparent"),
            stroke: val(route.stroke ?? ink),
            strokeWidth: val(route.strokeWidth ?? 1.5),
          },
        },
      });
  }
  for (const pin of m.pins ?? []) {
    const [x, y] = projection([pin.lon, pin.lat])!;
    if (x < 0 || y < 0 || x > width || y > height) continue;
    const { dx = 0, dy = -18, radius = 5, area } = pin;
    const length = Math.hypot(dx, dy);
    if (pin.leader && length > size * 0.5) {
      const angle = ((area?.angle ?? 0) * Math.PI) / 180;
      const edge = area
        ? length /
          Math.hypot(
            (dx * Math.cos(angle) + dy * Math.sin(angle)) / area.rx,
            (dy * Math.cos(angle) - dx * Math.sin(angle)) / area.ry,
          )
        : radius;
      const end = 1 - (size * 0.48) / length;
      if (edge / length < end) line(x + (dx * edge) / length, y + (dy * edge) / length, x + dx * end, y + dy * end);
    }
    if (area) {
      const { rx, ry, angle = 0 } = area;
      const arc = `a${rx},${ry} 0 1,0 `;
      marks.push({
        type: "path",
        encode: {
          update: {
            x: val(x),
            y: val(y),
            angle: val(angle),
            path: val(`M${-rx},0${arc}${2 * rx},0${arc}${-2 * rx},0Z`),
            fill: val(pin.fill ?? "transparent"),
            stroke: val(ink),
            strokeWidth: val(pin.strokeWidth ?? 1.8),
            strokeDash: { value: [5, 3] },
          },
        },
      });
    } else {
      marks.push({
        type: "symbol",
        encode: {
          update: {
            x: val(x),
            y: val(y),
            shape: val("circle"),
            size: val(4 * radius ** 2),
            fill: val(pin.fill ?? ink),
            stroke: val(ink),
            strokeWidth: val(pin.strokeWidth ?? 0),
          },
        },
      });
    }
    if (pin.label) {
      const start = marks.length;
      label(x + dx, y + dy, pin.label, size);
      bindText(marks, start, pin, "label", "block");
    }
  }
  marks.push(...mapLegend(m.classes));
  marks.push({
    type: "rect",
    encode: {
      update: {
        width: val(width),
        height: val(height),
        stroke: val(ink),
        strokeWidth: val(1),
        fill: val("transparent"),
      },
    },
    interactive: false,
  });
  return {
    type: "group",
    ...(m.name && { name: m.name }),
    clip: true,
    encode: { update: { x: val(m.x), y: val(m.y), width: val(width), height: val(height) } },
    marks,
  };
}
