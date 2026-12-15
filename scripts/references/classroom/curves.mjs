import svgpath from "svgpath";
import {execFileSync} from "node:child_process";

// Potrace's opposite-winding inner loops preserve white space in eyes,
// sleeves and closed Hangul counters. Keep each compound path intact.
export function contour(
  scan,
  field,
  {x = 0, y = 0, turd = 3, alpha = 1, fit = 0.26, level = 128, zoom = 1, precision = 2} = {},
) {
  const {w, h, sx, sy, x0, y0} = scan;
  let empty = true;
  const a = Buffer.alloc(zoom * w * h * zoom, 255);
  for (let j = 0; j < h * zoom; j++) {
    const t = (j + 0.5) / zoom - 0.5,
      j0 = Math.max(0, Math.floor(t)),
      j1 = Math.min(h - 1, j0 + 1),
      v = Math.max(0, t - j0);
    for (let i = 0; i < w * zoom; i++) {
      const r = (i + 0.5) / zoom - 0.5,
        i0 = Math.max(0, Math.floor(r)),
        i1 = Math.min(w - 1, i0 + 1),
        u = Math.max(0, r - i0);
      const g =
        (1 - v) * ((1 - u) * field[j0 * w + i0] + u * field[j0 * w + i1]) +
        v * ((1 - u) * field[j1 * w + i0] + u * field[j1 * w + i1]);
      if (g < level) {
        a[j * w * zoom + i] = 0;
        empty = false;
      }
    }
  }
  if (empty) return "";
  const header = Buffer.from(`P5\n${w * zoom} ${h * zoom}\n255\n`);
  const svg = execFileSync(
    "potrace",
    [
      "--svg",
      "--flat",
      "-u",
      "10",
      "-a",
      String(alpha),
      "-t",
      String(Math.round(turd * zoom * zoom)),
      "-O",
      String(fit * zoom),
      "-o",
      "-",
      "-",
    ],
    {input: Buffer.concat([header, a]), maxBuffer: 32 * 1024 * 1024},
  ).toString();
  return Array.from(svg.matchAll(/<path d="([^"]+)"/g), ([, d]) =>
    svgpath(d)
      .scale(0.1 / (sx * zoom), -0.1 / (sy * zoom))
      .translate(x0 - x, y0 - y + h / sy)
      .round(precision)
      .toString(),
  ).join("");
}
export function mono(v) {
  return (
    "#" +
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, "0")
      .repeat(3)
  );
}
export function expand(a, w, h, r, reduce = Math.max) {
  const result = new Uint8Array(a);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = a[y * w + x];
      for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++) v = reduce(v, a[y * w + i]);
      result[y * w + x] = v;
    }
  }
  const out = new Uint8Array(result);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let v = result[y * w + x];
      for (let j = Math.max(0, y - r); j <= Math.min(h - 1, y + r); j++) v = reduce(v, result[j * w + x]);
      out[y * w + x] = v;
    }
  }
  return out;
}
