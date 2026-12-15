import type {KoreaMapMark} from "./korea-map.js";
import {koreaScope, provinces, regionMembers, allRegions} from "./korea-geography.js";
import type {MapRegion} from "./map-regions.js";
export const koreaGroups = [
  ["전국", ""],
  ["수도권", "11 28 41"],
  ["강원권", "51"],
  ["충청권", "30 36 43 44"],
  ["호남권", "29 46 52"],
  ["영남권", "26 27 31 47 48"],
  ["제주권", "50"],
  ["대구·경북", "27 47"],
  ["부산·울산·경남", "26 31 48"],
  ["광주·전남", "29 46"],
].map(([name, codes]) => ({name, ids: codes ? codes.split(" ") : []}));
export function areaName(m: KoreaMapMark) {
  const ids = koreaScope(m);
  if (m.peninsula) return "한반도";
  if (m.include) return "지역 " + m.include.length + "곳";
  if (ids.length === provinces.length) return "전국";
  const group = koreaGroups.find((g) => g.ids.length === ids.length && g.ids.every((s) => ids.includes(s)));
  if (group) return group.name;
  if (ids.length === 1) return provinces.find((p) => ids.includes(p.id))!.name;
  return "시도 " + ids.length + "곳";
}
export function changeScope(m: KoreaMapMark, ids: string[]): KoreaMapMark {
  const {province, provinces: old, view, insets, include, peninsula, districtView, ...others} = m;
  const kept = insets?.filter((q) => !ids.length || ids.includes(q.area === "jeju" ? "50" : "47"));
  return {
    ...others,
    ...(districtView && (!ids.length || ids.includes(districtView.province)) && {districtView}),
    ...(ids.length === 1 ? {province: ids[0]} : ids.length ? {provinces: ids} : {}),
    ...(kept?.length && ids.join("") !== "50" && {insets: kept}),
  };
}

export function showPeninsula(m: KoreaMapMark): KoreaMapMark {
  return {...changeScope(m, []), peninsula: {border: "none"}, boundaries: false};
}
/** Map assignments by the districts they actually cover. Never add
 * observations together when joining unrelated statistics. */
export function changeLevel(m: KoreaMapMark, level: KoreaMapMark["level"]) {
  if (level === m.level) return {map: m, conflicts: [] as string[]};
  const lookup = new Map<string, MapRegion>();
  for (const row of m.regions ?? []) for (const id of regionMembers(m.level, row.id)) lookup.set(id, row);
  const regions: MapRegion[] = [],
    conflicts: string[] = [];
  for (const area of allRegions(level)) {
    const ids = regionMembers(level, area.id);
    const old = [...new Set(ids.flatMap((id) => (lookup.has(id) ? [lookup.get(id)!] : [])))];
    if (!old.length) continue;
    const row = old[0];
    if (
      old.length === 1 &&
      ids.length === regionMembers(m.level, row.id).length &&
      ids.every((id) => lookup.get(id) === row)
    ) {
      regions.push({...row, id: area.id});
      continue;
    }
    const {fill, category, pattern} = row;
    const complete = ids.every((id) => lookup.has(id));
    const uniform = old.every((o) => o.category === category && JSON.stringify(o.pattern) === JSON.stringify(pattern));
    if (
      !complete ||
      !uniform ||
      old.some((o) => o.fill !== fill || o.value !== undefined || o.label || o.radius || o.symbolFill || o.leader)
    )
      conflicts.push(...old.map((o) => o.id));
    if (complete) {
      const sameFill = fill && old.every((o) => o.fill === fill);
      if (sameFill || (uniform && (category || pattern)))
        regions.push({
          id: area.id,
          ...(sameFill && {fill}),
          ...(uniform && category && {category}),
          ...(uniform && pattern && {pattern}),
        });
    }
  }
  const {include, ...rest} = m;
  return {map: {...rest, level, regions}, conflicts: [...new Set(conflicts)]};
}
