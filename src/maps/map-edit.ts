import {roundDistance} from "./map-scale.js";
export {roundDistance} from "./map-scale.js";
import {koreaMetres} from "./korea-tm.js";
import {pinLocation} from "./pin-coordinates.js";
import {bareLeader} from "./map-leader.js";
import {
  divisionKey,
  newDivisions,
  divisionBounds,
  worldRows,
  updateWorldRows,
  worldDivisions,
  divisionGroup,
  divisionCountries,
} from "./division-index.js";
import {geoBounds} from "d3-geo";
import {coordinateGrid, fitCoordinates, panCoordinateGrid, gridCamera} from "./coordinate-grid.js";
import {locationAt, radial, clipRadius, ovalProjection} from "./world-projection.js";
import {koreaCamera} from "./korea-geography.js";
import {koreaLayout, type KoreaMapMark} from "./korea-map.js";
import {countryExtent, mapProjection, type WorldMapMark, type MapPin} from "./world-map.js";
import {type MapRegion} from "./map-regions.js";
import type {MapObject} from "./map-places.js";
export type MapPoint = {x: number; y: number};
export const rowsOf = (m: MapObject) => (m.type === "koreaMap" ? (m.regions ?? []) : worldRows(m));
export const fontOf = (m: MapObject) => m.fontSize ?? (m.type === "koreaMap" ? 18 : 24);
export const withRows = (m: MapObject, rows: MapRegion[]): MapObject =>
  m.type === "koreaMap" ? {...m, regions: rows} : updateWorldRows(m, rows);
export function patchRows(m: MapObject, ids: string[], set: (r: MapRegion, index: number) => MapRegion) {
  const rows = new Map(rowsOf(m).map((r) => [r.id, r]));
  ids.forEach((id, i) => {
    const edit = set(rows.get(id) ?? {id}, i);
    if (Object.entries(edit).every(([k, v]) => k === "id" || v === undefined)) rows.delete(id);
    else rows.set(id, edit);
  });
  return withRows(m, [...rows.values()]);
}
export function formatSequence(kind: string, i: number): string {
  if (kind === "latin") {
    let text = "";
    do {
      text = String.fromCharCode(65 + (i % 26)) + text;
      i = Math.floor(i / 26) - 1;
    } while (i >= 0);
    return text;
  }
  const series =
    kind === "korean"
      ? "가나다라마바사아자차카타파하"
      : kind === "jamo"
        ? "㉠㉡㉢㉣㉤㉥㉦㉧㉨㉩㉪㉫㉬㉭"
        : kind === "circle"
          ? "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳"
          : "";
  if (!series) return String(i + 1);
  const value = series[i % series.length] + (i >= series.length ? Math.floor(i / series.length) + 1 : "");
  return kind === "korean" ? "(" + value + ")" : value;
}
export function mapSymbols(m: MapObject, kind: string, n: number, exclude: string[] = []) {
  const used = new Set(
    (m.type === "worldMap" && coordinateGrid(m) ? [] : rowsOf(m))
      .filter((r) => !exclude.includes(r.id) && !bareLeader(r))
      .map((r) => r.label),
  );
  m.pins?.forEach((p, i) => {
    if (!exclude.includes("pin:" + i)) used.add(p.label);
  });
  if (m.type === "koreaMap") for (const r of m.districtView?.regions ?? []) used.add(r.label);
  const values: string[] = [];
  for (let i = 0; values.length < n; i++) {
    const label = formatSequence(kind, i);
    if (!used.has(label)) values.push(label);
  }
  return values;
}
export const mapRound = (n: number) => Math.round(n * 1000) / 1000;
const wrap = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;
export function groundPoint(m: MapObject, p: MapPoint) {
  const ll = pinLocation(m, p.x, p.y);
  // Retain centimetre precision at the atlas' closest zoom and in islands.
  if (m.type === "koreaMap") return ll && {lon: +ll[0].toFixed(8), lat: +ll[1].toFixed(8)};
  const roundLocation = m.enlargements?.length ? (v: number) => +v.toFixed(7) : mapRound;
  return ll && Number.isFinite(ll[0] + ll[1]) && Math.abs(ll[1]) <= 90
    ? {lon: roundLocation(wrap(ll[0])), lat: roundLocation(ll[1])}
    : undefined;
}
// Keep the actual ground point under the cursor when zooming. Conic projections
// require a longitude solve as a horizontal shift also changes the projected y.
export function moveMap(m: MapObject, at: MapPoint, to: MapPoint, factor = 1): MapObject {
  if (m.type === "koreaMap") {
    const {view, transform} = koreaCamera(m);
    const km = Math.min(5000, Math.max(0.05, view.km / factor));
    const [east, north] = transform.invert([
      at.x + ((m.width / 2 - to.x) * km) / view.km,
      at.y + ((m.height / 2 - to.y) * km) / view.km,
    ])!;
    return {...m, view: {...view, km, east, north}};
  }
  if (coordinateGrid(m)) return panCoordinateGrid(m, at, to, factor);
  const k = Math.max((0.8 * m.width) / 360, Math.min(m.width * 2, m.scale * factor));
  if (radial(m) || ovalProjection(m) || m.offsetX || m.seam) {
    const offsetX = to.x - m.width / 2 + ((m.width / 2 + (m.offsetX ?? 0) - at.x) * k) / m.scale;
    return {...m, scale: k, offsetX, equator: to.y + ((m.equator - at.y) * k) / m.scale};
  }
  const ll = mapProjection(m).invert!([at.x, at.y]);
  if (!ll || !Number.isFinite(ll[0] + ll[1]) || Math.abs(ll[1]) >= 90) {
    return {
      ...m,
      scale: k,
      centralMeridian: wrap(m.centralMeridian + (at.x - m.width / 2) / m.scale - (to.x - m.width / 2) / k),
      equator: to.y + ((m.equator - at.y) * k) / m.scale,
    };
  }
  let next = {...m, scale: k};
  if (m.projection === "conic") {
    for (let i = 0; i < 9; i++) {
      const [x] = mapProjection(next)(ll)!;
      const slope = (mapProjection({...next, centralMeridian: next.centralMeridian + 0.001})(ll)![0] - x) * 1000;
      if (Math.abs(x - to.x) < 1e-6 || Math.abs(slope) < 1e-5) break;
      next.centralMeridian = wrap(next.centralMeridian + Math.max(-45, Math.min(45, (to.x - x) / slope)));
    }
  } else next.centralMeridian = wrap(ll[0] - (to.x - m.width / 2) / k);
  next.equator += to.y - mapProjection(next)(ll)![1];
  return Number.isFinite(next.centralMeridian + next.equator) ? next : m;
}
export const worldViews: Record<string, [number, number, number, number]> = {
  "세계 · 태평양 중심": [150, 13, 360, 162],
  "세계 · 대륙 이어 보기": [160, 13, 380, 162],
  "세계 · 대서양 중심": [0, 13, 360, 162],
  동아시아: [122, 35, 60, 42],
  동남아시아: [110, 8, 58, 42],
  아시아: [90, 35, 146, 80],
  남아시아: [79, 21, 47, 36],
  서남아시아: [51, 30, 54, 38],
  유럽: [15, 52, 63, 39],
  지중해: [17, 38, 56, 22],
  아프리카: [17, 1, 78, 83],
  아메리카: [-85, 8, 121, 146],
  북아메리카: [-102, 45, 123, 74],
  남아메리카: [-60, -21, 62, 81],
  오세아니아: [146, -22, 86, 58],
  한반도: [127.5, 38, 13, 13],
  "북극 중심": [0, 90, 180, 180],
  "남극 중심": [0, -90, 180, 180],
  "지구본 · 동아시아": [126, 30, 180, 180],
};
export function changeProjection(m: WorldMapMark, projection: NonNullable<WorldMapMark["projection"]>): WorldMapMark {
  if (projection === (m.projection ?? "miller")) return m;
  if (projection === "azimuthal") return fitWorld(m, "북극 중심");
  const center = locationAt(m, m.width / 2, m.height / 2);
  if (projection === "orthographic")
    return {
      ...fitWorld(m, "지구본 · 동아시아"),
      centerLatitude: center?.[1] ?? 0,
      centralMeridian: center?.[0] ?? m.centralMeridian,
    };
  const next: WorldMapMark = {
    ...m,
    projection,
    seam: undefined,
    centerLatitude: undefined,
    clipAngle: undefined,
    offsetX: undefined,
    equator: 0,
  };
  if (radial(m) || ovalProjection(next))
    return fitWorld(next, m.centralMeridian > 80 ? "세계 · 태평양 중심" : "세계 · 대서양 중심");
  const projected = center && mapProjection(next)(center);
  return {...next, equator: projected ? m.height / 2 - projected[1] : m.equator};
}
export function resetWorld(m: WorldMapMark): WorldMapMark {
  if (coordinateGrid(m)) return gridCamera(m, 1, 0, 0);
  if (m.divisions) return focusDivisions(m, divisionKey(m.divisions));
  if (m.include?.length)
    return frameCountries(
      m,
      m.include.filter((id) => !m.exclude?.includes(id)),
    );
  if (!radial(m)) return fitWorld({...m, offsetX: undefined}, "세계 · 태평양 중심");
  const factor =
    m.projection === "orthographic" ? (Math.sin((clipRadius(m)! * Math.PI) / 180) * 180) / Math.PI : clipRadius(m)!;
  return {
    ...m,
    scale: (Math.min(m.width, m.height / (m.stretchY ?? 1)) * 0.48) / factor,
    offsetX: 0,
    equator: m.height / 2,
  };
}
export function fitWorld(m: WorldMapMark, name: string): WorldMapMark {
  const [centralMeridian, lat, span, high] = worldViews[name];
  if (Math.abs(lat) === 90 || name.startsWith("지구본")) {
    const globe = name.startsWith("지구본");
    return {
      ...m,
      seam: undefined,
      projection: globe ? "orthographic" : "azimuthal",
      centerLatitude: lat,
      centralMeridian,
      stretchY: 1,
      offsetX: 0,
      equator: m.height / 2,
      scale: (Math.min(m.width, m.height) * 0.48) / (globe ? 180 / Math.PI : 90),
      clipAngle: 90,
      equatorLabel: false,
      grid: m.grid ?? {longitude: 30, latitude: 30},
    };
  }
  const joined = name === "세계 · 대륙 이어 보기";
  const probe: WorldMapMark = {
    ...m,
    ...(joined && {projection: "miller" as const}),
    seam: joined ? "atlantic" : undefined,
    offsetX: undefined,
    ...(radial(m) ? {projection: "miller", centerLatitude: undefined, offsetX: undefined, clipAngle: undefined} : {}),
    centralMeridian,
    equator: 0,
    scale: 1,
  };
  const p = mapProjection(probe);
  const top = p([centralMeridian, Math.min(88, lat + high / 2)])![1];
  const bottom = p([centralMeridian, Math.max(-88, lat - high / 2)])![1];
  if (span === 360 && ovalProjection(probe)) {
    const w = 2 * Math.abs(p([wrap(centralMeridian + 180), 0])![0] - m.width / 2);
    const h = 2 * Math.abs(p([centralMeridian, 90])![1]);
    return {...probe, scale: Math.min(m.width / w, m.height / h), equator: m.height / 2};
  }
  const scale = joined
    ? m.width / span
    : span === 360
      ? m.width / 360
      : Math.min(m.width / span, m.height / (bottom - top));
  const mid = joined || span === 360 ? p([centralMeridian, lat])![1] : (top + bottom) / 2;
  return {...probe, scale, equator: m.height / 2 - mid * scale};
}
export const greatLakes = ["슈피리어호", "미시간호", "휴런호", "이리호", "온타리오호", "세인트클레어호"];
/** Enter the multi-country layer without moving the camera. A single country's
 * existing rows and its neighbours can then be edited on the same sheet. */
export function withWorldDivisions(m: WorldMapMark, codes?: string[]): WorldMapMark {
  const key = divisionGroup(codes);
  const d = m.divisions;
  const prior = d && !d.scheme ? d : undefined;
  const base = newDivisions(key);
  const divisions = {...prior, country: "world", countries: base.countries};
  if (d?.country !== "world") {
    divisions.isolate = false;
    divisions.strokeWidth = Math.max(0.12, Math.round((m.width / 2400) * 1000) / 1000);
  }
  const all = key === "world";
  return {
    ...m,
    divisions,
    include: all ? undefined : m.include,
    fillOnly: true,
    borders: m.borders ?? true,
    borderStyle: m.borderStyle ?? {dash: [], strokeWidth: m.strokeWidth ?? 0.65},
  };
}
export function focusDivisions(m: WorldMapMark, country: string) {
  if (worldDivisions(country)) {
    const map =
      m.divisions && divisionKey(m.divisions) === country ? m : withWorldDivisions(m, newDivisions(country).countries);
    if (country === "world" || (map.divisions?.countries?.length ?? 0) > divisionCountries.length / 2)
      return fitWorld(
        {...map, offsetX: undefined},
        m.centralMeridian > 80 ? "세계 · 태평양 중심" : "세계 · 대서양 중심",
      );
    return fitBounds(map, divisionBounds(country)!);
  }
  const divisions = m.divisions && divisionKey(m.divisions) === country ? m.divisions : newDivisions(country);
  return fitBounds({...m, divisions}, divisionBounds(country)!);
}
export function frameCountries(m: WorldMapMark, ids: string[]): WorldMapMark {
  const bounds = m.divisions ? divisionBounds(divisionKey(m.divisions), ids) : countryExtent(ids, m.joins);
  if (!bounds) return m;
  return fitBounds(m, bounds);
}
/** Frame selected georeferenced sites without changing their coordinates.
 * A selected island that was inset is shown in its geographic location. */
export function frameKoreaPins(m: KoreaMapMark, indices: number[]) {
  const views = koreaLayout(m).insetViews;
  const pins = indices.flatMap((i) => m.pins?.[i] ?? []);
  const via = (m.routes ?? []).flatMap((r) =>
    indices.includes(r.from) && indices.includes(r.to) ? (r.via ?? []) : [],
  );
  const places = [...pins, ...via].flatMap((p) => {
    const coords = koreaMetres(p.lon, p.lat);
    return Number.isFinite(coords[0] + coords[1]) ? [coords] : [];
  });
  if (!places.length) return m;
  const insets = m.insets?.filter(
    (b) =>
      !places.some((p) => {
        const q = views.find((v) => v.frame.area === b.area)?.project(p);
        return q && q[0] >= b.x && q[0] <= b.x + b.width && q[1] >= b.y && q[1] <= b.y + b.height;
      }),
  );
  let l = Infinity,
    r = -Infinity,
    t = Infinity,
    b = -Infinity;
  for (const [x, y] of places) {
    l = Math.min(l, x);
    r = Math.max(r, x);
    t = Math.min(t, y);
    b = Math.max(b, y);
  }
  const km = Math.max((r - l) / 1000, (((b - t) / 1000) * m.width) / m.height) * 1.48;
  const single = Math.min(koreaLayout(m).view.km, 40);
  const view = {east: (l + r) / 2, north: (t + b) / 2, km: Math.max(0.05, km || single)};
  return {...m, view, ...(m.insets && {insets})};
}
/** Longitude intervals can cross 180°. Include the great-circle arcs as
 * well as their endpoints when framing a journey. */
export function framePins(m: WorldMapMark, indices?: number[]) {
  const points = (m.pins ?? []).flatMap((p, i) => (!indices || indices.includes(i) ? [[p.lon, p.lat]] : []));
  if (!points.length) return m;
  const lines = (m.routes ?? []).flatMap(({from, to, via}) => {
    const a = m.pins?.[from],
      b = m.pins?.[to];
    return !a || !b || (indices && (!indices.includes(from) || !indices.includes(to)))
      ? []
      : [[[a.lon, a.lat], ...(via ?? []).map(({lon, lat}) => [lon, lat]), [b.lon, b.lat]]];
  });
  if (coordinateGrid(m)) return fitCoordinates(m, [...points, ...lines.flat()]);
  const bounds = geoBounds({
    type: "GeometryCollection",
    geometries: [
      {type: "MultiPoint", coordinates: points},
      {type: "MultiLineString", coordinates: lines},
    ],
  });
  if (!Number.isFinite(bounds.flat().reduce((a, b) => a + b))) return m;
  return fitBounds(m, bounds, Math.min(m.width / 26, m.height / 16), 1.48);
}
function fitBounds(m: WorldMapMark, bounds: [[number, number], [number, number]], limit = Infinity, padding = 1.3) {
  const [[west, south], [east, north]] = bounds;
  const width = east < west ? east + 360 - west : east - west;
  const centralMeridian = wrap(west + width / 2);
  const probe: WorldMapMark = {
    ...m,
    ...(radial(m) || ovalProjection(m) ? {projection: "miller", clipAngle: undefined, centerLatitude: undefined} : {}),
    offsetX: undefined,
    seam: undefined,
    centralMeridian,
    equator: 0,
    scale: 1,
  };
  const project = mapProjection(probe);
  const top = project([centralMeridian, Math.min(89.9, north)])![1];
  const bottom = project([centralMeridian, Math.max(-89.9, south)])![1];
  const scale = Math.min(
    limit,
    m.width / Math.max(0.5, width * padding),
    m.height / Math.max(0.5, (bottom - top) * padding),
  );
  return {...probe, scale, equator: m.height / 2 - ((top + bottom) / 2) * scale};
}
export function frameKorea(m: KoreaMapMark, ids: string[]): KoreaMapMark {
  const insets = m.insets?.filter((q) =>
    q.area === "jeju" ? ids.some((id) => id.startsWith("50")) : ids.some((id) => id === "47940" || id === "47"),
  );
  const frame = {...m, view: undefined, include: ids, insets};
  delete frame.peninsula;
  if (m.districtView && !ids.some((id) => id.startsWith(m.districtView!.province))) delete frame.districtView;
  if (ids.every((id) => id === "47940" || id.startsWith("50"))) frame.insets = undefined;
  return frame;
}
export function defaultBar(m: KoreaMapMark) {
  const {scale} = koreaLayout(m);
  const fontSize = mapRound(Math.min(fontOf(m) * 0.8, m.width / 16, m.height / 10));
  const km = roundDistance((m.width * 0.15) / scale);
  return {x: mapRound(m.width * 0.04), y: mapRound(m.height * 0.95), fontSize, km};
}
// A split may share an end pin with several routes. Only collect an
// orphaned, unlabelled construction pin when the last incident edge goes.
function emptyAnchor(p: MapPin) {
  return (
    p.routeAnchor &&
    p.symbol === "none" &&
    !p.label &&
    !p.card &&
    !p.area &&
    !p.readout &&
    !p.placeLabel &&
    !p.windRose &&
    !p.pie &&
    p.value == null &&
    p.band == null
  );
}
// Delete by original index, then re-index surviving route endpoints. Never
// accidentally redirect a route to the next point in the array.
export function removeMapItems(m: MapObject, ids: string[], dropRoute?: number): MapObject {
  const remove = new Set(ids);
  const next = ids.length
    ? withRows(
        m,
        rowsOf(m).filter((r) => !remove.has(r.id)),
      )
    : m;
  if (!next.pins?.length) return next;
  const orphaned = new Set<number>();
  const retained = next.routes?.filter((r, i) => {
    if (i !== dropRoute && !remove.has("pin:" + r.from) && !remove.has("pin:" + r.to)) return true;
    orphaned.add(r.from);
    orphaned.add(r.to);
    return false;
  });
  for (const r of retained ?? []) {
    orphaned.delete(r.from);
    orphaned.delete(r.to);
  }
  for (const i of orphaned) {
    const p = next.pins[i];
    if (p && emptyAnchor(p)) remove.add("pin:" + i);
  }
  const pins: MapPin[] = [],
    address = new Map<number, number>();
  next.pins.forEach((pin, i) => {
    if (!remove.has("pin:" + i)) {
      address.set(i, pins.length);
      pins.push(pin);
    }
  });
  const routes = retained?.flatMap((r) =>
    address.has(r.from) && address.has(r.to) ? [{...r, from: address.get(r.from)!, to: address.get(r.to)!}] : [],
  );
  return {...next, pins, routes};
}
