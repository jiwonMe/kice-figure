import svgpath from "svgpath";
import type {Gradient} from "vega";
import {ellipse} from "../graphics/projected.js";
import type {DiagramAnnotation} from "../graphics/diagram-types.js";
import type {FigureMark} from "../types.js";
import {drawing} from "./contours.js";
import type {Settings} from "./catalog.js";
import type {Run, Values} from "./model.js";

export const sceneWidth = 960, sceneHeight = 288;
export const ink = "#191919", gray = "#999", paper = "white", pale = "#ededed", silver = "#ccc";
export const guide = [5, 4];
export interface Stroke {
  d: string;
  width: number;
  stroke: string;
  fill?: string | Gradient;
  dash?: number[];
  group?: string;
  transform?: string;
}
export type Target = {
  key: string; x: number; y: number; w: number; h: number;
  direction: "x" | "y"; span: number; select?: number;
};
export type Diagram = (p: Picture, s: Settings, x: number, v: Values, run: Run) => void;

/** The assembly list is the printable, editable scene. Only the hit regions
 * belong to the studio and stay out of the document. */
export class Picture {
  private layers: FigureMark[] = [];
  private notes: DiagramAnnotation[] = [];
  private paths: Stroke[] = [];
  private names = new Map<string, number>();
  targets: Target[] = [];
  backdrop?: {count: number; key: string};
  private group?: string;

  private insert(mark: FigureMark) {
    const title = mark.name ?? "실험 도구", n = (this.names.get(title) ?? 0) + 1;
    this.names.set(title, n);
    if (n > 1) mark.name = title + " " + n;
    this.layers.push(mark);
  }
  private flush() {
    if (!this.paths.length) return;
    const mark = drawing(this.paths[0].group ?? "보조선", this.paths);
    if (mark.shapes.length) this.insert(mark);
    this.paths = [];
  }
  use(mark: FigureMark) {
    this.flush();
    this.insert(mark);
  }
  // The studio can retain the already-painted prefix during playback.
  // This never flattens the layers or adds a cache field to the saved group.
  keepBackground(key = "") {
    this.flush();
    this.backdrop = {count: this.layers.length, key};
  }
  component<T>(name: string, build: (p: Picture) => T) {
    const inner = new Picture();
    const result = build(inner);
    const marks = inner.finish();
    this.use({type: "group", name, marks, encode: {update: {x: {value: 0}, y: {value: 0}}}});
    return result;
  }
  finish() {
    this.flush();
    if (this.notes.length) {
      this.insert({type: "drawingGuide", name: "기호와 설명", x: 0, y: 0, annotations: this.notes});
      this.notes = [];
    }
    return this.layers;
  }
  stroke(path: Stroke) {
    if (this.paths[0]?.group !== path.group) this.flush();
    this.paths.push(path);
  }
  part(name: string, draw: () => void) {
    const before = this.group;
    this.group = name;
    draw();
    this.group = before;
  }
  path(d: string, width = 1.5, fill?: string | Gradient, stroke = ink, dash?: number[]) {
    if (d) this.stroke({d, width, fill, stroke, dash, group: this.group});
  }
  line(a: number, b: number, c: number, d: number, width = 1.4, stroke = ink, dash?: number[]) {
    this.path("M" + [a, b] + "L" + [c, d], width, undefined, stroke, dash);
  }
  rect(x: number, y: number, w: number, h: number, fill = paper, width = 1.5, radius = 0, stroke = ink) {
    if (w <= 0 || h <= 0) return;
    const r = Math.min(radius, w / 2, h / 2), a = w - 2 * r, b = h - 2 * r;
    this.path("M" + [x + r, y] + (r
      ? "h" + a + "q" + [r, 0, r, r] + "v" + b + "q" + [0, r, -r, r] +
        "h" + -a + "q" + [-r, 0, -r, -r] + "v" + -b + "q" + [0, -r, r, -r] + "Z"
      : "h" + w + "v" + h + "h" + -w + "Z"), width, fill, stroke);
  }
  oval(x: number, y: number, rx: number, ry: number, fill = paper, width = 1.5, stroke = ink) {
    this.path(ellipse({x, y}, rx, ry), width, fill || undefined, stroke);
  }
  dot(x: number, y: number, r: number, fill = ink, width = 1.3, stroke = ink) {
    this.oval(x, y, r, r, fill, width, stroke);
  }
  label(x: number, y: number, text: string, fontSize = 19, align: "left" | "center" | "right" = "center", halo = 0) {
    if (text) this.notes.push({x, y, text, fontSize, align, ...(halo && {haloWidth: halo})});
  }
  arrow(x: number, y: number, x2: number, y2: number, width = 1.7, both = false, color = ink) {
    const distance = Math.hypot(x2 - x, y2 - y);
    if (!distance) return;
    const length = Math.min(8 + width * 1.45, distance / (both ? 3 : 1.5));
    const wide = Math.min(length * 0.4, width + 3);
    const a = (x2 - x) / distance, b = (y2 - y) / distance;
    const head = (u: number, v: number, f: number) => {
      const dx = f * a * length, dy = f * b * length;
      this.path("M" + [u, v] + "L" + [u - dx + wide * b, v - dy - wide * a] +
        "L" + [u - dx * 0.8, v - dy * 0.8] + "L" + [u - dx - wide * b, v - dy + wide * a] + "Z", 0, color);
    };
    this.line(x + (both ? 0.7 * a * length : 0), y + (both ? 0.7 * b * length : 0),
      x2 - 0.7 * a * length, y2 - 0.7 * b * length, width, color);
    head(x2, y2, 1);
    if (both) head(x, y, -1);
  }
  leader(x: number, y: number, x2: number, y2: number, text: string, size = 19) {
    const side = x2 > x ? 1 : -1;
    this.path("M" + [x, y] + "L" + [x2, y2] + "h" + side * 10, 1.05);
    this.label(x2 + side * 15, y2, text, size, side === 1 ? "left" : "right", 3);
  }
  // A positive vertical drag span means the value increases upwards.
  target(key: string, x: number, y: number, w: number, h: number, direction: "x" | "y" = "x", span = 180, select?: number) {
    this.targets.push({key, x, y, w, h, direction, span, select});
  }
}

export const place = (d: string, x: number, y: number, k = 1, ky = k) =>
  svgpath(d).scale(k, ky).translate(x, y).round(3).toString();

export function ground(p: Picture, from: number, to: number, y: number) {
  let d = "";
  for (let x = from + 10; x < to; x += 14) d += "M" + [x, y] + "l-7 8";
  p.path(d, 1, undefined, "#777");
  p.line(from, y, to, y, 1.8);
}

export function lens(p: Picture, x: number, y: number, cx: number, cy: number, r: number) {
  const d = Math.hypot(cx - x, cy - y), a = Math.atan2(y - cy, x - cx), b = Math.acos(r / d);
  const edge = (t: number) => [cx + r * Math.cos(t), cy + r * Math.sin(t)];
  p.path("M" + [x, y] + "L" + edge(a - b) + "L" + edge(a + b) + "Z", 0, "#e5e5e5");
  p.dot(cx, cy, r, paper, 1.6);
}
