import {directions} from "../../math/source.js";
import {clean} from "../model.js";
import {label} from "./construction.js";

type Position = (typeof directions)[number];
type Box = {x: number; y: number; w: number; h: number};
export type XY = [number, number];
type Candidate<T> = {box: Box; item: T; cost: number};
const unit = (pos: Position) =>
  [
    pos.includes("left") ? -1 : pos.includes("right") ? 1 : 0,
    pos.includes("bottom") ? -1 : pos.includes("top") ? 1 : 0,
  ] as const;

/** Predict the ink at print size and prefer the nearest clear octant.
 * All author input and anchors remain in Euclidean coordinates. Short chords
 * and dense samples are used only to choose a label offset, never as artwork. */
export class Placement {
  private lines: XY[] = [];
  private labels: Box[] = [];
  private excluded: ((x: number, y: number) => boolean)[] = [];
  private width: number;
  private height: number;
  private s: number;
  private start: XY;
  constructor([x, y, w, h]: [number, number, number, number], mm = 60) {
    this.width = mm * 5.9;
    this.height = (this.width * h) / w;
    this.s = this.width / w;
    this.start = [x, y];
  }
  private pixel([x, y]: XY): XY {
    return [(x - this.start[0]) * this.s, (y - this.start[1]) * this.s];
  }
  avoid(contains: (x: number, y: number) => boolean) {
    this.excluded.push(contains);
  }
  reserve(point: XY, w: number, h: number) {
    const [x, y] = this.pixel(point);
    this.labels.push({x, y, w, h});
  }
  path(points: XY[]) {
    let last: XY | undefined;
    for (const p of points) {
      const q = this.pixel(p);
      if (last) {
        const dx = q[0] - last[0],
          dy = q[1] - last[1];
        const n = Math.min(500, Math.ceil(Math.hypot(dx, dy) / 2));
        for (let j = 1; j < n; j++) this.lines.push([last[0] + (dx * j) / n, last[1] + (dy * j) / n]);
      }
      this.lines.push(q);
      last = q;
    }
  }
  private space({x, y, w, h}: Box) {
    const a = w / 2,
      b = h / 2;
    let free = Math.min(x - a, y - b, this.width - x - a, this.height - y - b, 8);
    if (this.excluded.some((contains) => contains(this.start[0] + x / this.s, this.start[1] + y / this.s)))
      free = Math.min(free, -5);
    for (const box of this.labels)
      free = Math.min(free, Math.max(Math.abs(x - box.x) - a - box.w / 2, Math.abs(y - box.y) - b - box.h / 2));
    for (const [u, v] of this.lines) {
      if (Math.abs(x - u) > a + free) continue;
      free = Math.min(free, Math.max(Math.abs(x - u) - a, Math.abs(y - v) - b));
    }
    return free;
  }
  private put<T>(options: Candidate<T>[]) {
    let best = options[0],
      value = -Infinity;
    for (const option of options) {
      const n = this.space(option.box);
      const score = (n < 0 ? n * 8 : n < 5 ? n : 5 + (n - 5) * 0.07) - option.cost;
      if (score > value) {
        best = option;
        value = score;
      }
    }
    this.labels.push(best.box);
    return best.item;
  }
  anchor(point: XY, preferred: Position, size = 0): [Position, number, number] {
    const [x, y] = this.pixel(point);
    const options: Candidate<{dir: Position; gap: number}>[] = [];
    const start = directions.indexOf(preferred);
    for (const gap of [12, 17, 23, 28, 34])
      for (const [i, dir] of directions.entries()) {
        const diff = Math.abs(i - start),
          [u, v] = unit(dir);
        const d = (0.67 * gap + 0.5 * size) / Math.hypot(u, v) + 7.2;
        options.push({
          box: {x: x + d * u, y: y + d * v, w: 14, h: 14},
          item: {dir, gap},
          cost: 0.82 * Math.min(diff, 8 - diff) + (gap - 12) * 0.095,
        });
      }
    const {dir, gap} = this.put(options);
    return [dir, gap, size];
  }
  point(id: string, point: XY, letter: string, preferred: Position, size = 0) {
    const [dir, gap] = this.anchor(point, preferred, size);
    return label(id, dir, letter, size, gap);
  }
  origin() {
    const [x, y] = this.pixel([0, 0]);
    const options: Candidate<XY>[] = [];
    for (const [i, [u, v]] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].entries()) {
      for (const [ox, oy] of [
        [13, 14],
        [14, 19],
        [19, 13],
        [12, 24],
        [24, 12],
        [13, 33],
        [33, 13],
        [13, 40],
        [40, 13],
      ]) {
        const a = u * ox,
          b = v * oy;
        options.push({
          box: {x: x + a, y: y + b, w: 15, h: 15},
          item: [clean(a / this.s), clean(b / this.s)],
          cost: (ox + oy - 27) * 0.18 + i * 0.95,
        });
      }
    }
    const [a, b] = this.put(options);
    return "origin: Text(x=" + a + ", y=" + b + ', text="$\\mathrm{O}$", visible=true, isLatex=true)';
  }
  formula(id: string, tex: string, points: XY[], w = 73, h = 24) {
    const options: Candidate<XY>[] = [];
    for (const [i, point] of points.entries()) {
      const [x, y] = this.pixel(point);
      for (const dir of directions) {
        const [u, v] = unit(dir);
        for (const gap of [7, 14, 23, 38]) {
          const p = x + u * (gap + w / 2),
            q = y + v * (gap + h / 2);
          options.push({
            box: {x: p, y: q, w, h},
            item: [clean(this.start[0] + p / this.s), clean(this.start[1] + q / this.s)],
            cost: gap * 0.09 + i * 0.22 + (u && v ? 0.16 : 0),
          });
        }
      }
    }
    const [x, y] = this.put(options);
    return `${id}: Text(x=${x}, y=${y}, text="$${tex}$", visible=true, isLatex=true)`;
  }
}
