import type {Input} from "./inputs.js";

const norm2 = (xs: number[]) => xs.reduce((sum, x) => sum + x * x, 0);
const subtract = (a: number[], b: number[]) => a.map((v, i) => v - b[i]);
const bounded = (x: number, p: Input) => Math.min(p.hi ?? Infinity, Math.max(p.lo ?? -Infinity, x));

/** A damped least-squares step. Columns are the actual changes in the
 * projected coordinates of selected points when a source input changes.
 * Damping chooses the minimum displacement if e.g. two free endpoints
 * can move a midpoint, and discards unreachable normal motion. */
function leastSquares(columns: number[][], target: number[]) {
  const inner = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
  const n = columns.length;
  const lambda = Math.max(1e-12, ...columns.map((v) => norm2(v) * 0.00025));
  const a = columns.map((v, i) => [...columns.map((u, j) => inner(u, v) + (i === j ? lambda : 0)), inner(v, target)]);
  // Positive definite after damping. Partial pivoting avoids large errors
  // with nearly parallel tangents or a coordinate shared by two points.
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(a[k][i]) > Math.abs(a[pivot][i])) pivot = k;
    [a[pivot], a[i]] = [a[i], a[pivot]];
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const ratio = a[j][i] / a[i][i];
      for (let k = i; k <= n; k++) a[j][k] -= ratio * a[i][k];
    }
  }
  return a.map((row, i) => row[n] / row[i]);
}

/** Project a pointer delta to the reachable locus. No symbolic terms are
 * rewritten. Invalid trials (no real intersection, singular tangent etc.)
 * are backed off. Work is bounded even if the requested point is fixed. */
export function closestMotion(
  inputs: Input[],
  move: number[],
  probe: (values: number[]) => number[] | undefined,
  precise = false,
  seed?: number[],
) {
  const start = inputs.map((v) => v.value);
  let values = start;
  const initial = probe(values);
  if (!initial || initial.length !== move.length) throw Error("선택한 점의 위치를 확인할 수 없습니다.");
  let current = initial;
  const target = move.map((v, i) => initial[i] + v);
  let error = norm2(move);
  if (seed && seed.length === inputs.length && seed.every(Number.isFinite)) {
    const trial = seed.map((v, i) => bounded(v, inputs[i]));
    const p = probe(trial);
    const loss = p ? norm2(subtract(target, p)) : Infinity;
    if (p && loss < error) {
      current = p;
      error = loss;
      values = trial;
    }
  }
  const inactive = new Set<number>();
  const n = precise
    ? Math.min(16, Math.max(5, Math.floor(90 / (inputs.length + 2))))
    : Math.min(9, Math.max(2, Math.floor(50 / (inputs.length + 2))));
  const tolerance = precise ? 1e-14 : 1e-6;
  for (let pass = 0; pass < n && error > tolerance; pass++) {
    const columns = inputs.map((p, j) => {
      if (inactive.has(j)) return current.map(() => 0);
      const h = Math.max(1, Math.abs(values[j])) * (pass === 0 ? 0.001 : 0.00002);
      for (const d of [h, -h]) {
        const trial = values.slice();
        trial[j] = bounded(trial[j] + d, p);
        const delta = trial[j] - values[j];
        if (Math.abs(delta) < h * 0.1) continue;
        const next = probe(trial);
        if (next) {
          const dy = subtract(next, current);
          // A solver root can jitter by a fraction of a pixel. Scaling a
          // near-zero derivative to unit length would magnify that jitter
          // and change unrelated frame bounds to chase an impossible drag.
          if (norm2(dy) > 1e-10) return dy.map((v) => v / delta);
        }
      }
      inactive.add(j);
      return current.map(() => 0);
    });
    // Balance world lengths, angles and dimensionless curve parameters.
    // Inputs with no local effect must not drift in the null space.
    const scales = columns.map((col) => 1 / Math.max(0.001, Math.sqrt(norm2(col))));
    const steps = leastSquares(
      columns.map((col, i) => col.map((x) => x * scales[i])),
      subtract(target, current),
    );
    const diff = steps.map((d, i) => {
      const q = inputs[i];
      const trust =
        q.field === "angle"
          ? 80
          : q.circular || (q.field === "t" && q.hi === 1)
            ? 0.32
            : Math.max(1, Math.abs(q.value)) * 2;
      return Math.max(-trust, Math.min(trust, d * scales[i]));
    });
    let accepted = false;
    for (const alpha of [1, 0.5, 0.25, 0.1, 0.025]) {
      const trial = values.map((v, i) => bounded(v + diff[i] * alpha, inputs[i]));
      if (!trial.every(Number.isFinite) || trial.every((v, i) => Math.abs(v - values[i]) < 1e-10)) break;
      const candidate = probe(trial);
      if (!candidate) continue;
      const loss = norm2(subtract(target, candidate));
      if (loss >= error - Math.max(tolerance * 0.01, error * 1e-8)) continue;
      error = loss;
      current = candidate;
      values = trial;
      accepted = true;
      break;
    }
    if (!accepted) break;
  }
  // Keep unchanged source values byte-for-byte. Do not accumulate derivative
  // noise in free coordinates or @let declarations over repeated edits.
  const clean = values.map((v, i) =>
    Math.abs(v - start[i]) < (precise ? 1e-12 : 1e-8) ? start[i] : Number(v.toPrecision(precise ? 13 : 10)),
  );
  const end = probe(clean);
  const reached = end && norm2(subtract(end, target)) <= error + tolerance * 100;
  return {
    values: reached ? clean : values,
    error: Math.sqrt(error),
    distance: Math.sqrt(norm2(subtract(current, initial))),
    stationary: inactive.size === inputs.length,
  };
}
