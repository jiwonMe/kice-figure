import { t } from "../i18n/index.js";
import names from "./data/divisions/themes-index.json" with {type: "json"};
import data from "./data/divisions/index.json" with {type: "json"};
import {geoBounds} from "d3-geo";
import type {MapRegion} from "./map-regions.js";
import type {WorldMapMark, MapDivisions} from "./world-types.js";

export const atlasZones = [
  "north-america",
  "south-america",
  "europe",
  "africa",
  "asia",
  "oceania",
  "islands",
  "themes",
] as const;
export type Zone = (typeof atlasZones)[number];
type Bounds = [number, number, number, number];
export type DivisionRecord = [id: string, name: string, english: string, bounds: Bounds];
export type LakeCut = [unit: number, lakes: string[], polygons: number[][][]];
export type DivisionAtlas = [edges: string[], polygons: number[][][][], shores?: LakeCut[]];
export type DivisionPack = Record<string, DivisionAtlas>;
type IndexEntry = [Zone, Bounds, DivisionRecord[]];
const index = data as unknown as Record<string, IndexEntry>;
export const divisionCountries = Object.keys(index);
const groups = names as unknown as Record<string, [string, Bounds, DivisionRecord[]]>;
export const regionSets = Object.keys(groups);
export const worldDivisions = (key: string) => key === "world" || key.startsWith("world:");
const countryFor = new Map(divisionCountries.flatMap((code) => index[code][2].map(([id]) => [id, code] as const)));
export const divisionParent = (id: string) => countryFor.get(id);
export const divisionGroup = (codes?: readonly string[]) =>
  codes?.length ? "world:" + [...new Set(codes)].sort().join(",") : "world";

/** The atlas key identifies the geometry. Painting a row never refetches a chunk. */
export function divisionKey(d: MapDivisions) {
  if (d.country === "world") {
    if (d.scheme) throw new RangeError(t('세계 주·도 지도에서는 국가별 권역 구분을 함께 쓸 수 없습니다.'));
    if (d.countries && (!d.countries.length || d.countries.some((k) => !Object.hasOwn(index, k))))
      throw new RangeError(t('주·도 경계가 없는 국가입니다. {0}', d.countries.join(", ")));
    return divisionGroup(d.countries);
  }
  if (d.countries) throw new RangeError(t('여러 국가를 지정하려면 divisions.country를 "world"로 설정하세요.'));
  return d.scheme ? d.country + ":" + d.scheme : d.country;
}
export function divisionKeys(key: string): string[] {
  if (key === "world") return divisionCountries;
  if (!worldDivisions(key)) return [key];
  const ids = key.slice(6).split(",");
  for (const id of ids) if (!Object.hasOwn(index, id)) throw new RangeError(t('주·도 경계가 없는 국가입니다. {0}', id));
  return ids;
}
export function divisionOwners(d: MapDivisions) {
  return d.country === "world" ? divisionKeys(divisionKey(d)) : [d.country];
}
/** A country filter hides the unused rows but keeps the original array and
 * indices for inline text editing, undo and future changes to the filter. */
export function displayedDivisions(m: WorldMapMark) {
  const d = m.divisions;
  if (!d?.regions) return [];
  if (!d.countries) return d.regions;
  const allowed = new Set(d.countries);
  return d.regions.filter((r) => allowed.has(divisionParent(r.id) ?? ""));
}
export const schemeName = (key: string) => (Object.hasOwn(groups, key) ? groups[key][0] : "주·도");
export function newDivisions(key: string): MapDivisions {
  if (worldDivisions(key))
    return {country: "world", ...(key !== "world" && {countries: divisionKeys(key)}), strokeWidth: 0.2};
  if (!Object.hasOwn(groups, key)) return {country: key};
  const [country, scheme] = key.split(":");
  return {country, scheme: scheme as MapDivisions["scheme"], isolate: true};
}
export function divisionEntry(country: string): IndexEntry {
  if (Object.hasOwn(groups, country)) {
    const [, bbox, units] = groups[country];
    return ["themes", bbox, units];
  }
  if (!Object.hasOwn(index, country)) throw new RangeError(t('주·도 경계가 없는 국가입니다. {0}', country));
  return index[country];
}
export const divisionZones = (country: string) => divisionEntry(country)[0];
const collections = new Map<string, DivisionRecord[]>();
export function divisionRows(key: string): DivisionRecord[] {
  if (!worldDivisions(key)) return divisionEntry(key)[2];
  let rows = collections.get(key);
  if (!rows) {
    rows = divisionKeys(key).flatMap((id) => divisionEntry(id)[2]);
    if (collections.size >= 16) collections.delete(collections.keys().next().value!);
    collections.set(key, rows);
  }
  return rows;
}
export const subdivisionCode = (id: string) => /^[A-Z]{2,3}-[0-9A-Z]{1,6}$/.test(id);

export function divisionBounds(country: string, ids?: string[]) {
  const rows = divisionRows(country);
  const rect = ([a, b, c, d]: Bounds): [[number, number], [number, number]] => [
    [a, b],
    [c, d],
  ];
  if (!ids?.length) {
    if (country === "world") return rect([-180, -75, 180, 86]);
    const boxes = divisionKeys(country).map((k) => rect(divisionEntry(k)[1]));
    return boxes.length === 1 ? boxes[0] : geoBounds({type: "MultiPoint", coordinates: boxes.flat()});
  }
  const chosenIds = new Set(ids);
  const chosen = rows.filter(([id]) => chosenIds.has(id));
  if (chosen.length === 1) return rect(chosen[0][3]);
  if (!chosen.length) return;
  return geoBounds({type: "MultiPoint", coordinates: chosen.flatMap((r) => rect(r[3]))});
}
export const regionKey = (m: WorldMapMark) => (m.divisions ? ["divisions", "regions"] : ["countries"]);
export const worldRows = (m: WorldMapMark) => (m.divisions ? m.divisions.regions : m.countries) ?? [];
export function updateWorldRows(m: WorldMapMark, rows: MapRegion[]): WorldMapMark {
  return m.divisions ? {...m, divisions: {...m.divisions, regions: rows}} : {...m, countries: rows};
}
