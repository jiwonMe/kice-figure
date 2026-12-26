import { t } from "../i18n/index.js";
import type {MapPin} from "./world-types.js";
import type {MapObject} from "./map-places.js";
import {areaRadius, type AreaScale} from "../charts/area-key.js";
import {withTextOrigin} from "../print/text-source.js";

export type PinBand = {min: number; radius: number; fill: string; label?: string};
export interface PinLegend {
  x?: number;
  y?: number;
  title?: string;
  unit?: string;
  padding?: number;
  gap?: number;
  spacing?: number;
  width?: number;
  fontSize?: number;
  strokeWidth?: number;
  frame?: boolean;
}
type Style = {strokeWidth?: number; legend?: PinLegend};
/** A band is useful when the publisher supplied a range only. Never infer a raw value from it. */
export type PinScale = Style & ({mode: "bands"; bands: PinBand[]} | ({mode: "area"; fill?: string} & AreaScale));
export type PinCircle = {radius: number; fill: string; strokeWidth: number; index?: number};
export function pinBand(scale: PinScale, p: MapPin) {
  if (scale.mode !== "bands") return;
  if (p.band !== undefined) return p.band - 1;
  if (p.value !== undefined) return scale.bands.findLastIndex((b) => p.value! >= b.min);
}
export function pinCircle(scale: PinScale | undefined, p: MapPin): PinCircle | undefined {
  if (!scale || p.area) return;
  const strokeWidth = scale.strokeWidth ?? 0.8;
  if (scale.mode === "area") {
    if (p.value === undefined) return;
    return {radius: areaRadius(scale, p.value), fill: scale.fill ?? "#bbbbbb", strokeWidth};
  }
  const index = pinBand(scale, p);
  if (index === undefined) return;
  const b = scale.bands[index];
  if (!b) return {radius: 0, strokeWidth: 0, fill: "transparent"};
  return {index, radius: b.radius, fill: b.fill, strokeWidth};
}
export function scaledPin(m: MapObject, p: MapPin): MapPin {
  const c = pinCircle(m.pinScale, p);
  if (!c) return p;
  return withTextOrigin(p, {
    ...p,
    radius: c.radius,
    strokeWidth: c.strokeWidth,
    fill: c.fill,
    symbol: c.radius ? "dot" : "none",
  });
}
export function validatePinScale(m: MapObject) {
  const s = m.pinScale;
  if (!s) return;
  if (s.mode === "area") areaRadius(s, s.referenceValue);
  if (s.mode === "bands") {
    if (!s.bands.length || s.bands.length > 9) throw Error(t('지점 기호 구간은 1~9개입니다.'));
    for (let i = 1; i < s.bands.length; i++)
      if (!(s.bands[i].min > s.bands[i - 1].min)) throw Error(t('구간 시작값은 작은 값부터 순서대로 정하세요.'));
  }
  for (const [i, p] of (m.pins ?? []).entries()) {
    if (
      p.band !== undefined &&
      (p.value !== undefined ||
        s.mode !== "bands" ||
        !Number.isInteger(p.band) ||
        p.band < 1 ||
        p.band > s.bands.length)
    )
      throw Error(t('{0}번째 지점의 값과 구간 번호 중 하나만 입력하고 구간 번호를 확인하세요.', i + 1));
    if (p.value !== undefined && !(Number.isFinite(p.value) && p.value >= 0))
      throw Error(t('{0}번째 지점의 값은 0 이상이어야 합니다.', i + 1));
    if (s.mode === "area" && p.value !== undefined) areaRadius(s, p.value);
  }
}

export function bandCaption(bands: PinBand[], i: number) {
  const b = bands[i],
    end = bands[i + 1]?.min;
  const fmt = (n: number) => n.toLocaleString("ko-KR", {maximumFractionDigits: 12});
  if (b.label !== undefined) return b.label;
  if (end === undefined) return fmt(b.min) + " 이상";
  if (!b.min) return fmt(end) + " 미만";
  return fmt(b.min) + " ~ " + fmt(end) + " 미만";
}

export function pinScaleEntries(s: PinScale) {
  const strokeWidth = s.strokeWidth ?? 0.8;
  if (s.mode === "bands")
    return s.bands
      .map(({radius, fill}, i) => ({radius, fill, strokeWidth, index: i, label: bandCaption(s.bands, i)}))
      .reverse();
  return [1, 0.25, 0.0625].map((r) => ({
    radius: areaRadius(s, s.referenceValue * r),
    fill: s.fill ?? "#bbbbbb",
    strokeWidth,
    index: undefined,
    label: String(Number((s.referenceValue * r).toPrecision(9))),
  }));
}
export function resizePinScale(scale: PinScale, pin: MapPin, dx: number, snap = false): PinScale {
  const c = pinCircle(scale, pin);
  if (!c?.radius || !dx) return scale;
  const target = Math.max(0.1, Math.round((c.radius + dx) * (snap ? 1 : 100)) / (snap ? 1 : 100));
  if (scale.mode === "bands")
    return {...scale, bands: scale.bands.map((b, i) => (i === c.index ? {...b, radius: target} : b))};
  return {
    ...scale,
    referenceRadius: Math.max(0.1, Math.round(((scale.referenceRadius * target) / c.radius) * 10000) / 10000),
  };
}
export function scalePinUnits(scale: PinScale, px: (n: number) => number) {
  scale.strokeWidth = px(scale.strokeWidth ?? 0.8);
  if (scale.mode === "area") scale.referenceRadius = px(scale.referenceRadius);
  else for (const b of scale.bands) b.radius = px(b.radius);
  const l = scale.legend;
  if (l)
    for (const key of ["x", "y", "padding", "gap", "spacing", "width", "fontSize", "strokeWidth"] as const)
      if (l[key] != null) l[key] = px(l[key]);
}
