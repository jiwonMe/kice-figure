import { t } from "../../i18n/index.js";
import {patchRows, rowsOf, withRows} from "../map-edit.js";
import type {MapObject} from "../map-places.js";
import type {MapRegion} from "../map-regions.js";
import {resolveCategory, type MapCategories, type MapCategory} from "./model.js";
import {newCategory, sampleStyle} from "./palette.js";

const clean = (rows: MapRegion[]) =>
  rows.filter((r) => Object.entries(r).some(([k, v]) => k !== "id" && v !== undefined));

/** Change membership without touching symbols, leaders or numeric values.
 * Erasing a second time can also clear a pre-existing manual colour. */
export function paintRegion(row: MapRegion, id?: string): MapRegion {
  if (id) return row.category === id ? row : {...row, category: id};
  const {category, ...base} = row;
  if (category) return base;
  if (!base.fill && !base.pattern) return row;
  const {fill, pattern, ...others} = base;
  return others;
}

export function paintRegions(
  m: MapObject,
  set: MapCategories,
  ids: string[],
  id?: string,
  districtIds: string[] = [],
): MapObject {
  if (id && !set.groups.some((g) => g.id === id)) return m;
  let changed = false;
  const assign = (row: MapRegion) => {
    const next = paintRegion(row, id);
    if (row !== next) changed = true;
    return next;
  };
  let next = ids.length ? patchRows(m, [...new Set(ids)], assign) : m;
  if (districtIds.length && next.type === "koreaMap" && next.districtView) {
    const rows = new Map(next.districtView.regions?.map((r) => [r.id, r]));
    for (const key of new Set(districtIds)) rows.set(key, assign(rows.get(key) ?? {id: key}));
    next = {...next, districtView: {...next.districtView, regions: clean([...rows.values()])}};
  }
  if (!changed) return m;
  return id ? {...next, categories: set} : next;
}
export function editCategory(set: MapCategories, id: string, patch: Partial<Omit<MapCategory, "id">>): MapCategories {
  return {...set, groups: set.groups.map((g) => (g.id === id ? {...g, ...patch} : g))};
}

export function reorderCategory(set: MapCategories, id: string, to: number): MapCategories {
  const groups = set.groups.slice(),
    from = groups.findIndex((g) => g.id === id);
  if (from < 0 || to === from || to < 0 || to >= groups.length) return set;
  const [g] = groups.splice(from, 1);
  groups.splice(to, 0, g);
  return {...set, groups};
}

/** Deleting and merging operate across hidden levels too. No dangling
 * references after changing country or showing a previously hidden inset. */
export function removeCategory(m: MapObject, id: string, merge?: string): MapObject {
  const set = m.categories;
  if (!set?.groups.some((g) => g.id === id) || id === merge || (merge && !set.groups.some((g) => g.id === merge)))
    return m;
  const groups = set.groups.filter((g) => g.id !== id);
  const next = {...m};
  if (groups.length) next.categories = {...set, groups};
  else delete next.categories;
  const change = (rows: MapRegion[]) => clean(rows.map((row) => (row.category === id ? paintRegion(row, merge) : row)));
  if (next.type === "koreaMap") {
    if (next.regions) next.regions = change(next.regions);
    if (next.districtView?.regions)
      next.districtView = {...next.districtView, regions: change(next.districtView.regions)};
  } else {
    if (next.countries) next.countries = change(next.countries);
    if (next.divisions?.regions) next.divisions = {...next.divisions, regions: change(next.divisions.regions)};
  }
  return next;
}

/** Promote existing freehand region colours to linked groups. Numeric
 * classifications without a manual override keep following their breaks. */
export function collectCategories(m: MapObject): MapObject {
  const groups = m.categories?.groups.slice() ?? [];
  const byStyle = new Map(groups.map((g) => [sampleStyle(g), g.id]));
  let count = 0;
  const rows = rowsOf(m).map((row) => {
    if (row.category || (!row.fill && !row.pattern)) return row;
    const style = {fill: row.fill ?? m.landFill ?? "#ffffff", pattern: row.pattern};
    const key = sampleStyle(style);
    let id = byStyle.get(key);
    if (!id) {
      if (groups.length >= 64) throw new Error(t('분류가 64개를 넘습니다. 비슷한 색을 먼저 합쳐 주세요.'));
      const g = newCategory(m, groups, style);
      id = g.id;
      groups.push(g);
      byStyle.set(key, id);
    }
    count++;
    return {...row, category: id};
  });
  if (!count) return m;
  return {...withRows(m, rows), categories: {...m.categories, groups}};
}

/** A manual edit on a classified area detaches just that area, keeping
 * the other visible style attributes. */
export function editRegionStyle(m: MapObject, row: MapRegion, patch: Partial<MapRegion>): MapRegion {
  if (!row.category || !("fill" in patch || "pattern" in patch)) return {...row, ...patch};
  const {category, ...visible} = resolveCategory(row, m.categories);
  return {...visible, ...patch};
}
