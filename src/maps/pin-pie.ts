import { t } from "../i18n/index.js";
import type {InkPattern} from "../drawing/pattern-motifs.js";
import type {MapObject} from "./map-places.js";

/** Shared category order and print styles. Values belong to the individual
 * sites. A missing chart and an observed zero within one have distinct meanings. */
export type PieSeries = {text: string; fill: string; pattern?: InkPattern};
export type PieStyle = {
  series: PieSeries[];
  radius: number;
  /** Hole as a fraction of the outer radius. Zero gives a solid pie. */
  hole?: number;
  fontSize?: number;
  strokeWidth?: number;
  display?: "percent" | "value" | "none";
  decimals?: number;
  legend?: {x: number; y: number; fontSize?: number; spacing?: number};
};
export type PinSlice = {
  value: number;
  /** Override only the printed caption. Values still determine all angles. */
  text?: string;
  dx?: number;
  dy?: number;
  at?: number;
  depth?: number;
  leader?: boolean;
  elbow?: number;
};
export type PinPie = {
  dx: number;
  dy: number;
  start?: number;
  radius?: number;
  center?: {text: string; fontSize?: number; leading?: number};
  slices: PinSlice[];
};
export function validatePies(m: MapObject) {
  const s = m.pieStyle;
  if (s) {
    if (s.series.length < 2 || s.series.length > 10) throw Error(t('원그래프의 항목 수는 2~10개입니다.'));
    if (!(s.radius > 0 && (s.hole ?? 0) >= 0 && (s.hole ?? 0) <= 0.85))
      throw Error(t('지점 원그래프의 크기와 안쪽 비율을 확인하세요.'));
  }
  for (const [i, p] of (m.pins ?? []).entries()) {
    if (!p.pie) continue;
    if (!s || s.series.length !== p.pie.slices.length)
      throw Error(t('{0}번째 지점의 원그래프와 범례의 항목 수가 다릅니다.', i + 1));
    const total = p.pie.slices.reduce((sum, q) => sum + q.value, 0);
    if (!(total > 0 && Number.isFinite(total)) || p.pie.slices.some((q) => q.value < 0))
      throw Error(t('{0}번째 원그래프에는 양수인 항목이 하나 이상 필요합니다. 음수는 사용할 수 없습니다.', i + 1));
  }
}

export const pieFont = (s: PieStyle) => s.fontSize ?? s.radius * 0.214;
export const pieStroke = (s: PieStyle) => s.strokeWidth ?? s.radius * 0.013;
export const pieHole = (s: PieStyle) => s.hole ?? 0.37;

/** A print-space resize must not rescale a measurement, a label's angular
 * position or the geographic anchor. */
export function scalePies(m: MapObject, px: (n: number) => number) {
  const s = m.pieStyle;
  if (!s) return;
  s.radius = px(s.radius);
  if (s.fontSize !== undefined) s.fontSize = px(s.fontSize);
  if (s.strokeWidth !== undefined) s.strokeWidth = px(s.strokeWidth);
  if (s.legend)
    for (const k of ["x", "y", "fontSize", "spacing"] as const) if (s.legend[k] != null) s.legend[k] = px(s.legend[k]);
  for (const series of s.series)
    if (series.pattern) {
      const pattern = {...series.pattern};
      pattern.size ??= 1;
      for (const k of ["spacing", "pitch", "size", "length", "phase", "offset"] as const)
        if (pattern[k] != null) pattern[k] = px(pattern[k]);
      series.pattern = pattern;
    }
  for (const pin of m.pins ?? []) {
    const p = pin.pie;
    if (!p) continue;
    p.dx = px(p.dx);
    p.dy = px(p.dy);
    if (p.radius != null) p.radius = px(p.radius);
    if (p.center)
      for (const k of ["fontSize", "leading"] as const) if (p.center[k] != null) p.center[k] = px(p.center[k]);
    for (const v of p.slices) for (const k of ["dx", "dy", "elbow"] as const) if (v[k] != null) v[k] = px(v[k]);
  }
}
