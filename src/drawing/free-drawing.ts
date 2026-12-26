import { t as tr } from "../i18n/index.js";
import type {ContourDrawingMark} from "./contour-types.js";
import type {CurveKnot} from "../graphics/cubic.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {shapeDraft} from "./shape-transform.js";

export type ShapeTool = "ellipse" | "triangle" | "polygon" | "star";
const round = (v: number) => Math.round(v * 1000) / 1000;
const pt = (x: number, y: number) => ({x: round(x), y: round(y)});
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const names = {ellipse: tr("타원"), triangle: tr("삼각형"), polygon: tr("다각형"), star: tr("별")};

/** Store relative coordinates, including tangent vectors. A later move changes only the origin. */
export function outlineMark(knots: CurveKnot[], closed = false, title = tr("펜 경로"), unit = 1): ContourDrawingMark {
  if (knots.length < 2) throw Error(tr('경로에 두 점 이상이 필요합니다.'));
  const origin = pt(knots[0].x, knots[0].y);
  const points = knots.map((k, i) => {
    const p: CurveKnot = pt(k.x - origin.x, k.y - origin.y);
    if (k.in && (closed || i)) p.in = pt(k.in.x, k.in.y);
    if (k.out && (closed || i !== knots.length - 1)) p.out = pt(k.out.x, k.out.y);
    if (p.in && p.out && k.smooth) p.smooth = true;
    return p;
  });
  return {
    type: "contourDrawing",
    ...origin,
    fontSize: round(18 * unit),
    strokeWidth: round(1.35 * unit),
    shapes: [{id: "S1", title, knots: points, ...(closed && {closed: true})}],
  };
}
export function shapeOutline(
  kind: ShapeTool,
  x: number,
  y: number,
  dx: number,
  dy: number,
  shift = false,
  center = false,
  unit = 1,
  sides = 6,
) {
  if (Math.hypot(dx, dy) < 3 * unit) {
    dx = 110 * unit;
    dy = (kind === "ellipse" ? 68 : 100) * unit;
    center = false;
    x -= dx / 2;
    y -= dy / 2;
  }
  const [a, b, w, h] = shapeDraft("rect", x, y, dx, dy, shift, center);
  const cx = a + w / 2,
    cy = b + h / 2,
    rx = Math.max(Math.abs(w) / 2, 0.5),
    ry = Math.max(Math.abs(h) / 2, 0.5);
  const knots: CurveKnot[] = [];
  if (kind === "ellipse") {
    const k = 0.5522847498307936;
    for (let i = 0; i < 4; i++) {
      const t = ((i - 1) * Math.PI) / 2;
      const u = -Math.sin(t) * rx * k,
        v = Math.cos(t) * ry * k;
      knots.push({...pt(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry), in: pt(-u, -v), out: pt(u, v), smooth: true});
    }
  } else {
    const n = kind === "triangle" ? 3 : kind === "star" ? 10 : Math.max(3, Math.min(32, Math.trunc(sides)));
    const vectors = Array.from({length: n}, (_, i) => {
      const r = kind === "star" && i % 2 ? 0.43 : 1,
        t = (2 * i * Math.PI) / n - Math.PI / 2;
      return {x: r * Math.cos(t), y: r * Math.sin(t)};
    });
    const axis = (key: "x" | "y") => {
      const values = vectors.map((p) => p[key]),
        min = Math.min(...values),
        max = Math.max(...values);
      return (v: number) => (2 * (v - min)) / (max - min) - 1;
    };
    const tx = axis("x"),
      ty = axis("y");
    for (const p of vectors) knots.push(pt(cx + rx * tx(p.x), cy + ry * ty(p.y)));
  }
  const mark = outlineMark(knots, true, names[kind], unit);
  mark.shapes[0].fill = "#d9d9d9";
  return mark;
}

/** Discard only samples within the chosen screen-space deviation of a segment. */
export function simplifyStroke(points: Point[], tolerance: number) {
  if (points.length < 3) return points.slice();
  const keep = new Set([0, points.length - 1]);
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop()!,
      a = points[i],
      b = points[j],
      dx = b.x - a.x,
      dy = b.y - a.y;
    const len = dx * dx + dy * dy;
    let best = -1,
      max = tolerance;
    for (let k = i + 1; k < j; k++) {
      const x = points[k].x - a.x,
        y = points[k].y - a.y;
      const t = len ? Math.max(0, Math.min(1, (x * dx + y * dy) / len)) : 0;
      const d = Math.hypot(x - t * dx, y - t * dy);
      if (d > max) {
        best = k;
        max = d;
      }
    }
    if (best < 0) continue;
    keep.add(best);
    stack.push([i, best], [best, j]);
  }
  return points.filter((_, i) => keep.has(i));
}

/** Fit short collinear controls across successive freehand samples, with no overshoot at sharp turns. */
export function pencilKnots(points: Point[], zoom: number, closed = false) {
  const reduced = simplifyStroke(points, 1.15 / zoom);
  if (closed && reduced.length > 3 && distance(reduced[0], reduced.at(-1)!) < 7 / zoom) reduced.pop();
  const n = reduced.length;
  return reduced.map((q, i): CurveKnot => {
    const a = reduced[(i + n - 1) % n],
      b = reduced[(i + 1) % n];
    const k: CurveKnot = pt(q.x, q.y);
    if (!closed && (i === 0 || i === n - 1)) return k;
    const before = distance(a, q),
      after = distance(q, b),
      chord = distance(a, b);
    if (chord < 0.01 || chord * chord <= before * before + after * after) return k;
    const x = (b.x - a.x) / (chord * 3),
      y = (b.y - a.y) / (chord * 3);
    k.in = pt(-x * before, -y * before);
    k.out = pt(x * after, y * after);
    k.smooth = true;
    return k;
  });
}
