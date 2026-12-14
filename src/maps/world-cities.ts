import {coordinateGrid, coordinateView, gridCamera} from "./coordinate-grid.js";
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
  if (coordinateGrid(m)) return gridCamera(m, coordinateView(m).zoom, lon, lat);
  const centered = {...m, seam: undefined, centralMeridian: lon, offsetX: 0, equator: m.height / 2};
  if (radial(m)) return {...centered, centerLatitude: lat};
  const y = mapProjection(centered)([lon, lat])?.[1];
  return y != null && Number.isFinite(y) ? {...centered, equator: m.height - y} : m;
}

// Match explicit place names, never country substrings (e.g. "서울" in
// "서울특별시" is one match). Keep homonyms available for disambiguation.
export function cityMentions(text: string) {
  const normal = text.normalize("NFKD").replace(/\p{M}/gu, "").normalize("NFC").toLowerCase();
  const matches = new Map<string, {at: number; end: number; cities: City[]}>();
  for (const {city, keys} of cities().values()) {
    for (const name of new Set(keys)) {
      if (name.length < 2 || ["동경", "한성", "동경도", "광주"].includes(name)) continue;
      const korean = /[가-힣]/u.test(name);
      if (!korean && name.length < 3) continue;
      const at = normal.indexOf(name);
      if (at < 0) continue;
      const end = at + name.length;
      if (korean) {
        if (/[가-힣]/u.test(normal[at - 1] ?? "")) continue;
        if (
          /[가-힣]/u.test(normal[end] ?? "") &&
          !/^(?:시(?:에서|를|에|의|로|와|$)|에|의|[와과을를은는이가는도]|으로|로|부터|까지|사이|경유|출발|도착|행)/.test(
            normal.slice(end),
          )
        )
          continue;
      } else if (/[a-z]/.test((normal[at - 1] ?? "") + (normal[end] ?? ""))) continue;
      const entry = matches.get(name) ?? {at, end, cities: [] as City[]};
      entry.cities.push(city);
      matches.set(name, entry);
    }
  }
  // Multi-word Latin names are stored without punctuation in the search index.
  if (/[a-z]+[ .'-]+[a-z]+/.test(normal))
    for (const {city} of cities().values()) {
      const name = city.english.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
      if (!name.includes(" ")) continue;
      const at = normal.indexOf(name);
      if (at < 0) continue;
      const end = at + name.length;
      if (/[a-z]/.test((normal[at - 1] ?? "") + (normal[end] ?? ""))) continue;
      const entry = matches.get(name) ?? {at, end, cities: [] as City[]};
      if (!entry.cities.includes(city)) entry.cities.push(city);
      matches.set(name, entry);
    }
  const out: {at: number; end: number; cities: City[]}[] = [];
  for (const hit of [...matches.values()].sort((a, b) => b.end - b.at - (a.end - a.at))) {
    if (out.some((other) => other.end > hit.at && other.at < hit.end)) continue;
    const before = normal.slice(Math.max(0, hit.at - 12), hit.at).trim();
    const country = hit.cities.filter((c) => c.country && before.endsWith(c.country));
    out.push(country.length ? {...hit, cities: country} : hit);
  }
  return out.sort((a, b) => a.at - b.at);
}
