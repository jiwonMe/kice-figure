/** Small, scale-independent ink descriptors for matching a scan or
 * screenshot to its original exam figure. No image data is sent for search. */
const cells = 16;
export const descriptorSize = 1 + cells * cells;
type Pixels = {width: number; height: number; data: Uint8Array | Uint8ClampedArray};
function extent(project: Float64Array, total: number) {
  let a = 0,
    b = project.length - 1;
  // Discard isolated compression noise and tiny specks outside the drawing.
  let cut = total * 0.0015;
  while (a < b && project[a] <= cut) cut -= project[a++];
  cut = total * 0.0015;
  while (b > a && project[b] <= cut) cut -= project[b--];
  return {start: a, size: b + 1 - a};
}
export function imageDescriptor({width, height, data}: Pixels) {
  const columns = new Float64Array(width),
    rows = new Float64Array(height);
  const values = new Uint8Array(width * height);
  let total = 0;
  for (let y = 0, k = 0; y < height; y++) {
    let sum = 0;
    for (let x = 0; x < width; x++, k++) {
      const i = 4 * k;
      const luma = (data[i] * 54 + data[i + 1] * 183 + data[i + 2] * 19) >> 8;
      const ink = Math.max(0, Math.round(((255 - luma) * data[i + 3]) / 255) - 20);
      columns[x] += ink;
      sum += ink;
      values[k] = ink;
    }
    rows[y] = sum;
    total += sum;
  }
  if (total < 6 * 235) return;
  const boxX = extent(columns, total),
    boxY = extent(rows, total);
  if (boxX.size < 4 || boxY.size < 4) return;
  const grid = new Float64Array(cells * cells);
  // Bilinear accumulation avoids a thin rule jumping to a different bin
  // when the same drawing is downsampled by a few pixels.
  const edge = cells - 1;
  for (let row = 0; row < boxY.size; row++) {
    const fy = (row * edge) / (boxY.size - 1),
      top = Math.min(edge - 1, Math.floor(fy)),
      t = fy - top;
    let i = (boxY.start + row) * width + boxX.start;
    for (let col = 0; col < boxX.size; col++, i++) {
      const value = values[i];
      if (!value) continue;
      const fx = (col * edge) / (boxX.size - 1),
        left = Math.min(edge - 1, Math.floor(fx)),
        a = fx - left,
        k = top * cells + left;
      grid[k] += value * (1 - a) * (1 - t);
      grid[k + 1] += value * a * (1 - t);
      grid[k + cells] += value * (1 - a) * t;
      grid[k + cells + 1] += value * a * t;
    }
  }
  const scale = (edge * edge) / (235 * boxX.size * boxY.size);
  const output = new Uint8Array(descriptorSize);
  output[0] = Math.min(255, Math.max(0, Math.round(128 + 32 * Math.log2(boxX.size / boxY.size))));
  for (let i = 0; i < grid.length; i++) output[1 + i] = Math.min(255, Math.round(255 * Math.sqrt(grid[i] * scale)));
  return output;
}
export function imageScore(a: Uint8Array, b: Uint8Array) {
  const ratio = Math.abs(a[0] - b[0]);
  if (a.length !== descriptorSize || b.length !== descriptorSize || ratio > 20) return 0;
  let xx = 0,
    yy = 0,
    xy = 0,
    x = 0,
    y = 0;
  for (let i = 1; i < descriptorSize; i++) {
    xx += a[i] * a[i];
    yy += b[i] * b[i];
    xy += a[i] * b[i];
    x += a[i];
    y += b[i];
  }
  if (!x || !y) return 0;
  const mean = 0.95 / (descriptorSize - 1);
  const agreement = (xy - x * y * mean) / Math.sqrt((xx - x * x * mean) * (yy - y * y * mean));
  const brightness = Math.abs(x - y) / (x + y);
  return Math.max(0, agreement - Math.min(0.16, brightness * 0.25) - ratio * 0.008);
}
export type VisualRow = {id: string; signature: Uint8Array};
export type Match = {id: string; score: number; attachment: number};
export function matchImages(index: VisualRow[], sigs: (Uint8Array | undefined)[]) {
  const found: Match[] = [];
  sigs.forEach((q, i) => {
    if (!q) return;
    let best: Match | undefined;
    for (const r of index) {
      const score = imageScore(q, r.signature);
      if (score >= 0.86 && (!best || score > best.score)) best = {id: r.id, score, attachment: i + 1};
    }
    if (best && !found.some((v) => v.id === best!.id)) found.push(best);
  });
  return found;
}
