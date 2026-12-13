import {compact, clamp} from "./column-geometry.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
export interface NumericAxis {
  min?: number;
  max: number;
  /** Major labels are spaced in data units, with optional unlabelled subdivisions. */
  step?: number;
  subdivisions?: number;
  /** Major label alignment in subdivisions, measured from the lower limit. */
  labelOffset?: number;
  /** Replace a printed tick label without changing data or scale. */
  labels?: Record<string, string>;
  tickLength?: number;
  labelGap?: number;
  /** Lift the first label to clear the horizontal unit. */
  minLabelInset?: number;
  hideZero?: boolean;
  hidden?: boolean;
  title?: OffsetLabel;
}

export function numericScale(axis: NumericAxis, extent: number, direction: 1 | -1 = 1) {
  const {min = 0, max} = axis;
  if (!(max > min && extent > 0 && Number.isFinite(extent) && Number.isFinite(max - min)))
    throw RangeError("축 최댓값은 최솟값보다 커야 합니다.");
  const step = axis.step ?? (max - min) / 5;
  const s = axis.subdivisions ?? 1;
  const interval = step / s;
  if (!(interval > 0 && (max - min) / interval < 512)) throw RangeError("눈금이 너무 많습니다. 간격을 늘려 주세요.");
  const position = (value: number) => (value === min ? 0 : (direction * extent * (value - min)) / (max - min));
  const invert = (px: number) => compact(min + (direction * px * (max - min)) / extent);
  const ticks: {value: number; position: number; major: boolean; label: string}[] = [];
  for (let i = 0; i <= Math.floor((max - min) / interval + 1e-8); i++) {
    const value = compact(min + i * interval);
    const normalized = Math.abs(value) < 1e-10 * step ? 0 : value;
    const major = i % s === (axis.labelOffset ?? 0) % s;
    ticks.push({
      value: normalized,
      position: position(normalized),
      major,
      label:
        major && (!axis.hideZero || normalized !== 0)
          ? (axis.labels?.[String(normalized)] ?? String(normalized).replace("-", "−"))
          : "",
    });
  }
  return {min, max, step, interval, base: clamp(0, min, max), position, invert, ticks};
}

export function niceStep(span: number) {
  const order = 10 ** Math.floor(Math.log10(span / 5));
  const n = span / (5 * order);
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * order;
}
