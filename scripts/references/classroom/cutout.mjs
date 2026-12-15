import {inside} from "./source.mjs";
import {expand} from "./curves.mjs";

// Recover the ink connected to the figure. Printed speech pointers and
// labels can be closer to the hair than the gap between two strands.
function largest(a, w, h, seeds) {
  const stack = new Int32Array(w * h),
    labels = new Uint32Array(w * h);
  const area = [0];
  let n = 0,
    label = 0,
    best = 0;
  function visit(k) {
    if (a[k] || labels[k]) return;
    labels[k] = label;
    stack[n++] = k;
  }
  for (let i = 0; i < labels.length; i++) {
    if (a[i] || labels[i]) continue;
    label++;
    visit(i);
    let total = 0;
    while (n) {
      const k = stack[--n];
      total++;
      if (k >= w) visit(k - w);
      if (k + w < labels.length) visit(k + w);
      if (k % w) visit(k - 1);
      if (k % w !== w - 1) visit(k + 1);
    }
    area.push(total);
    if (total > area[best]) best = label;
  }
  const keep = new Set(seeds?.length ? seeds.map(([x, y]) => labels[y * w + x]) : [best]);
  keep.delete(0);
  return Uint8Array.from(labels, (v) => (keep.has(v) ? 0 : 255));
}

export function cutout(scan, pose) {
  const {w, h, gray, xs, ys, x0, y0, sx, sy} = scan;
  const pixel = ([x, y]) => [Math.floor((x - x0) * sx), Math.floor((y - y0) * sy)];
  const outline = pose.outline;
  const banned = pose.holes;
  if (outline || banned)
    for (let k = 0; k < gray.length; k++) {
      const x = xs[k % w],
        y = ys[Math.floor(k / w)];
      if ((outline && !inside(outline, x, y)) || banned?.some((poly) => inside(poly, x, y))) gray[k] = 255;
    }
  const threshold = pose.paper ?? 238;
  if (pose.desk) {
    // Continue the outer contour of the jacket and fingers in front of a
    // straight news desk. A thin horizontal edge must not stick to a sleeve.
    const [l, y, r, last] = pose.desk;
    for (let i = 0; i < w; i++) {
      const x = xs[i];
      let row = h - 1;
      if (last && x >= l && x <= r)
        for (; row > 0 && ys[row] > y; row--) if (ys[row] < last && gray[row * w + i] < 113) break;
      for (let j = 0; j < h; j++) {
        if (ys[j] > y && (x < l || x > r || j > row)) gray[j * w + i] = 255;
      }
    }
  }
  const edge = Uint8Array.from(gray, (v) => (v < threshold ? 0 : 255));
  const r = pose.join ?? 2;
  const grouped = largest(expand(edge, w, h, r, Math.min), w, h, pose.seeds?.map(pixel));
  const border = expand(grouped, w, h, r);
  // A bust ends on the same baseline as its white shirt. Close that edge
  // before removing the surrounding sheet, including between two cuffs.
  if (pose.close !== false) {
    let bottom = h - 1;
    while (bottom > 0 && !border.subarray(bottom * w, bottom * w + w).includes(0)) bottom--;
    let left = w,
      right = -1;
    // One edge of the printed sleeve can end a fraction of a point earlier
    // than the other. Look for both endpoints in a thin baseline strip.
    const depth = Math.min(bottom, Math.ceil(sy * (pose.seam ?? 1.15)));
    for (let y = bottom - depth; y <= bottom; y++) {
      const row = border.subarray(y * w, y * w + w);
      const a = row.indexOf(0),
        b = row.lastIndexOf(0);
      if (a === -1) continue;
      left = Math.min(left, a);
      right = Math.max(right, b);
    }
    if (right - left > 0.12 * w) {
      const base = bottom - depth;
      for (let j = base; j <= bottom; j++) border.fill(0, j * w + left, j * w + right + 1);
    }
  }
  const outside = new Uint8Array(border);
  for (let k = 0; k < outside.length; k++)
    if (pose.solid?.some((poly) => inside(poly, xs[k % w], ys[Math.floor(k / w)]))) outside[k] = 0;
  const stack = new Int32Array(w * h);
  let count = 0;
  function open(k) {
    if (outside[k] !== 255) return;
    outside[k] = 1;
    stack[count++] = k;
  }
  for (let i = 0; i < w; i++) {
    open(i);
    open(w * (h - 1) + i);
  }
  for (let i = 0; i < h; i++) {
    open(i * w);
    open(i * w + w - 1);
  }
  for (const seed of pose.windows ?? []) {
    const [x, y] = pixel(seed);
    open(y * w + x);
  }
  while (count) {
    const k = stack[--count];
    if (k >= w) open(k - w);
    if (k + w < w * h) open(k + w);
    if (k % w) open(k - 1);
    if (k % w !== w - 1) open(k + 1);
  }
  for (let k = 0; k < gray.length; k++) if (outside[k] === 1) gray[k] = 255;
  return Uint8Array.from(outside, (v) => (v === 1 ? 0 : 1));
}

// Use the most frequent original flat fills. Do not build a separate band
// for JPEG fringes, printed edges or isolated grey pixels.
export function palette(gray) {
  const histogram = new Uint32Array(256);
  for (const g of gray) histogram[g]++;
  const ranked = [];
  for (let i = 51; i <= 238; i++) {
    const weight = histogram[i] + 0.38 * (histogram[i - 1] + histogram[i + 1]);
    if (weight >= gray.length * 0.0028) ranked.push([i, weight]);
  }
  const tones = [];
  for (const [tone] of ranked.sort((a, b) => b[1] - a[1])) {
    if (tones.every((v) => Math.abs(v - tone) > 11)) tones.push(tone);
    if (tones.length === 6) break;
  }
  return tones.length ? tones.sort((a, b) => a - b) : [140, 176, 204, 227];
}
