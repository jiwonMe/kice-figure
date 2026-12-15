import {divisionsLoaded} from "./division-geometry.js";
export {divisionPairs} from "./boundaries/divisions.js";
import {boundaryMarks, boundaryFrame, worldInk} from "./boundaries/lines.js";
import {adjacentPairs, baseMesh, externalEdge, inScope, overrideIndex, projectBorders} from "./boundaries/network.js";
import {worldBarMarks} from "./world-distance.js";
import {overviewMap} from "./world-enlargement.js";
import {enlargementMarks} from "./enlargement-marks.js";
import {rejoinDateLine} from "./date-line.js";
import {divisionCountries, divisionBounds} from "./division-index.js";
import {divisionPaths, divisionView, divisionLayer, divisionAttribution} from "./world-divisions.js";
import {geoArea, geoBounds, geoPath, geoCentroid} from "d3-geo";
import {countryIds, visibleCountries, scopedBackground} from "./world-scope.js";
import {scopedBorders} from "./world-borders.js";
import {drawnBoundaries, hasDrawnBoundary} from "./boundaries/drawn.js";
import {zoneMarks} from "./zones/paint.js";
import {routeMarks} from "./map-routes.js";
import {pinLegendMarks} from "./pin-legend.js";
import {scaledPin, validatePinScale} from "./pin-scale.js";
import {pinMarks} from "./map-symbols.js";
import {mapPath} from "./map-path.js";
import {MapCards} from "./map-cards.js";
import {categoryMarks} from "./categories/key.js";
import {MapPatterns} from "./map-patterns.js";
import {mapLegend, regionFill, regionLabel, validateRegions} from "./map-regions.js";
import {feature, mesh} from "topojson-client";
import {adjacentAreas, joinedAtlas, type WorldTopology} from "./world-joins.js";
import atlas from "world-atlas/countries-10m.json" with {type: "json"};
import type {GroupMark, Mark} from "vega";

import type {WorldMapMark} from "./world-types.js";
import {mapProjection, onGlobe, ovalProjection, radial} from "./world-projection.js";
import {coordinateGrid} from "./coordinate-grid.js";
import {coordinateSheet} from "./coordinate-sheet.js";
import {graticuleMarks} from "./graticules.js";
import {worldGrid} from "./world-grid.js";
import {waterMarks} from "./world-water.js";
export * from "./world-types.js";
export {mapProjection} from "./world-projection.js";

const topology = atlas as unknown as WorldTopology;
export const borderingAreas = (id: string) => adjacentAreas(topology, id);
export {countryIds};
function shapes(source: WorldTopology) {
  const {countries, land} = source.objects;
  const continents = feature(source, land);
  const regions = feature(source, countries).features;
  // Quantization in world-atlas 10m reverses a few tiny Maldivian rings.
  // D3 would fill their spherical complements, including the entire ocean.
  // Normalize decoded coordinates, not shared arcs or the imported JSON.
  for (const {geometry} of [...continents.features, ...regions]) {
    if (geometry.type !== "MultiPolygon") continue;
    for (const polygon of geometry.coordinates) {
      const ring = polygon[0];
      if (geoArea({type: "Polygon", coordinates: [ring]}) > 2 * Math.PI) ring.reverse();
    }
    geometry.coordinates = rejoinDateLine(geometry.coordinates, source.transform?.scale[1]);
  }
  return {land: continents, borders: mesh(source, countries, (a, b) => a !== b), countries: regions};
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
export function countryExtent(ids: string[], joins?: WorldMapMark["joins"]) {
  const polygons: number[][][][] = [];
  for (const f of geography(joinedAtlas(topology, joins)).countries) {
    if (typeof f.id !== "string" || !ids.includes(f.id)) continue;
    const shape = f.geometry;
    const parts =
      shape.type === "MultiPolygon" ? shape.coordinates : shape.type === "Polygon" ? [shape.coordinates] : [];
    const ranked = parts
      .map((rings) => ({rings, area: geoArea({type: "Polygon", coordinates: rings})}))
      .sort((a, b) => b.area - a.area);
    // Match the atlas' mainland framing when distant dependencies share
    // a numeric country code, e.g. France and French Guiana.
    const bounds = divisionCountries.includes(f.id) ? divisionBounds(f.id) : undefined;
    for (const part of ranked) {
      if (part.area < ranked[0].area * 0.028) continue;
      if (bounds) {
        const [[w, s], [e, n]] = bounds;
        const [x, y] = geoCentroid({type: "Polygon", coordinates: part.rings});
        if (y < s || y > n || (w > e ? x < w && x > e : x < w || x > e)) continue;
      }
      polygons.push(part.rings);
    }
  }
  if (!polygons.length) return;
  return geoBounds({type: "MultiPolygon", coordinates: polygons});
}
const paths = new Map<string, {land: string; borders: string; coast?: string}>();
export function countryPairs(m: WorldMapMark) {
  return adjacentPairs(joinedAtlas(topology, m.joins), visibleCountries(m));
}
export function borderPaths(m: WorldMapMark) {
  if (coordinateGrid(m) || (m.divisions?.isolate && m.divisions.country !== "world")) return [];
  return projectBorders(m, joinedAtlas(topology, m.joins), viewKey(m), visibleCountries(m));
}
export function divisionBorderPaths(m: WorldMapMark) {
  if (coordinateGrid(m) || !divisionsLoaded(m)) return [];
  return divisionView(m, viewKey(m)).borders.projected();
}
function viewKey(m: WorldMapMark) {
  return JSON.stringify([
    m.width,
    m.height,
    m.scale,
    m.centralMeridian,
    m.equator,
    m.stretchY,
    m.projection,
    m.millerFactor,
    m.seam,
    m.centerLatitude,
    m.offsetX,
    m.clipAngle,
    m.parallel,
    m.detail,
    m.islandMinArea,
    m.include,
    m.exclude,
    m.joins,
  ]);
}
export type CountryPath = {id: string; x: number; y: number; d: string};
const countryPaths = new Map<string, CountryPath[]>();
// Hit regions and printed labels use the same clipped geography and centroid.
// Only build the full set in the map editor, never for a style-only edit.
export function worldPaths(m: WorldMapMark, ids?: string[]): CountryPath[] {
  if (coordinateGrid(m)) return [];
  const key = viewKey(m);
  if (m.divisions) return divisionPaths(m, key, ids);
  const allow = visibleCountries(m);
  const previous = countryPaths.get(key);
  if (previous) return ids ? previous.filter((r) => ids.includes(r.id)) : previous;
  const path = mapPath(mapProjection(m), m.detail, m.islandMinArea);
  const byId = new Map<string, CountryPath>();
  const largest = new Map<string, number>();
  for (const f of geography(joinedAtlas(topology, m.joins)).countries) {
    const id = f.id;
    if (typeof id !== "string" || (allow && !allow.includes(id)) || (ids && !ids.includes(id))) continue;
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
    byId.set(id, {id, x, y, d: (prev?.d ?? "") + d});
  }
  const all = [...byId.values()];
  if (!ids) {
    if (countryPaths.size >= 3) countryPaths.delete(countryPaths.keys().next().value!);
    countryPaths.set(key, all);
  }
  return all;
}
const val = <const T>(value: T) => ({value});
function worldBackground(m: WorldMapMark, previewAtlas?: WorldTopology) {
  const source = joinedAtlas(previewAtlas ?? topology, m.joins);
  const projection = mapProjection(m);
  const path = previewAtlas ? geoPath(projection).digits(2) : mapPath(projection, m.detail, m.islandMinArea);
  const geo = geography(source);
  const overrides = overrideIndex(m, countryIds);
  const separate = !!(overrides.size || m.borderOverridesOnly);
  const key =
    viewKey(m) +
    JSON.stringify(visibleCountries(m) ?? null) +
    (m.borders ? "b" + JSON.stringify(m.borderScope ?? null) : "") +
    (separate ? JSON.stringify([!!m.borderOverridesOnly, [...overrides.keys()].sort()]) : "") +
    (m.coastStyle ? "#shore" : "");
  let cached = previewAtlas ? undefined : paths.get(key);
  const allow = visibleCountries(m);
  if (!cached) {
    const scope = allow
      ? scopedBackground(source, separate ? {...m, borders: false} : m, allow, countryIds)
      : undefined;
    const borders = separate
      ? baseMesh(source, m, allow, overrides, countryIds)
      : scope
        ? scope.borders
        : m.borders && m.borderScope
          ? scopedBorders(source, m.borderScope, countryIds)
          : geo.borders;
    const shoreline = m.coastStyle && !previewAtlas ? mapPath(projection, m.detail, m.islandMinArea, true) : path;
    cached = {
      land: path(scope?.land ?? geo.land) ?? "",
      coast: m.coastStyle ? (shoreline(externalEdge(source, m, allow)) ?? "") : undefined,
      borders: m.borders && borders ? (path(borders) ?? "") : "",
    };
    if (!previewAtlas) {
      if (paths.size >= 12) paths.delete(paths.keys().next().value!);
      paths.set(key, cached);
    }
  }
  return {source, projection, path, geo, overrides, separate, key, cached, allow};
}

/** The drawing preview and exported map must clip to the same coast. */
export function worldLandPath(m: WorldMapMark) {
  if (coordinateGrid(m)) return;
  if (m.divisions?.isolate && m.divisions.country !== "world") return divisionView(m, viewKey(m)).land;
  return worldBackground(m).cached.land;
}
export function worldMap(m: WorldMapMark, previewAtlas?: WorldTopology, nested = false): GroupMark {
  validatePinScale(m);
  const plane = coordinateGrid(m);
  if (plane) return coordinateSheet(m, plane);
  if (m.enlargements?.length) {
    const base = worldMap(overviewMap(m), previewAtlas, true);
    base.marks!.push(...enlargementMarks(m, (view) => worldMap(view, previewAtlas)));
    return base;
  }
  // The coarse atlas omits small areas and differs in how it assigns IDs.
  if (m.joins?.length) previewAtlas = undefined;
  const {width, height, equator} = m;
  const {source, projection, path, geo, overrides, separate, key, cached, allow} = worldBackground(m, previewAtlas);
  const ink = m.stroke ?? "#111111",
    weight = m.strokeWidth ?? 0.65,
    size = m.fontSize ?? 24;
  const marks: Mark[] = [
    {
      type: "rect",
      encode: {update: {width: val(width), height: val(height), fill: val(m.waterFill ?? "#e6e6e6")}},
    },
  ];
  const sphere = radial(m) || ovalProjection(m) ? path({type: "Sphere"}) : undefined;
  if (sphere === null) marks.length = 0;
  if (sphere) marks[0] = {type: "path", encode: {update: {path: val(sphere), fill: val(m.waterFill ?? "#e6e6e6")}}};
  const visiblePins = (m.pins ?? []).flatMap((pin) => {
    if (!onGlobe(m, pin.lon, pin.lat)) return [];
    const [x, y] = projection([pin.lon, pin.lat])!;
    return x < 0 || y < 0 || x > width || y > height ? [] : [{pin: scaledPin(m, pin), x, y}];
  });
  const underlays = visiblePins.flatMap(({pin, x, y}) =>
    pin.area?.underlay ? pinMarks(pin, x, y, size, ink, "area") : [],
  );
  const isolate = !!m.divisions?.isolate && m.divisions.country !== "world";
  if (m.zones?.length || hasDrawnBoundary(m)) {
    const land = isolate ? divisionView(m, viewKey(m)).land : cached.land;
    underlays.unshift(...zoneMarks(m, land, projection), ...drawnBoundaries(m, land, projection));
  }
  function outline(d: string, fill: string, fillOnly = false) {
    if (!d) return;
    marks.push({
      type: "path",
      encode: {
        update: {
          path: val(d),
          fill: val(fill),
          stroke: val(ink),
          strokeWidth: val(fillOnly ? 0 : weight),
          strokeJoin: val("round"),
        },
      },
    });
  }
  const fillOnly = !!(m.borderScope || m.fillOnly || separate || m.coastStyle);
  const lateCoast = !!(m.coastStyle || m.divisions?.regions?.length || underlays.length);
  if (!isolate) outline(cached.land, m.landFill ?? "#ffffff", lateCoast);
  const labels: Mark[] = [];
  const patterns = new MapPatterns();
  const cards = new MapCards(m);
  for (const [id, row] of validateRegions(m.countries ?? [], countryIds, m.classes, m.categories)) {
    if (isolate || (allow && !allow.includes(id))) continue;
    let matches = geo.countries.filter((f) => f.id === id);
    if (!matches.length && previewAtlas) matches = geography(topology).countries.filter((f) => f.id === id);
    const fill = regionFill(row, m.classes);
    if (fill || row.pattern)
      for (const shape of matches) {
        const d = path(shape) ?? "";
        outline(d, fill ?? m.landFill ?? "#ffffff", fillOnly);
        patterns.add(d, row.pattern);
      }
    if (row.label || row.radius || row.card || row.leaderOnly) {
      const largest = matches.sort((a, b) => path.area(b) - path.area(a))[0];
      const [x, y] = path.centroid(largest);
      if (Number.isFinite(x + y)) {
        const shape =
          row.leader && (row.leaderStyle === "fork" || row.leaderTips?.[0])
            ? matches.map((f) => path(f) ?? "").join("")
            : "";
        labels.push(...regionLabel(row, x, y, size, shape));
      }
      cards.add(row, x, y, size);
    }
  }
  marks.push(...patterns.marks());
  if (m.divisions) marks.push(...divisionLayer(m, viewKey(m), cards, labels, underlays));
  else marks.push(...underlays);
  const water = (map: WorldMapMark) => {
    const layer = waterMarks(map, key, !!previewAtlas);
    if (!allow) return marks.push(...layer);
    const d = isolate ? divisionView(m, viewKey(m)).land : cached!.land;
    if (d && layer.length) marks.push({type: "group", clip: {path: {signal: JSON.stringify(d)}}, marks: layer});
  };
  const lakesOnTop = !!(m.hideLakeBorders && m.lakes);
  if (m.rivers || (m.lakes && !lakesOnTop)) water(lakesOnTop ? {...m, lakes: undefined} : m);
  if (
    !isolate &&
    (lateCoast ||
      (fillOnly && m.countries?.some((r) => r.pattern || r.category || r.fill !== undefined || r.value !== undefined)))
  )
    marks.push(...boundaryMarks(cached.coast ?? cached.land, worldInk(m, "coast")));
  if (!isolate && m.borders) {
    marks.push(...boundaryMarks(cached.borders, worldInk(m, "borders")));
    if (overrides.size) {
      for (const edge of projectBorders(m, source, viewKey(m), allow)) {
        const custom = overrides.get(edge.id);
        if (!custom || custom.hidden || !inScope(m, edge.ids)) continue;
        marks.push(...boundaryMarks(edge.d, worldInk(m, "borders", custom)));
      }
    }
  }
  if (lakesOnTop) water({...m, rivers: undefined});
  if (m.grid) marks.push(...worldGrid(m, key));
  const references = graticuleMarks(m);
  marks.push(...references.lines);
  marks.push(...labels);
  function line(x: number, y: number, x2: number, y2: number) {
    marks.push({
      type: "rule",
      encode: {
        update: {x: val(x), y: val(y), x2: val(x2), y2: val(y2), stroke: val(ink), strokeWidth: val(0.85)},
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
  if (
    m.equatorLabel &&
    !m.graticules?.some((g) => g.axis === "lat" && g.degrees === 0 && g.label !== "") &&
    !radial(m) &&
    m.projection !== "conic" &&
    equator >= 0 &&
    equator <= height
  ) {
    const side = m.equatorSide === "right" ? -1 : 1;
    const x = side > 0 ? 0 : m.width;
    line(x, equator, x + side * 7, equator);
    label(x + side * 17, equator, "0°", size * 0.75);
  }
  for (const route of m.routes ?? []) marks.push(...routeMarks(m, projection, route));
  for (const {pin, x, y} of visiblePins) {
    marks.push(...pinMarks(pin, x, y, size, ink, pin.area?.underlay ? "caption" : "all"));
    cards.add(pin, x, y, size);
  }
  marks.push(...mapLegend(m.classes), ...pinLegendMarks(m), ...worldBarMarks(m));
  if (m.frameStyle) marks.push(...boundaryFrame(m, sphere));
  else if (sphere && m.frame !== false) outline(sphere, "transparent");
  else if (sphere === undefined && m.frame !== false)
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
  const floating = [...references.labels, ...categoryMarks(m)];
  return {
    type: "group",
    ...(m.name && {name: m.name}),
    ...(m.divisions && {description: divisionAttribution(m)}),
    // Vega clips to the enclosing scope. An editor group has an origin
    // but no dimensions, so place the clip inside this sized map instead.
    clip: !cards.active && !nested && !floating.length,
    encode: {update: {x: val(m.x), y: val(m.y), width: val(width), height: val(height)}},
    marks: floating.length
      ? [...cards.world(marks, width, height, true), ...floating]
      : cards.world(marks, width, height, nested),
  };
}
