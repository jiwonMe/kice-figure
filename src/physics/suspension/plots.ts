import {excitation, sampleRate, transfer, type Experiment} from "./model.js";
import {duration, maxHz, type Suspension, type SuspensionLabMark} from "./types.js";

export interface Curve {
  label: string;
  unit: string;
  values: Float64Array;
  reference?: Float64Array;
  lo: number;
  hi: number;
  rate: number;
  clipped: boolean;
}
export type Domain = {start: number; end: number; ticks: number[]};

function ceiling(n: number) {
  if (n < 1e-8) return 1;
  const factor = 10 ** Math.floor(Math.log10(n));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => x * factor >= n)! * factor;
}

export function curves(m: SuspensionLabMark, {current, reference}: Experiment): Curve[] {
  const time = m.view === "time";
  function series(label: string, unit: string, values: Float64Array, baseline?: Float64Array) {
    let peak = 0;
    for (const data of [values, baseline]) {
      if (data) for (const v of data) peak = Math.max(peak, Math.abs(v));
    }
    // The response at an undamped resonance is unbounded. Show the flanks
    // of the peak and leave the out-of-range part of the curve open.
    const clipped = !time && peak > 20;
    const hi = clipped ? 20 : ceiling(peak);
    return {label, unit, values, reference: baseline, lo: time ? -hi : 0, hi, rate: time ? sampleRate : 100, clipped};
  }
  if (time) return [
    series("차체 가속도", "m/s²", current.acceleration, reference?.acceleration),
    series("상대 변위", "mm", current.stroke, reference?.stroke),
  ];
  const gains = (v: Suspension, key: "body" | "relative") =>
    Float64Array.from({length: maxHz * 100 + 1}, (_, i) => transfer(v, i / 100)[key]);
  return [
    series("차체 전달률", "", gains(m, "body"), reference && gains(m.reference, "body")),
    series("상대 변위비", "", gains(m, "relative"), reference && gains(m.reference, "relative")),
  ];
}

export function domain(m: SuspensionLabMark, detail = false): Domain {
  if (m.view === "frequency") return {start: 0, end: maxHz, ticks: [0, 2, 4, 6, 8, 10]};
  const {start, end} = excitation(m);
  if (detail && start < duration) {
    const from = Math.min(duration - 2, Math.max(0, Math.floor((start - 0.18) * 4) / 4));
    const until = m.road === "wave" ? start + 2 : end;
    const span = Math.min(duration - from, Math.max(2, Math.ceil((until + 1 - from) * 2) / 2));
    return {start: from, end: from + span, ticks: Array.from({length: 5}, (_, i) => +(from + i * span / 4).toFixed(3))};
  }
  return {start: 0, end: duration, ticks: [0, 2, 4, 6, 8]};
}
export const fractionX = (d: Domain, x: number) => (x - d.start) / (d.end - d.start);
export const fractionY = (c: Curve, y: number) => (c.hi - y) / (c.hi - c.lo);

/** Retain the low and high samples in *time order* per display column.
 * A narrow impulse between two regular screen samples must not disappear. */
export function curvePath(c: Curve, d: Domain, width: number, height: number, reference = false) {
  const values = reference ? c.reference : c.values;
  if (!values) return "";
  const rate = c.rate;
  const start = Math.round(d.start * rate), end = Math.round(d.end * rate);
  const step = Math.max(1, Math.ceil((end - start) / width));
  let path = "", last = -1, move = true;
  function emit(i: number) {
    if (i === last) return;
    last = i;
    if (values![i] > c.hi) {
      move = true;
      return;
    }
    const x = width * (i - start) / (end - start);
    const y = height * fractionY(c, values![i]);
    path += (move ? "M" : "L") + +x.toFixed(3) + "," + +y.toFixed(3);
    move = false;
  }
  emit(start);
  for (let a = start; a < end; a += step) {
    let low = a, high = a;
    for (let i = a + 1; i < Math.min(end, a + step); i++) {
      if (values[i] < values[low]) low = i;
      if (values[i] > values[high]) high = i;
    }
    emit(Math.min(low, high));
    emit(Math.max(low, high));
  }
  emit(end);
  return path;
}
