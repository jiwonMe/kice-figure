import type {Quantity, Run} from "./model.js";

export function q(label: string, unit: string, digits = 1, step = false): Quantity {
  return {label, unit, digits, step};
}
export const event = (at: number, label: string) => ({at, label});
export const detail = (value: number, digits = 1) => String(+value.toFixed(digits));
export const range = (count: number) => Array.from({length: count}, (_, i) => i);
export const limit = (x: number, min = 0, max = 1) => Math.max(min, Math.min(max, x));

// RK4 on a fixed physical grid. Rendering and dragging the cursor only look
// up adjacent states, so playback speed never changes the computed trajectory.
export function integrate(
  start: number[], rate: (v: number[]) => number[], dt: number, count: number,
) {
  const states = [start];
  for (let i = 0; i < count; i++) {
    const v = states[i];
    const advance = (k: number[], fraction: number) => v.map((y, j) => y + dt * k[j] * fraction);
    const a = rate(v), b = rate(advance(a, 0.5)), c = rate(advance(b, 0.5)), d = rate(advance(c, 1));
    states.push(v.map((y, j) => y + dt * (a[j] + 2 * b[j] + 2 * c[j] + d[j]) / 6));
  }
  function read(t: number) {
    const x = limit(t / dt, 0, count), i = Math.min(Math.floor(x), count - 1);
    return states[i].map((v, j) => v + (x - i) * (states[i + 1][j] - v));
  }
  return {read, states};
}

export const signal = (run: Run, t: number) => run.note(t, run.read(t));
