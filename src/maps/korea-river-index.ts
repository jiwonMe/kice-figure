import rows from "./data/korea-river-index.json" with {type: "json"};
import {districts, koreaRegions, regionMembers} from "./korea-geography.js";
import type {KoreaMapMark} from "./korea-map.js";

export type RiverInfo = {
  id: string;
  name: string;
  national: boolean;
  districts: string[];
  hectares: number;
  course: string;
};
export const koreanRivers: RiverInfo[] = (rows as [string, string, number, string, number, string?][]).map(
  ([id, name, broad, codes, hectares, course]) => ({
    id,
    name,
    national: !!broad,
    districts: codes.match(/.{5}/g) ?? [],
    hectares,
    course: course ?? id,
  }),
);
export const riverById = new Map(koreanRivers.map((r) => [r.id, r]));
export const majorRivers = ["1000010", "2000010", "3000010", "4000010", "5000010"];
const districtsById = new Map(districts.map((d) => [d.id, d]));
export function riverDistricts(m: KoreaMapMark) {
  return new Set(koreaRegions(m).flatMap((row) => regionMembers(m.level, row.id)));
}
export function regionalRivers(m: KoreaMapMark) {
  const local = riverDistricts(m);
  return koreanRivers.filter((r) => r.districts.some((d) => local.has(d)));
}
export function waterwayNames(r: RiverInfo, provinceNames: Record<string, string>) {
  return Array.from(
    new Set(
      r.districts.map((id) => {
        const d = districtsById.get(id);
        return (provinceNames[id.slice(0, 2)] ?? "") + (d ? " " + d.name : "");
      }),
    ),
  );
}
/** A connected course may change river code between legal sections.
 * Group only among the chosen districts, never by a shared name alone. */
export function riverCourses(rows: RiverInfo[]) {
  const courses = new Map<string, RiverInfo[]>();
  for (const row of rows) {
    const parts = courses.get(row.course);
    if (parts) parts.push(row);
    else courses.set(row.course, [row]);
  }
  return courses;
}
export function toggleCourse(ids: string[], rows: RiverInfo[]) {
  const picked = new Set(ids);
  if (rows.every((r) => picked.has(r.id))) for (const r of rows) picked.delete(r.id);
  else for (const r of rows) picked.add(r.id);
  return [...picked];
}

export type RiverOptions = NonNullable<KoreaMapMark["rivers"]>;
export const groupIds = (m: KoreaMapMark, group: "major" | "national") => {
  const ids = regionalRivers(m).filter((r) => (group === "major" ? majorRivers.includes(r.id) : r.national));
  return ids.map((r) => r.id);
};
export function chooseRivers(m: KoreaMapMark, ids: string[]): KoreaMapMark {
  const next = {...m};
  if (!ids.length) delete next.rivers;
  else next.rivers = {...m.rivers, ids: [...new Set(ids)]};
  return next;
}
