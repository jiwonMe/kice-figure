import { t } from '../i18n/index.js';
/** Canvas-independent image operations. White inside a closed subject is
 * paper-coloured ink; only exterior pixels are candidates for a cutout. */
export type Pixels = {width: number; height: number; data: Uint8ClampedArray};
export type Tone = "gray" | "ink" | "cutout";
export function prepareInk({width: w, height: h, data: d}: Pixels, mode: Tone) {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w * h * 4 !== d.length || w <= 0 || h <= 0)
    throw Error(t('그림 크기를 확인하세요.'));
  if (mode === "cutout") {
    const queue = new Uint32Array(w * h);
    let head = 0,
      tail = 0;
    const visited = new Uint8Array(w * h);
    function visit(i: number) {
      if (visited[i]) return;
      visited[i] = 1;
      const j = i * 4,
        r = d[j],
        g = d[j + 1],
        b = d[j + 2];
      if (d[j + 3] === 0 || Math.min(r, g, b) >= 241 || (r >= 210 && g < 80 && b >= 210)) {
        d[j + 3] = 0;
        queue[tail++] = i;
      }
    }
    for (let x = 0; x < w; x++) {
      visit(x);
      visit(w * (h - 1) + x);
    }
    for (let y = 0; y < h; y++) {
      visit(y * w);
      visit(y * w + w - 1);
    }
    while (head < tail) {
      const k = queue[head++],
        x = k % w;
      if (x) visit(k - 1);
      if (x + 1 < w) visit(k + 1);
      if (k >= w) visit(k - w);
      if (k + w < w * h) visit(k + w);
    }
    return tail;
  }
  let count = 0;
  for (let j = 0; j < d.length; j += 4) {
    const v = Math.round(0.2126 * d[j] + 0.7152 * d[j + 1] + 0.0722 * d[j + 2]);
    const gray = mode === "gray" ? v : Math.round(Math.max(0, Math.min(1, (v - 38) / (239 - 38))) * 255);
    if (d[j] !== gray || d[j + 1] !== gray || d[j + 2] !== gray) count++;
    d[j] = d[j + 1] = d[j + 2] = gray;
  }
  return count;
}
export function inkBounds({data, width, height}: Pixels, margin = 0.03) {
  let x0 = width,
    x1 = -1,
    y0 = height,
    y1 = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 48 || Math.min(data[i], data[i + 1], data[i + 2]) > 218) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  if (x1 < x0 || y1 < y0) return;
  const padding = Math.round(Math.min(width, height) * margin);
  const x = Math.max(x0 - padding, 0),
    y = Math.max(y0 - padding, 0);
  return {x, y, width: Math.min(width, x1 + 1 + padding) - x, height: Math.min(height, y1 + 1 + padding) - y};
}

export function nearbyInk(p: Pixels, x: number, y: number, rx: number, ry: number) {
  const {data, width, height} = p;
  if (rx <= 0 || ry <= 0 || x < 0 || x > width || y < 0 || y > height) return;
  const x0 = Math.max(0, Math.floor(x - rx)),
    y0 = Math.max(0, Math.floor(y - ry));
  let best = 1.12,
    hit: {x: number; y: number} | undefined;
  for (let j = y0; j < Math.min(height, y + ry); j++)
    for (let i = x0; i < Math.min(width, x + rx); i++) {
      const d = ((i + 0.5 - x) / rx) ** 2 + ((j + 0.5 - y) / ry) ** 2;
      if (d > 1 || d >= best) continue;
      const index = (j * width + i) * 4;
      const black = ((1 - (data[index] + data[index + 1] + data[index + 2]) / 765) * data[index + 3]) / 255;
      if (black < 0.49) continue;
      const score = d + (1 - black) * 0.28;
      if (score < best) {
        best = score;
        hit = {x: i + 0.5, y: j + 0.5};
      }
    }
  return hit;
}
