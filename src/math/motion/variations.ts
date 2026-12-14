import type {Input} from "./inputs.js";

/** Stay inside the slider, even if values are very close or far from zero.
 * A single infinitesimal misses stationary inflections (a³ at a=0) and
 * higher-order extrema. Try a wider secant only if both local probes fail.
 * Callers stop as soon as the coordinate change clears solver noise. */
export function inputScale(q: Input, v: number) {
  const width = (q.hi ?? Infinity) - (q.lo ?? -Infinity);
  return Math.min(Math.max(1, Math.abs(v)), width * 10);
}

export function* variations(q: Input, v: number, fraction: number) {
  const scale = inputScale(q, v);
  const lo = q.lo ?? -Infinity,
    hi = q.hi ?? Infinity;
  let up = v,
    down = v;
  for (const h of [fraction * scale, 0.05 * scale]) {
    const a = Math.min(hi, v + h),
      b = Math.max(lo, v - h);
    if (a > up && a - v >= h * 0.1) yield (up = a);
    if (b < down && v - b >= h * 0.1) yield (down = b);
  }
}
