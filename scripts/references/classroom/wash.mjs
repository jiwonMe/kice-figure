import {contour, mono} from "./curves.mjs";
import {fair} from "./fair.mjs";

// Separate pen and paper even when the original is a continuous grey wash.
// Estimate the local paper through, but not across, a pen stroke. A global
// grey palette would turn the lapels into hard-edged islands.
export function separateWash({gray, w, h}, base, body, floor = 53) {
  const tone = new Uint8Array(base.length).fill(255);
  const ink = new Uint8Array(base.length).fill(255);
  const radius = 4;
  const weights = Float64Array.from({length: radius * radius * 2 + 1}, (_, v) => Math.exp(-v / 7));
  const range = Float64Array.from({length: 256}, (_, v) => Math.exp((-v * v) / 255));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      if (!body[k]) continue;
      const anchor = base[k];
      let sum = 0,
        mass = 0;
      for (let v = Math.max(0, y - radius); v <= Math.min(h - 1, y + radius); v++) {
        for (let u = Math.max(0, x - radius); u <= Math.min(w - 1, x + radius); u++) {
          const j = v * w + u;
          if (!body[j]) continue;
          const weight = weights[(v - y) ** 2 + (u - x) ** 2] * range[Math.abs(base[j] - anchor)];
          // Small symmetric deviations are paper grain. Strong negative
          // deviations belong to the pen and must not darken this estimate.
          sum += weight * (base[j] - gray[j] <= 12 ? gray[j] : base[j]);
          mass += weight;
        }
      }
      const ground = Math.max(floor, Math.min(255, anchor + (sum / mass - anchor) * 0.83));
      tone[k] = Math.round(ground);
      ink[k] = Math.min(255, Math.round((255 * gray[k]) / ground));
    }
  return {tone, ink};
}

// Pool neighbouring greys until the next merge would flatten a visible
// detail. A flat shirt may need just two plates. A shaded coat needs more.
function levels(tone, budget) {
  const histogram = new Uint32Array(256);
  let pixels = 0;
  for (const value of tone)
    if (value < 252) {
      histogram[value]++;
      pixels++;
    }
  const groups = [];
  for (let i = 0; i < 252; i++) if (histogram[i]) groups.push({n: histogram[i], sum: i * histogram[i], lo: i});
  const limit = Math.max(560, pixels * budget);
  while (groups.length > 1) {
    let cost = Infinity,
      at = 0;
    for (let i = 0; i + 1 < groups.length; i++) {
      const a = groups[i],
        b = groups[i + 1];
      const delta = ((a.sum / a.n - b.sum / b.n) ** 2 * a.n * b.n) / (a.n + b.n);
      if (delta < cost) {
        cost = delta;
        at = i;
      }
    }
    if (cost > limit && groups.length <= 48) break;
    const [a, b] = groups.splice(at, 2);
    groups.splice(at, 0, {n: a.n + b.n, sum: a.sum + b.sum, lo: a.lo});
  }
  return groups
    .map((g) => {
      let k = g.lo,
        mass = histogram[k];
      while (mass * 2 < g.n) mass += histogram[++k];
      return k;
    })
    .reverse();
}

export function washLayers(scan, tone, {box: [x, y], toneBudget = 1.45, tones = []}) {
  const layers = [];
  let last = 255;
  for (const median of levels(tone, toneBudget)) {
    // A dithered flat can straddle two adjacent samples. Keep the actual
    // print tone if available instead of biasing the whole area by one.
    const level = tones.find((v) => Math.abs(v - median) <= 1) ?? median;
    if (level >= last) continue;
    const mask = contour(scan, tone, {
      x,
      y,
      level: (last + level) / 2,
      turd: toneBudget < 0.1 ? 3 : 5,
      fit: 0.42,
      alpha: 1.24,
      zoom: 2,
    });
    if (!mask) continue;
    const d = fair(mask, {sigma: 0.35, tolerance: 0.185, dust: 0.56});
    if (!d) continue;
    // Only the difference from the previous plate is printed. Opacity is
    // corrected after rounding to the nearest representable grey.
    const opacity = Math.max((last - level) / last, 0.064);
    const fill = last - (last - level) / opacity;
    layers.push({
      part: "shade",
      fill: mono(fill),
      opacity: +((last - level) / (last - Math.round(fill))).toFixed(5),
      d,
    });
    last = level;
  }
  return layers;
}
