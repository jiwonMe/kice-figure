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
export function divisionKey(d: MapDivisions) {
  return d.scheme ? d.country + ":" + d.scheme : d.country;
}
export const schemeName = (key: string) => (Object.hasOwn(groups, key) ? groups[key][0] : "주·도");
export function newDivisions(key: string): MapDivisions {
  if (!Object.hasOwn(groups, key)) return {country: key};
  const [country, scheme] = key.split(":");
  return {country, scheme: scheme as MapDivisions["scheme"], isolate: true};
}
export function divisionEntry(country: string): IndexEntry {
  if (Object.hasOwn(groups, country)) {
    const [, bbox, units] = groups[country];
    return ["themes", bbox, units];
  }
  if (!Object.hasOwn(index, country)) throw new RangeError("주·도 경계가 없는 국가입니다. " + country);
  return index[country];
}
export const divisionZones = (country: string) => divisionEntry(country)[0];
export const divisionRows = (country: string) => divisionEntry(country)[2];
export const subdivisionCode = (id: string) => /^[A-Z]{2,3}-[0-9A-Z]{1,6}$/.test(id);

export function divisionBounds(country: string, ids?: string[]) {
  const [, all, rows] = divisionEntry(country);
  const rect = ([a, b, c, d]: Bounds): [[number, number], [number, number]] => [
    [a, b],
    [c, d],
  ];
  if (!ids?.length) return rect(all);
  const chosen = rows.filter(([id]) => ids.includes(id));
  if (chosen.length === 1) return rect(chosen[0][3]);
  if (!chosen.length) return;
  return geoBounds({type: "MultiPoint", coordinates: chosen.flatMap((r) => rect(r[3]))});
}
export const regionKey = (m: WorldMapMark) => (m.divisions ? ["divisions", "regions"] : ["countries"]);
export const worldRows = (m: WorldMapMark) => (m.divisions ? m.divisions.regions : m.countries) ?? [];
export function updateWorldRows(m: WorldMapMark, rows: MapRegion[]): WorldMapMark {
  return m.divisions ? {...m, divisions: {...m.divisions, regions: rows}} : {...m, countries: rows};
}
