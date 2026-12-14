import type {DiagramPoint} from "../graphics/diagram-types.js";
import type {ComboSeries} from "./combo-types.js";

type Samples = (DiagramPoint | undefined)[];
function slope(samples: Samples, i: number, dx: number) {
  const p = samples[i - 1],
    q = samples[i]!,
    r = samples[i + 1];
  if (!p) return r ? r.y - q.y : 0;
  if (!r) return q.y - p.y;
  const a = q.y - p.y,
    b = r.y - q.y;
  if (a * b <= 0) return 0;
  const left = q.x - p.x,
    right = r.x - q.x;
  if (Math.abs(left - right) < 1e-8) return (2 * a * b) / (a + b);
  // The weighted harmonic mean limits both adjoining segments on irregular time axes.
  return (dx * 3 * (left + right)) / (((2 * right + left) * left) / a + ((2 * left + right) * right) / b);
}
function controls(samples: Samples, i: number) {
  const p = samples[i]!,
    a = samples[i - 1]!,
    dx = p.x - a.x;
  return [a.y + slope(samples, i - 1, dx) / 3, p.y - slope(samples, i, dx) / 3];
}

/** Hermite interpolation with sign-limited slopes in the actual x units.
 * A monthly maximum stays at its measured value. Nulls split the curve. */
export function comboCurve(samples: Samples, method: ComboSeries["interpolation"]) {
  let path = "";
  for (const [i, p] of samples.entries()) {
    if (!p) continue;
    const a = samples[i - 1];
    if (!a) {
      path += "M" + [p.x, p.y];
      continue;
    }
    if (method === "step") path += "H" + p.x + "V" + p.y;
    else if (method === "smooth") {
      const u = (p.x - a.x) / 3,
        [b, c] = controls(samples, i);
      path += "C" + [a.x + u, b, p.x - u, c, p.x, p.y];
    } else path += "L" + [p.x, p.y];
  }
  return path;
}

/** Fractional category positions use exactly the same segment as the ink.
 * A gap attaches to the nearest real observation, never a phantom segment. */
export function comboAnchor(samples: Samples, s: ComboSeries, at = s.labelAt ?? samples.length - 1) {
  const index = Math.floor(at),
    a = samples[index],
    b = samples[index + 1];
  if (a && at === index) return {at, x: a.x, y: a.y};
  if (s.kind === "line" && a && b) {
    const t = at - index,
      u = 1 - t,
      x = a.x * u + b.x * t;
    if (s.interpolation === "step") return {at, x, y: a.y};
    if (s.interpolation === "smooth") {
      const [first, second] = controls(samples, index + 1);
      return {at, x, y: u ** 3 * a.y + 3 * u * u * t * first + 3 * u * t * t * second + t ** 3 * b.y};
    }
    return {at, x, y: a.y * u + b.y * t};
  }
  let k = -1;
  for (const [i, q] of samples.entries()) if (q && (k < 0 || Math.abs(i - at) < Math.abs(k - at))) k = i;
  const nearest = samples[k];
  return nearest && {at: k, x: nearest.x, y: nearest.y};
}

/** Hit testing follows the drawn x coordinates, including non-uniform years and bar offsets. */
export function slideComboAnchor(samples: Samples, s: ComboSeries, x: number, snap: boolean) {
  let last = -1;
  for (const [i, p] of samples.entries()) {
    if (!p) continue;
    if (p.x >= x) {
      const a = samples[last];
      if (!a) return comboAnchor(samples, s, i);
      const t = (x - a.x) / (p.x - a.x);
      const at = s.kind === "line" && !snap && last === i - 1 ? last + t : t < 0.5 ? last : i;
      return comboAnchor(samples, s, Math.round(at * 1e5) / 1e5);
    }
    last = i;
  }
  return last < 0 ? undefined : comboAnchor(samples, s, last);
}
