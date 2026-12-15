import {clearDetails, retouch} from "./details.mjs";
import {fair} from "./fair.mjs";
import {recover} from "./line-field.mjs";
import {woven} from "./woven.mjs";
import {inside} from "./source.mjs";
import {contour, expand, mono} from "./curves.mjs";
import {poses} from "./poses.mjs";

const tones = {
  lecture: [153, 175, 205, 228],
  seminar: [153, 177, 205, 230],
  discussion: [153, 176, 205, 225, 239],
  talk: [139, 158, 177, 202],
  spin: [132, 162, 190, 206, 228],
  pupilA: [177, 202],
  pupilB: [153, 177],
  pupilC: [160, 185],
  pupilD: [132, 157],
};

export function outline(scan, pose) {
  const {w, h, gray, xs, ys} = scan;
  const insideBody = new Uint8Array(w * h),
    stack = new Int32Array(w * h);
  let count = 0;
  const visit = (k) => {
    if (insideBody[k] !== 1) return;
    insideBody[k] = 0;
    stack[count++] = k;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      if (!inside(pose.outline, xs[x], ys[y]) || pose.holes?.some((poly) => inside(poly, xs[x], ys[y]))) {
        stack[count++] = k;
        continue;
      }
      const paper = gray[k] >= 230 && !pose.solid?.some((poly) => inside(poly, xs[x], ys[y]));
      insideBody[k] = paper ? 1 : 2;
      if (paper && (!x || !y || x === w - 1 || y === h - 1)) visit(k);
    }
  while (count) {
    const i = stack[--count];
    if (i >= w) visit(i - w);
    if (i + w < w * h) visit(i + w);
    if (i % w) visit(i - 1);
    if (i % w !== w - 1) visit(i + 1);
  }
  return insideBody;
}

export function portrait(sheet, key) {
  const pose = poses[key],
    [left, top, right, bottom] = pose.box;
  const scan = sheet.scan(pose.box);
  const {w, h, gray} = scan;
  const body = outline(scan, pose);
  const palette = tones[key];
  const paths = [];
  const add = (part, tone, field, opts) => {
    const d = contour(scan, field, {x: left, y: top, ...opts});
    if (d) paths.push({part, fill: mono(tone), d});
  };
  const soft = !!pose.back || key === "talk";
  const nib = soft ? 2 : 3;
  const high = expand(gray, w, h, nib);
  const base = expand(high, w, h, nib, Math.min);
  const ink = new Uint8Array(w * h).fill(255);
  const shade = new Uint8Array(w * h).fill(255);
  const full = Uint8Array.from(body, (v) => (v ? 0 : 255));
  const interior = expand(full, w, h, 1);
  for (let k = 0; k < w * h; k++) {
    if (!body[k] || clearDetails(key, scan.xs[k % w], scan.ys[Math.floor(k / w)])) continue;
    const ground = Math.max(base[k], 144);
    ink[k] = Math.min(255, Math.round((255 * gray[k]) / ground));
    shade[k] = interior[k] && gray[k] > 151 ? 255 : base[k];
    if (
      key === "discussion" &&
      shade[k] >= 215 &&
      scan.ys[Math.floor(k / w)] >= 242 &&
      scan.ys[Math.floor(k / w)] < 442
    )
      shade[k] = 255;
  }
  add("paper", 255, interior, {turd: 11, fit: 0.6, alpha: 1.21});
  // Separate tonal regions from the linework so a change of ink colour
  // cannot alter the shirt, skirt or shadows.
  for (let i = palette.length - 1; i >= 0; i--) {
    const tone = palette[i],
      level = (tone + (palette[i + 1] ?? 255)) / 2;
    add("shade", tone, shade, {level, turd: soft ? 18 : 33, fit: 0.68, alpha: 1.24});
  }
  if (key === "discussion") paths.push(...woven(scan, body, pose.box));

  const zoom = 4;
  const field = recover(ink, w, h, {reach: soft ? 2.55 : 3, threshold: 130, denoise: 0.035, zoom});
  const d = contour({...scan, w: w * zoom, h: h * zoom, sx: scan.sx * zoom, sy: scan.sy * zoom}, field, {
    x: left,
    y: top,
    turd: 1.2 * zoom * zoom,
    alpha: 1.18,
    fit: zoom * 0.49,
  });
  paths.push({part: "ink", fill: mono(soft ? 12 : 5), d});
  for (const path of paths)
    if (!path.stops)
      path.d = fair(
        path.d,
        path.part === "ink"
          ? {step: 0.15, sigma: 0.49, tolerance: 0.082, dust: 0.176}
          : {sigma: 0.46, tolerance: 0.098, dust: 0.42},
      );
  paths.push(...retouch(key, pose));
  const hand = pose.hand ? {x: pose.hand[0] - left, y: pose.hand[1] - top} : null;
  return {
    source: pose.id,
    title: pose.title,
    width: right - left,
    height: bottom - top,
    left,
    top,
    facing: pose.facing,
    hand,
    paths,
  };
}
