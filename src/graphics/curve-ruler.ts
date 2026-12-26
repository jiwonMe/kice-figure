import { t as tr } from "../i18n/index.js";
import type {DiagramPoint as Point} from "./diagram-types.js";
import {cubicSegment, curvePath, type CurveKnot} from "./cubic.js";

const norm = (u: Point, v: Point) => Math.hypot(u.x - v.x, u.y - v.y);
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const xy = (p: Point) => p.x + "," + p.y;

/** Interpolate open and closed paths. Handles explicitly edited by the
 * author win over the chord-weighted tangent. */
export function roundedPath(nodes: CurveKnot[], closed = false) {
  const n = nodes.length;
  return nodes.map((p, i): CurveKnot => {
    if (p.in || p.out || p.smooth === false || n < 3) return p;
    const a = nodes[i - 1] ?? (closed ? nodes[n - 1] : p),
      b = nodes[i + 1] ?? (closed ? nodes[0] : p);
    const left = norm(p, a),
      right = norm(p, b);
    const f = (t: number) => ({x: (b.x - a.x) * t, y: (b.y - a.y) * t});
    const total = (left + right) * 3;
    if (total < 1e-7) return p;
    return {...p, ...(left && {in: f(-left / total)}), ...(right && {out: f(right / total)}), smooth: true};
  });
}

type Span = ReturnType<typeof cubicSegment>;
function part(s: Span, a: number, b: number) {
  const l = s.cut(a),
    r = s.cut(b),
    k = b - a;
  if (!s.a.out && !s.b.in) return "L" + xy(r.p);
  const ctrl = (p: ReturnType<Span["cut"]>, t: number) =>
    xy({x: p.p.x + (p.right.x - p.left.x) * t, y: p.p.y + (p.right.y - p.left.y) * t});
  return "C" + ctrl(l, k) + " " + ctrl(r, -k) + " " + xy(r.p);
}

/** Normalized arc-length lookup shared by print, label placement, attached
 * points and pointer projection. Keep the real cubics for the drawn paths. */
export function curveRuler(knots: CurveKnot[], closed = false) {
  if (knots.length < 2) throw Error(tr('선을 그리려면 두 점 이상이 필요합니다.'));
  const loop = closed ? [...knots, knots[0]] : knots;
  const spans = loop.slice(1).map((k, i) => cubicSegment(loop[i], k));
  const d = curvePath(loop) + (closed ? "Z" : "");
  let length = 0;
  const samples: {a: Point; b: Point; i: number; l: number; r: number; u: number; v: number}[] = [];
  for (const [i, s] of spans.entries()) {
    const steps =
      !s.a.out && !s.b.in
        ? 1
        : Math.max(10, Math.min(64, Math.ceil((norm(s.a, s.c) + norm(s.c, s.d) + norm(s.d, s.b)) / 3)));
    let a: Point = s.a;
    for (let j = 1; j <= steps; j++) {
      const b = j === steps ? s.b : s.at(j / steps);
      const l = length;
      length += norm(a, b);
      if (length > l) samples.push({a, b, i, l, r: length, u: (j - 1) / steps, v: j / steps});
      a = b;
    }
  }
  function find(f: number) {
    if (!length) return {i: 0, t: 0};
    const pos = clamp(f) * length;
    let lo = 0,
      hi = samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].r < pos) lo = mid + 1;
      else hi = mid;
    }
    const q = samples[lo];
    return {i: q.i, t: q.u + (q.v - q.u) * clamp((pos - q.l) / (q.r - q.l))};
  }
  function at(f: number) {
    const {i, t} = find(f);
    const p = spans[i].cut(t);
    return {...p.p, angle: (Math.atan2(p.right.y - p.left.y, p.right.x - p.left.x) * 180) / Math.PI};
  }
  function nearest(point: Point) {
    let best = Infinity,
      f = 0;
    for (const s of samples) {
      const u = s.b.x - s.a.x,
        v = s.b.y - s.a.y;
      const t = clamp(((point.x - s.a.x) * u + (point.y - s.a.y) * v) / (u * u + v * v));
      const error = (point.x - s.a.x - t * u) ** 2 + (point.y - s.a.y - t * v) ** 2;
      if (error < best) {
        best = error;
        f = (s.l + (s.r - s.l) * t) / length;
      }
    }
    const q = find(f);
    return {at: f, ...q, distance: norm(point, at(f))};
  }
  function slice(from: number, to: number) {
    if (from >= to || !length) return "";
    if (from <= 0 && to >= 1) return d;
    const a = find(from),
      b = find(to);
    let result = "M" + xy(spans[a.i].at(a.t));
    for (let i = a.i; i <= b.i; i++) result += part(spans[i], i === a.i ? a.t : 0, i === b.i ? b.t : 1);
    return result;
  }
  /** Intersect only this curve with the rotated label footprints. Mapping
   * the sampled chords back to arc lengths keeps the visible pieces cubic,
   * even at a loop's seam or where the trace doubles back on itself. */
  function visible(boxes: (Point & {angle: number; width: number; height: number})[], padding = 0) {
    if (!length) return [];
    if (!boxes.length) return [{start: 0, end: 1}];
    const windows = boxes.map(({x, y, width, height, angle}) => {
      const a = (angle * Math.PI) / 180,
        c = Math.cos(a),
        s = Math.sin(a);
      return {x, y, c, s, halfX: width * 0.5 + padding, halfY: height * 0.5 + padding};
    });
    const ink: {start: number; end: number}[] = [];
    let prev = 0;
    for (const {a, b, l, r} of samples) {
      const holes: {start: number; end: number}[] = [];
      for (const {x, y, c, s, halfX, halfY} of windows) {
        let t0 = 0,
          t1 = 1;
        const clip = (p: number, d: number, h: number) => {
          if (Math.abs(d) < 1e-10) return Math.abs(p) <= h;
          const u = (-h - p) / d,
            v = (h - p) / d;
          t0 = Math.max(t0, Math.min(u, v));
          t1 = Math.min(t1, Math.max(u, v));
          return t0 < t1;
        };
        if (
          !clip(c * (a.x - x) + s * (a.y - y), c * (b.x - a.x) + s * (b.y - a.y), halfX) ||
          !clip(c * (a.y - y) - s * (a.x - x), c * (b.y - a.y) - s * (b.x - a.x), halfY)
        )
          continue;
        holes.push({start: (l + t0 * (r - l)) / length, end: (l + t1 * (r - l)) / length});
      }
      for (const {start, end} of holes.sort((a, b) => a.start - b.start)) {
        if (start - prev > 1e-9) ink.push({start: prev, end: start});
        prev = Math.max(prev, end);
      }
    }
    if (prev < 1 - 1e-9) ink.push({start: prev, end: 1});
    return ink;
  }
  return {d, length, find, nearest, at, slice, visible};
}
export type CurveRuler = ReturnType<typeof curveRuler>;
