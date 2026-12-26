import { t } from "../../i18n/index.js";
import type {MapObject} from "../map-places.js";

export type WindRose = {
  /** Clockwise from north. Frequencies are not normalized; calm observations may be omitted. */
  values: number[];
  radius?: number;
  /** Printed offset from the station in map coordinates. */
  dx?: number;
  dy?: number;
};
export type WindLegend = {
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
  fontSize?: number;
  label?: string;
  sample?: "line" | "fill";
  opening?: "east" | "west";
  frameWidth?: number;
};
export type WindStyle = {
  /** Radius at the last reference circle. Larger observations may extend past it. */
  radius: number;
  step?: number;
  rings?: number;
  zero?: number;
  strokeWidth?: number;
  fill?: string;
  legend?: WindLegend;
};
export const directions = [
  "북",
  "북북동",
  "북동",
  "동북동",
  "동",
  "동남동",
  "남동",
  "남남동",
  "남",
  "남남서",
  "남서",
  "서남서",
  "서",
  "서북서",
  "북서",
  "북북서",
];
export const compass = (n: number) => directions.filter((_, i) => i % (16 / n) === 0);
export const windCaption = "풍향별\n관측 횟수의\n백분율(%)";
export const windStep = (s: WindStyle) => s.step ?? 10;
export const windRings = (s: WindStyle) => s.rings ?? 2;
export const windZero = (s: WindStyle) => s.zero ?? 1 / (windRings(s) + 1);
export const windStroke = (s: WindStyle) => s.strokeWidth ?? s.radius * 0.032;
export function validateWind(m: MapObject) {
  const s = m.windStyle;
  if (
    s &&
    (!(s.radius > 0) ||
      !(windStep(s) > 0) ||
      !Number.isInteger(windRings(s)) ||
      windRings(s) < 1 ||
      windRings(s) > 5 ||
      !(windZero(s) >= 0 && windZero(s) <= 0.8))
  )
    throw Error(t('풍향도 반경과 눈금 간격은 양수, 기준원은 1~5개, 중심 공백은 0~80%로 입력하세요.'));
  for (const pin of m.pins ?? []) {
    const p = pin.windRose;
    if (!p) continue;
    if (!s) throw Error(t('풍향도가 있는 지도에는 공통 눈금 windStyle이 필요합니다.'));
    if (![8, 16].includes(p.values.length) || p.values.some((v) => !Number.isFinite(v) || v < 0 || v > 100))
      throw Error(t('풍향별 관측 비율은 북쪽부터 시계 방향으로 8개 또는 16개, 각각 0~100%를 입력하세요.'));
  }
}
export function scaleWind(m: MapObject, px: (v: number) => number) {
  const s = m.windStyle;
  if (!s) return;
  if (s.strokeWidth != null) s.strokeWidth = px(s.strokeWidth);
  s.radius = px(s.radius);
  const l = s.legend;
  if (l)
    for (const k of ["x", "y", "width", "height", "radius", "fontSize", "frameWidth"] as const)
      if (l[k] != null) l[k] = px(l[k]!);
  for (const p of m.pins ?? [])
    if (p.windRose)
      for (const k of ["radius", "dx", "dy"] as const) if (p.windRose[k] != null) p.windRose[k] = px(p.windRose[k]!);
}
