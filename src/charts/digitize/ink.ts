import { t as tr } from "../../i18n/index.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";

export type Ink = {width: number; height: number; pixels: Uint8Array};
export type PlotBox = {left: number; top: number; right: number; bottom: number};
export const maxEdge = 1440;
export const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));

/** Use print darkness, compositing transparency against paper. Never put
 * reference pixels in the figure or require an image service. */
export function readInk({width, height, data}: {width: number; height: number; data: ArrayLike<number>}): Ink {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 8 ||
    height < 8 ||
    width > maxEdge ||
    height > maxEdge ||
    data.length !== width * height * 4
  )
    throw Error(tr('분석할 그림 크기를 확인해 주세요.'));
  const pixels = new Uint8Array(width * height);
  for (let i = 0; i < pixels.length; i++) {
    const k = i * 4;
    pixels[i] = Math.round(data[k + 3] * (1 - (data[k] * 0.299 + data[k + 1] * 0.587 + data[k + 2] * 0.114) / 255));
  }
  return {width, height, pixels};
}

type Stroke = {at: number; start: number; end: number; length: number; weight: number};
/** Long connected, nearly straight runs are stronger evidence of an axis
 * than dark row sums (letters, ticks and dashed projections can be dense). */
function strokes({width: w, height: h, pixels}: Ink, horizontal: boolean) {
  const out: Stroke[] = [],
    size = horizontal ? w : h,
    lines = horizontal ? h : w;
  const min = Math.max(12, size * 0.18);
  for (let i = 0; i < lines; i++) {
    let start = -1,
      end = -1,
      weight = 0;
    for (let j = 0; j <= size; j++) {
      const v = j === size ? 0 : pixels[horizontal ? i * w + j : j * w + i];
      if (v >= 53) {
        if (start === -1) start = j;
        end = j;
        weight += v;
      } else if (start >= 0 && (j - end > 1 || j === size)) {
        const length = end - start + 1;
        if (length >= min && weight > length * 60) out.push({at: i + 0.5, start, end: end + 1, length, weight});
        start = -1;
        weight = 0;
      }
    }
  }
  out.sort((a, b) => b.length - a.length || b.weight - a.weight);
  const result: Stroke[] = [];
  for (const s of out) {
    const nearby = result.find(
      (t) => Math.abs(t.at - s.at) < 2 && Math.abs(t.start - s.start) < 6 && Math.abs(t.end - s.end) < 6,
    );
    if (nearby) {
      nearby.at = (nearby.at * nearby.weight + s.at * s.weight) / (nearby.weight + s.weight);
      nearby.weight += s.weight;
    } else if (result.length < 36) result.push(s);
  }
  return result;
}

export function findAxes(ink: Ink) {
  const rows = strokes(ink, true),
    cols = strokes(ink, false);
  let found: {box: PlotBox; frame: boolean} | undefined,
    best = 0;
  for (const row of rows)
    for (const col of cols) {
      const d = Math.abs(row.start - col.at),
        e = Math.abs(col.end - row.at);
      if (d > Math.max(9, row.length * 0.12) || e > Math.max(9, col.length * 0.12)) continue;
      const right = cols.find(
        (t) => Math.abs(t.at - row.end) < 3 && Math.abs(t.start - col.start) < 6 && Math.abs(t.end - row.at) < 6,
      );
      const top = rows.find(
        (t) => Math.abs(t.at - col.start) < 3 && Math.abs(t.start - col.at) < 6 && Math.abs(t.end - row.end) < 6,
      );
      const frame = !!right && !!top;
      const score = (((row.length - d) * (col.length - e)) / (1 + (d + e) * 0.023)) * (frame ? 1.05 : 1);
      if (score <= best) continue;
      best = score;
      found = {
        frame,
        box: {left: col.at, bottom: row.at, top: frame ? top.at : col.start, right: frame ? right.at : row.end},
      };
    }
  if (found) {
    const box = found.box;
    for (const k of ["left", "top", "right", "bottom"] as const) box[k] = +box[k].toFixed(2);
    return found;
  }
}

export function closestInk(ink: Ink, p: Point, radius: number, box?: PlotBox) {
  const {width: w, height: h, pixels} = ink;
  const x0 = Math.max(0, Math.floor(p.x - radius)),
    y0 = Math.max(0, Math.floor(p.y - radius));
  let best = Infinity,
    hit: Point | undefined;
  for (let y = y0; y < Math.min(h, p.y + radius); y++)
    for (let x = x0; x < Math.min(w, p.x + radius); x++) {
      const ink = pixels[y * w + x];
      if (ink < 68) continue;
      const dx = x + 0.5 - p.x,
        dy = y + 0.5 - p.y;
      const d = dx * dx + dy * dy;
      if (d > radius * radius) continue;
      const axis = box && (Math.abs(x + 0.5 - box.left) < 1 || Math.abs(y + 0.5 - box.bottom) < 1);
      const score = d + (255 - ink) * 0.023 + (axis ? 3 : 0);
      if (score < best) {
        best = score;
        hit = {x: x + 0.5, y: y + 0.5};
      }
    }
  return hit;
}
