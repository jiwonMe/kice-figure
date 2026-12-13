import rows from "./data/cities.json" with {type: "json"};
import {mapProjection, onGlobe, radial} from "./world-projection.js";
import type {WorldMapMark} from "./world-types.js";

export interface City {
  name: string;
  english: string;
  country: string;
  lon: number;
  lat: number;
}
type Indexed = {city: City; keys: string[]; region: string};
const index = new Map<string, Indexed>();
const aliases: Record<string, string> = {
  Beijing: "북경",
  Tokyo: "동경",
  Nanjing: "남경",
  Shanghai: "상해",
  Seoul: "한성",
  Guangzhou: "광저우 광주",
  Mumbai: "봄베이",
  "Saint Petersburg": "레닌그라드",
  "Ho Chi Minh City": "사이공",
  Istanbul: "이스탄불 콘스탄티노폴리스",
  Kyiv: "키예프 키이우",
};
const key = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .normalize("NFC")
    .replace(/[\s'’.·-]+/g, "")
    .toLowerCase();
function cities() {
  if (index.size) return index;
  const names = new Intl.DisplayNames("ko", {type: "region"});
  for (const [ko, english, iso, lon, lat] of rows as [string, string, string, number, number, number][]) {
    const country = /^[A-Z]{2}$/.test(iso) ? (names.of(iso) ?? iso) : "";
    const name = ["KR", "KP", "JP", "CN"].includes(iso)
      ? ko.replace(/(특별자치시|특별시|광역시|시)$|(?<=도쿄)도$/u, "") || ko
      : ko;
    const keys = [name, ko, english, ...(aliases[english]?.split(" ") ?? [])].map(key);
    const id = lon + "/" + lat;
    if (!index.has(id))
      index.set(id, {city: {name, english, country, lon, lat}, keys, region: key(country) + "/" + key(iso)});
  }
  return index;
}
export function atCity(pos: {lon: number; lat: number}) {
  return cities().get(pos.lon + "/" + pos.lat)?.city;
}
export function searchCities(query: string, limit = 50): City[] {
  const q = key(query);
  const groups: City[][] = [[], [], [], []];
  for (const {city, keys, region} of cities().values()) {
    if (!q || keys.includes(q)) groups[0].push(city);
    else if (keys.some((k) => k.startsWith(q))) groups[1].push(city);
    else if (keys.some((k) => k.includes(q))) groups[2].push(city);
    else if (region.includes(q)) groups[3].push(city);
    if (groups[0].length >= limit) break;
  }
  return groups.flat().slice(0, limit);
}
/** Leave the frame alone for visible places. Reveal a new place in one undoable edit. */
export function revealLocation(m: WorldMapMark, {lon, lat}: Pick<City, "lon" | "lat">): WorldMapMark {
  const xy = mapProjection(m)([lon, lat]);
  if (xy && onGlobe(m, lon, lat) && xy[0] >= 0 && xy[0] <= m.width && xy[1] >= 0 && xy[1] <= m.height) return m;
  const centered = {...m, centralMeridian: lon, offsetX: 0, equator: m.height / 2};
  if (radial(m)) return {...centered, centerLatitude: lat};
  const y = mapProjection(centered)([lon, lat])?.[1];
  return y != null && Number.isFinite(y) ? {...centered, equator: m.height - y} : m;
}
