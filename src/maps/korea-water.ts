import { t } from "../i18n/index.js";
import type {Mark} from "vega";
import type {MultiPolygon} from "geojson";
import {mapPath} from "./map-path.js";
import {decodeLine} from "./atlas-code.js";
import {riverShapes} from "./korea-river-store.js";
import {riverById} from "./korea-river-index.js";
import type {KoreaMapMark} from "./korea-map.js";
import type {koreaLayout} from "./korea-geography.js";

export const riverAttribution = "기후에너지환경부 하천정보관리 하천 공간정보(2026-09-14), 하천 경계를 단순화한 개략도";
const decoded = new Map<string, MultiPolygon>();
export function waterway(id: string) {
  if (!riverById.has(id)) throw Error(t('하천 코드를 확인하세요. {0}', id));
  let geometry = decoded.get(id);
  if (!geometry) {
    const shape = riverShapes(id);
    if (!shape) throw Error(t('하천 경계가 없습니다. {0}', id));
    geometry = {type: "MultiPolygon", coordinates: shape.map((poly) => poly.map((code) => decodeLine(code, 0.5)))};
    decoded.set(id, geometry);
  }
  return geometry;
}
type View = ReturnType<typeof koreaLayout>;
const cache = new WeakMap<View, Map<string, string>>();
const val = <T>(value: T) => ({value});

/** River polygons are clipped to the visible administrative units. They
 * deliberately sit above shared district lines and below the title and pins. */
export function koreaRiverMarks(m: KoreaMapMark, view: View): Mark[] {
  const opt = m.rivers;
  if (!opt) return [];
  const result: Mark[] = [];
  const cacheForMap = cache.get(view) ?? new Map<string, string>();
  cache.set(view, cacheForMap);
  const fill = opt.fill ?? "#ffffff",
    stroke = opt.stroke ?? "#252525";
  const weight = opt.strokeWidth ?? 0.72;
  for (const id of opt.ids) if (!riverById.has(id)) throw Error(t('하천 코드를 확인하세요. {0}', id));
  for (const [zone, layer] of view.waterLayers.entries()) {
    const path = mapPath(layer.transform, m.detail ?? 0.07);
    const marks: Mark[] = [];
    for (const id of opt.ids) {
      const river = riverById.get(id)!;
      if (!river.districts.some((d) => layer.districts.has(d))) continue;
      const key = zone + "-" + id;
      let d = cacheForMap.get(key);
      if (d === undefined) {
        d = path(waterway(id)) ?? "";
        cacheForMap.set(key, d);
      }
      if (d)
        marks.push({
          type: "path",
          description: m.symbolDescriptions ? "하천" : river.name,
          encode: {
            update: {
              path: val(d),
              stroke: val(stroke),
              strokeWidth: val(weight),
              fill: val(fill),
              strokeJoin: val("round" as const),
              strokeCap: val("round" as const),
              ...(opt.dash?.length && {strokeDash: val(opt.dash)}),
            },
          },
        });
    }
    if (marks.length)
      result.push({
        type: "group",
        description: riverAttribution,
        clip: {path: {signal: JSON.stringify(layer.clip)}},
        marks,
      });
  }
  return result;
}
