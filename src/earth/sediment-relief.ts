import {contours} from "d3-contour";
import {limit} from "./sediment-block-geometry.js";
import type {SurfaceLayout} from "./sediment-surface-geometry.js";

/** Fractional noise in material space. Lighting changes never move
 * crests, grain or the boundaries of the drying cells. */
function hash(a: number, b: number, seed: number) {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, y: number, k: number) {
  const i = Math.floor(x),
    j = Math.floor(y);
  let u = x - i,
    v = y - j;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  const a = hash(i, j, k),
    b = hash(i + 1, j, k),
    c = hash(i, j + 1, k),
    d = hash(i + 1, j + 1, k);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v - 0.5;
}
function rough(x: number, y: number, seed: number) {
  return (
    noise(x, y, seed) +
    noise(x * 2.1, y * 2.1, seed + 1) * 0.52 +
    noise(x * 4.2, y * 4.2, seed + 2) * 0.25 +
    noise(x * 8.3, y * 8.3, seed + 3) * 0.12
  );
}

export function surfacePixels(g: SurfaceLayout) {
  const {w, h, waves, xs, ys, spacing, phase, size, seed, jitter, relief, grain, azimuth, tone} = g;
  // Limit the pixel budget even for very large SVG pages. Samples outside
  // the image provide central differences along all four printed edges.
  const scale = Math.min(16 / spacing, 212 / Math.max(w, h), Math.sqrt(18200 / (w * h)));
  const width = Math.max(1, Math.round(w * scale)),
    height = Math.max(1, Math.round(h * scale));
  const stepX = w / width / spacing,
    stepY = h / height / spacing,
    stride = width + 2,
    n = stride * (height + 2);
  const z = new Float32Array(n),
    base = new Float32Array(n);
  const gap = limit(size / spacing, 0.008, 0.55);
  for (let j = -1; j <= height; j++)
    for (let i = -1; i <= width; i++) {
      const x = (i + 0.5 - width / 2) * stepX,
        y = (j + 0.5 - height / 2) * stepY;
      const a = x * xs + y * ys,
        b = -x * ys + y * xs + phase / spacing;
      const k = (j + 1) * stride + i + 1;
      const fine = rough(a * 7.7, b * 8.2, seed + 81);
      const coarse = rough(a * 0.53, b * 0.58, seed + 62);
      if (waves) {
        const u =
          b +
          jitter * (0.59 * rough(a * 0.43, b * 0.35, seed + 6) + 0.16 * rough(a * 1.7, b * 2, seed + 43) + 0.04 * fine);
        const t = Math.PI * 2 * u,
          shape = Math.cos(t) - 0.22 * Math.cos(2 * t + 0.8);
        const amp = 0.65 + rough(a * 0.64, b * 0.59, seed + 17) * 0.62;
        z[k] = shape * amp * 0.11 + coarse * 0.08 + fine * grain * 0.047;
        base[k] = tone * 255 + coarse * 50 + fine * grain * 50 + shape * 12;
      } else {
        const u = a + jitter * (0.34 * rough(a * 1.39, b * 1.31, seed + 2) + 0.076 * fine);
        const v = b + jitter * (0.29 * rough(a * 1.2, b * 1.44, seed + 8) + 0.055 * rough(a * 9, b * 9, seed + 77));
        const X = Math.floor(u),
          Y = Math.floor(v);
        let first = Infinity,
          second = Infinity,
          cell = 0;
        for (let l = Y - 1; l <= Y + 1; l++)
          for (let c = X - 1; c <= X + 1; c++) {
            const dx = c + 0.5 + jitter * (hash(c, l, seed) - 0.5) - u;
            const dy = l + 0.5 + jitter * (hash(c, l, seed + 57) - 0.5) - v;
            const r = dx * dx + dy * dy;
            if (r < first) {
              second = first;
              first = r;
              cell = hash(c, l, seed + 51);
            } else if (r < second) second = r;
          }
        const distance = (Math.sqrt(second) - Math.sqrt(first)) * 0.5;
        const join = limit(distance / (gap * (0.45 + cell * 0.43)), 0, 1);
        const bevel = join * join * (3 - 2 * join);
        z[k] = bevel * 0.088 + (cell - 0.5) * 0.039 + Math.sqrt(first) * 0.077 + grain * (fine * 0.021 + coarse * 0.06);
        base[k] = tone * 255 + coarse * 34 + fine * grain * 63 + (cell - 0.5) * 28 - (1 - bevel) * 151;
      }
    }
  const data = new Uint8Array(width * height),
    phi = (azimuth * Math.PI) / 180;
  const lx = Math.cos(phi),
    ly = Math.sin(phi);
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const k = (j + 1) * stride + i + 1;
      const dx = (z[k + 1] - z[k - 1]) / (2 * stepX),
        dy = (z[k + stride] - z[k - stride]) / (2 * stepY);
      const d = (dx * lx + dy * ly) / Math.sqrt(1 + dx * dx + dy * dy);
      const speck = (hash(i, j, seed + 97) - 0.5) * grain * 72;
      data[j * width + i] = limit(Math.round(base[k] + speck + relief * d * 161), 0, 255);
    }
  return {data, width, height};
}

// Draw nested, smoothed contours of equal light intensity. Inner rings
// retain their winding so holes reveal the preceding shade. Sampling is
// bounded in material space and does not depend on the screen zoom.
type Shade = {d: string; ink: string};
const cache = new Map<string, Shade[]>();
export function reliefBands(g: SurfaceLayout): Shade[] {
  const {w, h, waves, spacing, phase, size, seed, jitter, relief, grain, azimuth, tone, angle} = g;
  const key = [w, h, waves, spacing, phase, size, seed, jitter, relief, grain, azimuth, tone, angle].join("/");
  const found = cache.get(key);
  if (found) return found;
  const {width, height, data} = surfacePixels(g);
  const steps = 12;
  const ink = (v: number) => "#" + Math.round(v).toString(16).padStart(2, "0").repeat(3);
  const bands = [{d: "M0,0H" + w + "V" + h + "H0Z", ink: ink(0)}];
  const levels = Array.from({length: steps}, (_, i) => ((i + 0.5) * 255) / steps);
  const polygons = contours().size([width, height]).thresholds(levels)(Array.from(data));
  const coord = (v: number) => Math.round(v * 10) / 10;
  polygons.forEach(({coordinates}, i) => {
    const pieces: string[] = [];
    for (const poly of coordinates) {
      for (const ring of poly) {
        if (ring.length < 4) continue;
        const pts: string[] = [];
        for (let j = 0; j < ring.length - 1; j++) {
          const [x, y] = ring[j];
          if (j > 0 && j + 2 < ring.length) {
            const [a, b] = ring[j - 1],
              [c, d] = ring[j + 1];
            if (Math.abs((a - x) * (d - y) - (b - y) * (c - x)) < 0.054) continue;
          }
          pts.push(coord((x * w) / width) + "," + coord((y * h) / height));
        }
        if (pts.length > 2) pieces.push("M" + pts.join("L") + "Z");
      }
    }
    if (pieces.length) bands.push({d: pieces.join(""), ink: ink(((i + 1) * 255) / steps)});
  });
  if (cache.size === 4) cache.delete(cache.keys().next().value!);
  cache.set(key, bands);
  return bands;
}
