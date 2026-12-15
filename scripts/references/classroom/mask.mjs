import {extract, inside} from "./source.mjs";

// Flood only unprinted paper connected to the outside. Enclosed white
// areas (hands, eyes and shirts) must stay opaque on a dark display.
export function portraitMask(source, pose, {scale = 1, dx = 0, dy = 0} = {}) {
  const [x, y, r, b] = pose.box;
  const originX = x * scale + dx,
    originY = y * scale + dy;
  const cut = extract(
    source,
    [originX, originY, r * scale + dx, b * scale + dy],
    (u, v) =>
      inside(pose.outline, (u - dx + 0.5) / scale, (v - dy + 0.5) / scale) &&
      !pose.holes?.some((poly) => inside(poly, (u - dx + 0.5) / scale, (v - dy + 0.5) / scale)),
  );
  const {width: w, height: h, data} = cut;
  const size = w * h;
  const outside = new Uint8Array(size),
    stack = new Uint32Array(size);
  let count = 0;
  const visit = (i) => {
    if (
      outside[i] ||
      (data[i * 4 + 3] &&
        (data[i * 4] < 242 ||
          pose.solid?.some((contour) =>
            inside(contour, x + ((i % w) + 0.5) / scale, y + (Math.floor(i / w) + 0.5) / scale),
          )))
    )
      return;
    outside[i] = 1;
    stack[count++] = i;
  };
  for (let i = 0; i < size; i++)
    if (!data[i * 4 + 3] || i < w || i >= size - w || i % w === 0 || i % w === w - 1) visit(i);
  while (count) {
    const k = stack[--count];
    if (k >= w) visit(k - w);
    if (k + w < size) visit(k + w);
    if (k % w !== 0) visit(k - 1);
    if (k % w !== w - 1) visit(k + 1);
  }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      if (!outside[k] || !data[k * 4 + 3]) continue;
      let edge = false;
      if (data[k * 4] < 253)
        for (let v = Math.max(0, j - 1); !edge && v <= Math.min(h - 1, j + 1); v++)
          for (let u = Math.max(0, i - 1); u <= Math.min(w - 1, i + 1); u++) if (!outside[v * w + u]) edge = true;
      if (!edge) data.fill(0, k * 4, k * 4 + 4);
      else {
        data[k * 4 + 3] = 255 - data[k * 4];
        data.fill(0, k * 4, k * 4 + 3);
      }
    }
  return cut;
}
