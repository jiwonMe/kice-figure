import {fitTerrain} from "../earth/isoline/fit.js";
import {developField} from "../earth/isoline/open.js";
import {namedTerrain, terrainSources} from "../earth/isoline/terrain.js";
import {readAddress} from "../workspace/sheet.js";
import type {FigureSpec} from "../types.js";
import type {IsolineMapMark as Field} from "../earth/isoline/types.js";
import type {PresetFactory} from "./patch.js";

export function availableTerrain(task: string, bases?: Map<string, FigureSpec>) {
  const named = namedTerrain(task);
  if (!bases || (!named.length && !/지형도|등고선|표고|분지|함몰지/.test(task))) return [];
  return (named.length ? named : terrainSources).filter((s) => {
    const m = bases.get(s.file)?.marks?.[s.index];
    return m?.type === "isolineMap" && m.grid?.geo;
  });
}
/** Only an already-retrieved exam may supply a named DEM. No remote
 * lookup, private file read or generated elevation samples at patch time. */
export function terrainFactory(create: PresetFactory, bases?: Map<string, FigureSpec>): PresetFactory {
  return (key, at, page) => {
    if (!key.startsWith("terrain.")) return create(key, at, page);
    const ref = terrainSources.find((s) => s.key === key);
    const source = ref && bases?.get(ref.file)?.marks?.[ref.index];
    if (!source || source.type !== "isolineMap" || !source.grid?.geo) return;
    const frame = create("emptyField", at, page) as Field | undefined;
    if (frame?.type !== "isolineMap") return;
    return developField({...fitTerrain(frame, source), name: source.name ?? ref.label});
  };
}

export function denseField(m: Field) {
  const v = m.grid?.values;
  return !!v && (!!m.grid?.geo || v.length * (v[0]?.length ?? 0) > 256);
}

/** Drop the large numerical arrays before generic truncation runs. The
 * printable sites, comparison rings and labels retain their real indices.
 * Actual selected contour paths are supplied separately by operationGuide. */
export function describeSurvey(m: Field) {
  if (!denseField(m)) return m;
  const {lines, grid, ...rest} = m;
  const {values, geo, ...rules} = grid!;
  let min = Infinity,
    max = -Infinity;
  for (const row of values)
    for (const v of row) {
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
  return {
    ...rest,
    grid: {
      ...rules,
      ...(geo && {geo: {west: geo.west, east: geo.east, north: geo.north, south: geo.south, source: geo.source}}),
      values:
        "[retained locally: " +
        values.length +
        " rows x " +
        values[0].length +
        " columns, min " +
        min +
        ", max " +
        max +
        "]",
    },
    lines: "[" + lines.length + " local contours, geometry omitted]",
  };
}

export function surveyTargets(m: Field, task: string) {
  const cells = new Map<string, number>();
  if (!m.grid || !/(?:관측|셀|격자|표고|[a-z]+\d+\s*(?:을|를|값))/i.test(task)) return cells;
  for (const match of task.matchAll(/(?<![\da-z])([a-z]{1,5}[1-9]\d{0,5})(?![a-z0-9])/gi)) {
    const p = readAddress(match[1]);
    if (!p) continue;
    const v = m.grid.values[p.row]?.[p.col];
    if (v != null) cells.set("grid/values/" + p.row + "/" + p.col, v);
    if (cells.size >= 12) break;
  }
  return cells;
}
