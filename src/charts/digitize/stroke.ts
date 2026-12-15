import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {clamp, type Ink, type PlotBox} from "./ink.js";

const costs = [1, Math.SQRT2, 1, Math.SQRT2, 1, Math.SQRT2, 1, Math.SQRT2];
const dx = [1, 1, 0, -1, -1, -1, 0, 1],
  dy = [0, 1, 1, 1, 0, -1, -1, -1];

/** Track between two explicit picks. A* follows the ink in either direction,
 * allowing backwards turns, vertical segments and small scan defects. A long
 * blank stretch is a failure, never an invented continuation of the graph. */
export function followStroke(ink: Ink, a: Point, b: Point, box: PlotBox): Point[] | undefined {
  const {pixels, width: w, height: h} = ink;
  const x0 = clamp(Math.floor(a.x), 0, w - 1),
    y0 = clamp(Math.floor(a.y), 0, h - 1);
  const x1 = clamp(Math.floor(b.x), 0, w - 1),
    y1 = clamp(Math.floor(b.y), 0, h - 1);
  const start = y0 * w + x0,
    goal = y1 * w + x1,
    distance = Math.hypot(x1 - x0, y1 - y0);
  if (distance < 2 || pixels[start] < 48 || pixels[goal] < 48) return;
  const l = Math.max(0, Math.floor(Math.min(box.left - 3, x0, x1)));
  const t = Math.max(0, Math.floor(Math.min(box.top - 3, y0, y1)));
  const r = Math.min(w - 1, Math.ceil(Math.max(box.right + 3, x0, x1)));
  const bottom = Math.min(h - 1, Math.ceil(Math.max(box.bottom + 3, y0, y1)));
  const came = new Int8Array(w * h); // predecessor direction + 1; negative once settled
  const cost = new Float32Array(w * h);
  const heap: {at: number; score: number}[] = [];
  function offer(at: number, score: number) {
    let i = heap.length;
    while (i > 0) {
      const j = (i - 1) >> 1;
      if (heap[j].score <= score) break;
      heap[i] = heap[j];
      i = j;
    }
    heap[i] = {at, score};
  }
  function take() {
    const best = heap[0].at;
    const last = heap.pop()!;
    if (!heap.length) return best;
    let i = 0;
    for (;;) {
      let j = i * 2 + 1;
      if (j >= heap.length) break;
      if (j + 1 < heap.length && heap[j + 1].score < heap[j].score) j++;
      if (heap[j].score >= last.score) break;
      heap[i] = heap[j];
      i = j;
    }
    heap[i] = last;
    return best;
  }
  offer(start, distance);
  let seen = 0;
  const limit = Math.max(110, distance * 4 + 48);
  while (heap.length && seen < 180000) {
    const u = take();
    if (u === goal) break;
    if (came[u] < 0) continue;
    const prev = came[u] - 1;
    came[u] = -1 - Math.max(0, prev);
    const x = u % w,
      y = Math.floor(u / w);
    seen++;
    for (let k = 0; k < 8; k++) {
      const xx = x + dx[k],
        yy = y + dy[k];
      if (xx < l || xx > r || yy < t || yy > bottom) continue;
      const v = yy * w + xx;
      if (came[v] < 0) continue;
      const missing = 1 - pixels[v] / 255;
      const axis = Math.abs(xx + 0.5 - box.left) < 1.1 || Math.abs(yy + 0.5 - box.bottom) < 1.1;
      const turn = prev < 0 ? 0 : Math.min(Math.abs(k - prev), 8 - Math.abs(k - prev));
      const g = cost[u] + costs[k] * (1 + missing * missing * 10 + (axis ? 1.9 : 0)) + 0.25 * turn * turn;
      if (g > limit || (came[v] && g >= cost[v] - 1e-5)) continue;
      const ex = Math.abs(xx - x1),
        ey = Math.abs(yy - y1);
      const priority = g + Math.max(ex, ey) + 0.4142 * Math.min(ex, ey);
      if (priority > limit) continue;
      cost[v] = g;
      came[v] = k + 1;
      offer(v, priority);
    }
  }
  if (!came[goal]) return;
  let gap = 0,
    blank = 0;
  const points: Point[] = [];
  for (let i = goal; i !== start; ) {
    if (pixels[i] < 58) {
      gap++;
      blank++;
    } else gap = 0;
    if (gap > Math.min(14, Math.max(5, distance * 0.06))) return;
    points.push({x: (i % w) + 0.5, y: Math.floor(i / w) + 0.5});
    const direction = Math.abs(came[i]) - 1;
    i -= dy[direction] * w + dx[direction];
  }
  if (blank > points.length * 0.27) return;
  points.push(a);
  points.reverse();
  points[points.length - 1] = b;
  return points;
}
