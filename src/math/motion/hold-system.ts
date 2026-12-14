import type {Input} from "./inputs.js";
import {inputScale} from "./variations.js";

export type Sample = (values: number[]) => number[] | undefined;
const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);
const norm = (a: number[]) => Math.hypot(...a);
const add = (a: number[], b: number[], factor = 1) => a.map((v, i) => v + factor * b[i]);

/** Coordinates are [moving X, moving Y, held 1 X, held 1 Y, ...].
 * Linearize the actual ClassGeo construction. A held midpoint is NOT
 * two frozen endpoints. Its two derivatives allow equal and opposite
 * changes in those endpoints. */
export function holdSystem(
  inputs: Input[],
  values: number[],
  point: number[],
  sample: Sample,
  frozen = new Set<number>(),
) {
  const cols = inputs.map((q, j) => {
    const v = values[j];
    if (!frozen.has(j)) {
      // A centred difference avoids inventing a second axis at a tangency.
      // Use an inward difference on a parameter bound or a clipped domain.
      for (const size of [1e-5, 0.002]) {
        const h = size * inputScale(q, v);
        const up = Math.min(v + h, q.hi ?? Infinity),
          down = Math.max(v - h, q.lo ?? -Infinity);
        const a = up > v ? sample(values.with(j, up)) : undefined;
        const b = down < v ? sample(values.with(j, down)) : undefined;
        if (!a && !b) continue;
        const width = (a ? up : v) - (b ? down : v);
        const col = add(a ?? point, b ?? point, -1);
        if (norm(col) > 1e-7) return col.map((n) => n / width);
        if (size > 0.001 && a && norm(add(a, point, -1)) > 1e-6) {
          // A stationary even power can depart to just one side. A
          // finite secant seeds the trial; the actual positions of the
          // held points still have to agree after the full solve.
          return add(a, point, -1).map((n) => n / (up - v));
        }
      }
    }
    return point.map(() => 0);
  });
  // Normalize the columns in print space. Angles, coordinates and ratios
  // can differ by orders of magnitude in their native units.
  const scale = cols.map((c, j) => 1 / Math.max(norm(c), 0.5 / inputScale(inputs[j], values[j])));
  const rows = point.map((_, i) => cols.map((c, j) => c[i] * scale[j]));

  function projected(fixed: number[], stopped: Set<number>) {
    const base: number[][] = [];
    let correction = values.map(() => 0);
    function project(v: number[]) {
      let out = v;
      for (const unit of base) out = add(out, unit, -dot(out, unit));
      return out;
    }
    for (const i of stopped) base.push(values.map((_, j) => Number(i === j)));
    for (const [i, row] of rows.slice(2).entries()) {
      // Twice modified Gram-Schmidt also handles redundant references
      // (e.g. holding a midpoint and both its endpoints).
      const residual = project(project(row));
      const length = norm(residual);
      if (length <= 2e-6) continue;
      const unit = residual.map((n) => n / length);
      correction = add(correction, unit, (fixed[i] - dot(row, correction)) / length);
      base.push(unit);
    }
    const x = project(rows[0]),
      y = project(rows[1]);
    return {x, y, correction};
  }
  const {x, y} = projected(
    point.slice(2).map(() => 0),
    new Set(),
  );
  const a = dot(x, x),
    b = dot(y, y),
    c = dot(x, y);
  const major = Math.max(a, b);
  const rank = major < 1e-9 ? 0 : a * b - c * c < major * major * 1e-8 ? 1 : 2;
  const vector = a >= b ? [a, c] : [c, b];
  const axis = rank === 1 ? {x: vector[0] / norm(vector), y: vector[1] / norm(vector)} : null;

  // First correct any nonlinear deviation of the references. The pointer
  // can spend only the remaining degrees of freedom. Never trade a drift
  // of a reference for a better match to an unreachable pointer position.
  function step(fixed: number[], move?: [number | undefined, number | undefined]) {
    const stopped = new Set<number>();
    for (;;) {
      const {x, y, correction} = projected(fixed, stopped);
      let d = correction;
      if (move) {
        const u = move[0] == null ? x.map(() => 0) : x;
        const v = move[1] == null ? y.map(() => 0) : y;
        const a = dot(u, u),
          b = dot(v, v),
          c = dot(u, v);
        const du = move[0] == null ? 0 : move[0] - dot(rows[0], correction);
        const dv = move[1] == null ? 0 : move[1] - dot(rows[1], correction);
        const damp = Math.max(1e-8, (a + b) * 1e-6);
        const det = (a + damp) * (b + damp) - c * c;
        d = add(add(correction, u, ((b + damp) * du - c * dv) / det), v, ((a + damp) * dv - c * du) / det);
      }
      const delta = d.map((n, i) => n * scale[i]);
      const n = stopped.size;
      for (const [i, q] of inputs.entries()) {
        if (
          (values[i] <= (q.lo ?? -Infinity) + 1e-12 && delta[i] < -1e-10) ||
          (values[i] >= (q.hi ?? Infinity) - 1e-12 && delta[i] > 1e-10)
        )
          stopped.add(i);
      }
      if (n === stopped.size) return delta;
    }
  }
  return {rank, axis, step};
}
