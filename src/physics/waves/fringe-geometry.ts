import type {LinearGradient} from "vega";
import type {FringeStrip, FringePatternMark} from "./fringe-types.js";

export function fringeLayout(m: FringeStrip, vertical = false, x = 0, y = 0) {
  const {period, width, height, phase = 0} = m;
  const length = vertical ? height : width,
    span = vertical ? width : height;
  const center = {x: x + width / 2, y: y + height / 2};
  const point = (at: number, offset = 0) => {
    const along = phase + at * period;
    return {x: center.x + (vertical ? offset : along), y: center.y + (vertical ? along : offset)};
  };
  const measure = m.measure;
  const dimension =
    measure &&
    (() => {
      const {baseline, start, cycles = 1, extension = period * 0.17, clearance = period * 0.17} = measure;
      const sign = baseline < 0 ? -1 : 1;
      const cross = span / 2 + clearance;
      const end = start + cycles;
      return {
        a: point(start, baseline),
        b: point(end, baseline),
        mid: point((start + end) / 2, baseline),
        lines: [start, end].map((at) => ({a: point(at, cross * sign), b: point(at, baseline + sign * extension)})),
      };
    })();
  return {point, length, span, center, dimension, origin: point(0)};
}

export function sampleLayout(m: FringePatternMark) {
  const layout = fringeLayout(m, m.vertical);
  if (new Set(m.samples?.map((s) => s.id)).size !== (m.samples?.length ?? 0))
    throw new TypeError("Duplicate fringe sample");
  return {...layout, samples: (m.samples ?? []).map((sample) => ({sample, p: layout.point(sample.at, sample.offset)}))};
}

export function brightness(m: FringeStrip, cycles: number) {
  const {dark = 48, light = 242, profile = "soft"} = m;
  const d = 2 * Math.abs(cycles - Math.round(cycles));
  const u =
    profile === "cosine"
      ? (Math.cos(d * Math.PI) + 1) / 2
      : profile === "linear"
        ? 1 - d
        : Math.max(0, 1 - 1.22 * d * d);
  return Math.round(dark + (light - dark) * u);
}
export function fringeGradient(m: FringeStrip, vertical = false): LinearGradient {
  const {length} = fringeLayout(m, vertical);
  const {period, phase = 0} = m;
  if (length / period > 256) throw new RangeError("Too many fringes");
  const start = (-length / 2 - phase) / period;
  const stops: LinearGradient["stops"] = [];
  function sample(offset: number) {
    const n = brightness(m, start + (length * offset) / period);
    stops.push({offset, color: "rgb(" + [n, n, n] + ")"});
  }
  sample(0);
  // Include extrema even when the strip starts midway through a fringe.
  const count = m.profile === "linear" ? 2 : 32;
  const step = period / (length * count);
  const first = (Math.floor(start * count) + 1 - start * count) * step;
  for (let i = 0; i <= Math.ceil((length * count) / period); i++) {
    const position = first + i * step;
    if (position > 1e-8 && position < 1 - 1e-8) sample(position);
  }
  sample(1);
  return {gradient: "linear", x1: 0, y1: 0, x2: vertical ? 0 : 1, y2: vertical ? 1 : 0, stops};
}
