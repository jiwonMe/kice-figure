import { t as tr } from "../i18n/index.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {xy} from "../graphics/projected.js";

/** A discontinuity in data units. The split position is measured from the minimum. */
export type BreakInterval = {low: number; high: number};
export type AxisCut = BreakInterval & {at: number};
export type WaveStyle = {gap?: number; wavelength?: number; amplitude?: number; strokeWidth?: number};
export class AxisBreakError extends RangeError {}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const compact = (v: number) => Number(v.toPrecision(11));

export function axisRange(min: number, max: number, range: number, baseline?: number, cut?: AxisCut) {
  if (!(max > min && range > 0)) throw RangeError(tr('수치축의 최댓값이 최솟값보다 커야 합니다.'));
  const base = baseline ?? clamp(0, min, max);
  if (base < min || base > max) throw RangeError(tr('기준값을 수치축 범위 안에 놓으세요.'));
  if (cut && !(cut.at > 0 && cut.at < 1 && min < cut.low && cut.low < cut.high && cut.high < max))
    throw new AxisBreakError(tr('생략하는 구간을 수치축 안에 놓으세요.'));
  const omitted = (value: number) => !!cut && value > cut.low && value < cut.high;
  const split = (cut?.at ?? 0.5) * range;
  const level = (v: number) =>
    !cut
      ? (range * (v - min)) / (max - min)
      : v <= cut.low
        ? (split * (v - min)) / (cut.low - min)
        : v >= cut.high
          ? split + ((range - split) * (v - cut.high)) / (max - cut.high)
          : split;
  const invert = (height: number, high = false) => {
    const t = clamp(height, 0, range);
    if (!cut) return compact(min + ((max - min) * t) / range);
    if (t === split) return high ? cut.high : cut.low;
    return t < split
      ? Math.min(cut.low, compact(min + ((cut.low - min) * t) / split))
      : Math.max(cut.high, compact(cut.high + ((max - cut.high) * (t - split)) / (range - split)));
  };
  return {min, max, range, base, omitted, split, level, invert};
}

export function suggestBreak(min: number, max: number, data: readonly number[]) {
  const values = [min, max, ...data].sort((a, b) => a - b);
  let a = min,
    b = min;
  for (let i = 1; i < values.length; i++)
    if (values[i] - values[i - 1] > b - a) {
      a = values[i - 1];
      b = values[i];
    }
  const low = compact(a + (b - a) * 0.2),
    high = compact(b - (b - a) * 0.2);
  return {low, high, at: clamp((low - min) / (low - min + max - high), 0.18, 0.82)};
}

/** A pair of identical waves with a white knockout. Draw the marks only at
 * the axis and the columns they intersect, or across the whole panel. */
export function cutBand(
  a: number,
  b: number,
  at: number,
  q: WaveStyle,
  fs: number,
  p: (u: number, v: number) => Point,
) {
  const gap = q.gap ?? fs * 0.2,
    amplitude = q.amplitude ?? fs * 0.12,
    wavelength = q.wavelength ?? fs * 1.85;
  const steps = clamp(Math.ceil((2 * (b - a)) / wavelength), 1, 512);
  const start = a,
    k = (b - a) / steps;
  const point = (i: number, h: number) => xy(p(start + k * i, at + h));
  const trace = (offset: number, reverse = false) => {
    let d = point(reverse ? steps : 0, offset);
    for (let n = 0; n < steps; n++) {
      const i = reverse ? steps - 1 - n : n,
        y = offset + ((i % 2 ? 1 : -1) * 4 * amplitude) / 3;
      d +=
        "C" +
        point(i + (reverse ? 2 : 1) / 3, y) +
        " " +
        point(i + (reverse ? 1 : 2) / 3, y) +
        " " +
        point(i + (reverse ? 0 : 1), offset);
    }
    return d;
  };
  const high = trace(gap / 2),
    low = trace(-gap / 2);
  return {start: a, end: b, mask: "M" + high + "L" + trace(-gap / 2, true) + "Z", d: "M" + high + "M" + low};
}
