import {koreaLayout, type KoreaMapMark} from "./korea-map.js";
import {countryExtent, mapProjection, type WorldMapMark, type MapPin} from "./world-map.js";
import {type MapRegion} from "./map-regions.js";
import type {MapObject} from "./map-places.js";
export type MapPoint = {x: number; y: number};
export const rowsOf = (m: MapObject) => (m.type === "koreaMap" ? m.regions : m.countries) ?? [];
export const fontOf = (m: MapObject) => m.fontSize ?? (m.type === "koreaMap" ? 18 : 24);
export const withRows = (m: MapObject, rows: MapRegion[]): MapObject =>
  m.type === "koreaMap" ? {...m, regions: rows} : {...m, countries: rows};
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
    rowsOf(m)
      .filter((r) => !exclude.includes(r.id))
      .map((r) => r.label),
  );
  if (m.type === "worldMap")
    m.pins?.forEach((p, i) => {
      if (!exclude.includes("pin:" + i)) used.add(p.label);
    });
  const values: string[] = [];
  for (let i = 0; values.length < n; i++) {
    const label = formatSequence(kind, i);
    if (!used.has(label)) values.push(label);
  }
  return values;
}
export const mapRound = (n: number) => Math.round(n * 1000) / 1000;
const wrap = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;
export function groundPoint(m: WorldMapMark, p: MapPoint) {
  const ll = mapProjection(m).invert!([p.x, p.y]);
  return ll && Number.isFinite(ll[0] + ll[1]) && Math.abs(ll[1]) <= 90
    ? {lon: mapRound(wrap(ll[0])), lat: mapRound(ll[1])}
    : undefined;
}
// Keep the actual ground point under the cursor when zooming. Conic projections
// require a longitude solve as a horizontal shift also changes the projected y.
export function moveMap(m: MapObject, at: MapPoint, to: MapPoint, factor = 1): MapObject {
  if (m.type === "koreaMap") {
    const {view, transform} = koreaLayout(m);
    const km = Math.min(5000, Math.max(0.05, view.km / factor));
    const [east, north] = transform.invert([
      at.x + ((m.width / 2 - to.x) * km) / view.km,
      at.y + ((m.height / 2 - to.y) * km) / view.km,
    ])!;
    return {...m, view: {...view, km, east, north}};
  }
  const k = Math.max((0.8 * m.width) / 360, Math.min(m.width * 2, m.scale * factor));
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
};
export function fitWorld(m: WorldMapMark, name: string): WorldMapMark {
  const [centralMeridian, lat, span, high] = worldViews[name];
  const probe = {...m, centralMeridian, equator: 0, scale: 1};
  const p = mapProjection(probe);
  const top = p([centralMeridian, Math.min(88, lat + high / 2)])![1];
  const bottom = p([centralMeridian, Math.max(-88, lat - high / 2)])![1];
  const scale = span === 360 ? m.width / 360 : Math.min(m.width / span, m.height / (bottom - top));
  const mid = span === 360 ? p([centralMeridian, lat])![1] : (top + bottom) / 2;
  return {...probe, scale, equator: m.height / 2 - mid * scale};
}
export function frameCountries(m: WorldMapMark, ids: string[]): WorldMapMark {
  const bounds = countryExtent(ids);
  if (!bounds) return m;
  const [[west, south], [east, north]] = bounds;
  const width = east < west ? east + 360 - west : east - west;
  const centralMeridian = wrap(west + width / 2);
  const probe = {...m, centralMeridian, equator: 0, scale: 1};
  const project = mapProjection(probe);
  const top = project([centralMeridian, Math.min(89.9, north)])![1];
  const bottom = project([centralMeridian, Math.max(-89.9, south)])![1];
  const scale = Math.min(m.width / Math.max(0.5, width * 1.3), m.height / Math.max(0.5, (bottom - top) * 1.3));
  return {...probe, scale, equator: m.height / 2 - ((top + bottom) / 2) * scale};
}
export function frameKorea(m: KoreaMapMark, ids: string[]): KoreaMapMark {
  const insets = m.insets?.filter((q) =>
    q.area === "jeju" ? ids.some((id) => id.startsWith("50")) : ids.some((id) => id === "47940" || id === "47"),
  );
  const frame = {...m, view: undefined, include: ids, insets};
  if (ids.every((id) => id === "47940" || id.startsWith("50"))) frame.insets = undefined;
  return frame;
}
export function roundDistance(km: number) {
  const power = Math.pow(10, Math.floor(Math.log10(Math.max(0.001, km))));
  return mapRound([1, 2, 2.5, 5, 10].map((x) => power * x).sort((a, b) => Math.abs(km - a) - Math.abs(km - b))[0]);
}
export function defaultBar(m: KoreaMapMark) {
  const {scale} = koreaLayout(m);
  const fontSize = mapRound(Math.min(fontOf(m) * 0.8, m.width / 16, m.height / 10));
  const km = roundDistance((m.width * 0.15) / scale);
  return {x: mapRound(m.width * 0.04), y: mapRound(m.height * 0.95), fontSize, km};
}
// Delete by original index, then re-index surviving route endpoints. Never
// accidentally redirect a route to the next point in the array.
export function removeMapItems(m: MapObject, ids: string[]): MapObject {
  const remove = new Set(ids);
  const next = withRows(
    m,
    rowsOf(m).filter((r) => !remove.has(r.id)),
  );
  if (next.type === "koreaMap" || !next.pins?.length) return next;
  const pins: MapPin[] = [],
    address = new Map<number, number>();
  next.pins.forEach((pin, i) => {
    if (!remove.has("pin:" + i)) {
      address.set(i, pins.length);
      pins.push(pin);
    }
  });
  const routes = next.routes?.flatMap((r) =>
    address.has(r.from) && address.has(r.to) ? [{...r, from: address.get(r.from)!, to: address.get(r.to)!}] : [],
  );
  return {...next, pins, routes};
}
