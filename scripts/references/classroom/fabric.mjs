import {contour, mono} from "./curves.mjs";
import {fair} from "./fair.mjs";
import {inside} from "./source.mjs";

// The checks in these two fabrics are barely a sample apart. Remove the
// threads from the tone field before fitting the base fabric. If they are
// treated as shadows, the tie becomes a row of circles when enlarged.
const tie = [
  [56.98, 104.1],
  [61, 103.8],
  [65.2, 103.76],
  [68.42, 105.8],
  [65.05, 111.16],
  [62.99, 115.1],
  [63.77, 120.15],
  [66.61, 125.63],
  [58.47, 137.79],
  [55.18, 130.32],
  [53.19, 124.84],
  [55.86, 116.09],
  [56.64, 111.81],
  [56.11, 107.75],
];
const coat = [
  [4.96, 126.6],
  [12.16, 89.48],
  [20.5, 83.42],
  [35, 73.19],
  [48.15, 66.48],
  [55.33, 60.53],
  [60.83, 72.04],
  [74.68, 86.11],
  [74.34, 93.72],
  [76.6, 103.33],
  [80.22, 106.6],
  [79.31, 110.4],
  [86.8, 115.6],
  [90.4, 122.71],
  [94.4, 115.25],
  [96.35, 119.51],
  [98.14, 112.8],
  [99.85, 110.45],
  [97.89, 100.3],
  [94.51, 97.3],
  [97.23, 93.1],
  [97.11, 87.81],
  [93.45, 87.42],
  [89.42, 71.15],
  [91, 69.41],
  [113.49, 85.8],
  [124.07, 126.57],
];
export function separateFabric(key, scan, box) {
  if (key !== "relaxed" && key !== "wigRight") return [];
  const [x, y] = box,
    {gray, w, xs, ys} = scan;
  const silk = key === "relaxed";
  const print = new Uint8Array(gray.length).fill(255);
  for (let k = 0; k < gray.length; k++) {
    const g = gray[k],
      u = xs[k % w] - x,
      v = ys[Math.floor(k / w)] - y;
    if (silk) {
      if (u < 53 || u > 69 || v < 103 || v > 138 || g < 122 || g > 219 || !inside(tie, u, v)) continue;
      print[k] = g;
      gray[k] = 150;
    } else {
      if (v < 60 || g < 150 || g > 182 || !inside(coat, u, v)) continue;
      if (
        [
          [68.3, 92],
          [72.91, 105.37],
          [80.84, 120.5],
        ].some(([a, b]) => Math.hypot(u - a, v - b) < 3.2)
      )
        continue;
      print[k] = g;
      gray[k] = 178;
    }
  }
  const layers = [];
  for (const [level, value] of silk
    ? [
        [222, 209],
        [184, 157],
        [143, 129],
      ]
    : [[166, 156]]) {
    // Interpolate on the native thread scale. The largest ink kernels would
    // otherwise consume the entire gap between neighbouring light threads.
    const raw = contour(scan, print, {
      x,
      y,
      level,
      turd: 0.44,
      fit: 0.16,
      alpha: silk ? 0.94 : 1.22,
      zoom: silk ? 4 : 2,
    });
    const d = fair(raw, {step: 0.089, sigma: 0.084, tolerance: silk ? 0.049 : 0.082, dust: 0.017});
    if (d) layers.push({part: "grain", fill: mono(value), d});
  }
  return layers;
}
