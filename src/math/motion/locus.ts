import {inputScale} from "./variations.js";
import type {Vec} from "../types.js";
import {length} from "../coordinates.js";
import type {Input} from "./inputs.js";

type Knot = Vec & {value: number};
export type TraceArm<P extends Vec = Vec> = {points: P[]; end: "more" | "limit" | "unknown"};
export type Locus = {arms: TraceArm<Knot>[]; zoom: number};
export type TraceRequest = {drive?: string; zoom: number};

/** Seed the inverse solve on the very branch the author can see.
 * A tangent alone is ambiguous at extrema and across large turns. */
export function alongLocus(locus: Locus, p: Vec) {
  let best = 12 / locus.zoom;
  let value: number | undefined;
  for (const {points} of locus.arms)
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const x = b.x - a.x,
        y = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1)));
      const dist = Math.hypot(p.x - a.x - t * x, p.y - a.y - t * y);
      if (dist >= best) continue;
      best = dist;
      value = a.value + (b.value - a.value) * t;
    }
  return value;
}

/** Walk out from a selected construction along its independent input.
 * Screen-space steps keep the overlay short even at high zoom. This
 * read-only probe stays on the current branch. It never joins the two
 * sides of an undefined intersection or draws through a reversal. */
export function traceLocus(input: Input, zoom: number, probe: (v: number) => Vec | undefined): Locus | undefined {
  const origin = probe(input.value);
  if (!origin || !(zoom > 0)) return;
  const walk = (sign: number, start: Vec): TraceArm<Knot> => {
    const points = [{...start, value: input.value}];
    let here = input.value;
    let step = 0.003 * inputScale(input, here);
    const initial = step;
    const limit = sign > 0 ? (input.hi ?? Infinity) : (input.lo ?? -Infinity);
    let covered = 0;
    let lastStep = 0;
    let ceiling = Infinity;
    let reversing = false;
    for (let i = 0; i < 20; i++) {
      const remaining = (limit - here) * sign;
      if (remaining <= 0) return {points, end: "limit"};
      const span = Math.min(step, remaining);
      const value = span === remaining ? limit : here + sign * span;
      if (value === here) break;
      const next = probe(value);
      const p = points.at(-1)!;
      const dist = next ? length(p, next) * zoom : Infinity;
      if (!next || !Number.isFinite(dist) || dist > 20) {
        ceiling = span;
        step = span * (Number.isFinite(dist) ? 10 / dist : 0.35);
        if (step < 1e-8 * initial) break;
        continue;
      }
      // A slowly moving point may suddenly jump across a pole or an
      // interval without real roots even when both endpoints look close.
      // Subdivide large parameter changes until the midpoint agrees.
      if (span > 0.25 * Math.max(1, Math.abs(here)) || (lastStep && span > lastStep * 4 && dist > 4)) {
        const mid = probe(here + (sign * span) / 2);
        if (
          !mid ||
          Math.hypot(mid.x - (p.x + next.x) / 2, mid.y - (p.y + next.y) / 2) * zoom > Math.max(0.45, 0.24 * dist)
        ) {
          ceiling = span;
          step = span / 2;
          continue;
        }
      }
      // Near an asymptote the input may grow without making visible
      // progress. Do not offer an invisible tail as a clickable target.
      if (covered > 5 && lastStep && span > lastStep * 2 && dist < 0.55 && span < remaining) break;
      if (dist < 0.02 && span === remaining) return {points, end: "limit"};
      // Near a flat extremum, repeatedly multiplying and then dividing
      // the trial step can alternate across the same bend indefinitely.
      // Bracket the first usable span instead of overshooting it again.
      if (
        dist < 0.3 &&
        span < remaining &&
        !lastStep &&
        span < 100 * initial &&
        (dist < 0.02 || !Number.isFinite(ceiling))
      ) {
        step = Math.min((span + ceiling) / 2, span * Math.min(10, 9 / Math.max(dist, 0.01)));
        continue;
      }
      const before = points.at(-2);
      if (before) {
        const dot = (p.x - before.x) * (next.x - p.x) + (p.y - before.y) * (next.y - p.y);
        if (dot < 0) reversing = true;
        if (dist < 0.02 && !reversing) break;
        if (dot < 0 || dist < 0.02) {
          // A projection can turn back on itself, e.g. at the minimum
          // of a parabola. Approach it from this side, never extrapolate.
          if (span < lastStep * 0.04 || dist < 0.02) return {points, end: "limit"};
          step = span * 0.35;
          continue;
        }
      }
      if (dist < 0.02) break;
      points.push({...next, value});
      here = value;
      lastStep = span;
      ceiling = Infinity;
      covered += dist;
      if (span === remaining) return {points, end: "limit"};
      if (covered >= 84) return {points, end: "more"};
      step = span * Math.min(6, 10 / dist);
      // Bound travel on periodic and degenerate parameters too.
      if (input.circular && Math.abs(here - input.value) + step >= 0.5) break;
    }
    return {points, end: "unknown"};
  };
  const arms = [walk(-1, origin), walk(1, origin)].filter((arm) => arm.points.length > 1);
  if (!arms.length) return;
  return {arms, zoom};
}
