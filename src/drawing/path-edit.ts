import type {ContourDrawingMark, DrawingContour} from "./contour-types.js";
import type {CurveKnot} from "../graphics/cubic.js";
import {contourPart, editContourKnot} from "./contour-edit.js";
import {contourShape} from "./contour-geometry.js";
import {nextId} from "../science-edit.js";

type Drawing = ContourDrawingMark;
type Stroke = DrawingContour;
type Action = "smooth" | "corner" | "free" | "split" | "reverse" | "open" | "close" | "join" | "edit" | "all";
export type PathEdit = {mark: Drawing; keys: string[]};
const shapeKey = (s: Stroke) => "shapes:" + s.id;
const pointKey = (i: number, j: number) => "knots:" + i + ":" + j;
const distance = (a: CurveKnot, b: CurveKnot) => Math.hypot(a.x - b.x, a.y - b.y);
const first = (s: Stroke) => s.knots[0];
const last = (s: Stroke) => s.knots.at(-1)!;
const coincident = (a: CurveKnot, b: CurveKnot) => distance(a, b) < 1e-6;

function reverse(knots: CurveKnot[]) {
  return knots
    .slice()
    .reverse()
    .map(({in: a, out: b, ...k}) => ({...k, ...(b && {in: b}), ...(a && {out: a})}));
}
function uncap(knots: CurveKnot[]) {
  const points = knots.map((k) => ({...k}));
  delete points[0].in;
  delete points.at(-1)!.out;
  return points;
}

function fuse(a: CurveKnot, b: CurveKnot): CurveKnot {
  const c: CurveKnot = {x: a.x, y: a.y};
  if (a.in) c.in = a.in;
  if (b.out) c.out = b.out;
  if (c.in && c.out && a.smooth && b.smooth) {
    const {x, y} = c.in,
      u = c.out.x,
      v = c.out.y;
    if (x * u + y * v < 0 && Math.abs(x * v - y * u) < 1e-6 * Math.hypot(x, y) * Math.hypot(u, v)) c.smooth = true;
  }
  return c;
}
export function closeStroke(shape: Stroke): Stroke {
  const knots = shape.knots;
  if (shape.closed || knots.length < 3) return shape;
  if (coincident(first(shape), last(shape)))
    return {...shape, closed: true, knots: [fuse(last(shape), first(shape)), ...knots.slice(1, -1)]};
  return {...shape, closed: true};
}
/** Keep the printed caption in place as the path's bounding box changes. */
function followLabel(after: Stroke, before: Stroke) {
  if (!before.label) return after;
  const old = contourShape(before).center,
    now = contourShape(after).center;
  const dx = old.x + (before.label.dx ?? 0) - now.x,
    dy = old.y + (before.label.dy ?? 0) - now.y;
  return {...after, label: {...before.label, dx, dy}};
}
/** Cut at the anchor. A closed curve becomes one open path with coincident ends.
 * Keep the incoming and outgoing cubic segments unchanged on both sides. */
export function splitStroke(m: Drawing, i: number, j: number): PathEdit | undefined {
  const s = m.shapes[i],
    k = s?.knots;
  if (!k?.[j] || (!s.closed && (!j || j === k.length - 1))) return;
  const shapes = m.shapes.slice();
  if (s.closed) {
    const knots = uncap([...k.slice(j), ...k.slice(0, j + 1)]);
    shapes[i] = {...s, knots};
    delete shapes[i].closed;
    return {mark: {...m, shapes}, keys: [pointKey(i, knots.length - 1)]};
  }
  const a = followLabel({...s, knots: uncap(k.slice(0, j + 1))}, s);
  const b = {...s, id: nextId(m.shapes, "s"), knots: uncap(k.slice(j))};
  delete b.label;
  shapes.splice(i, 1, a, b);
  return {mark: {...m, shapes}, keys: [pointKey(i, j), pointKey(i + 1, 0)]};
}
/** The first path supplies the stroke style. A specified endpoint wins over distance. */
export function joinStrokes(a: Stroke, b: Stroke, startA?: boolean, startB?: boolean): Stroke | undefined {
  if (a.closed || b.closed || (a.label && b.label)) return;
  let best = Infinity,
    path: CurveKnot[] | undefined;
  for (const ra of [false, true])
    for (const rb of [false, true]) {
      if ((startA !== undefined && ra !== startA) || (startB !== undefined && rb === startB)) continue;
      const p = ra ? first(a) : last(a),
        q = rb ? last(b) : first(b),
        d = distance(p, q);
      if (d >= best) continue;
      const left = ra ? reverse(a.knots) : a.knots,
        right = rb ? reverse(b.knots) : b.knots;
      path = coincident(p, q)
        ? [...left.slice(0, -1), fuse(left.at(-1)!, right[0]), ...right.slice(1)]
        : [...left, ...right];
      best = d;
    }
  if (!path) return;
  return followLabel({...a, knots: path}, a.label ? a : b);
}
/** Additional knots are in this drawing's local space, beginning at the picked endpoint.
 * Reverse only the new portion when the stroke is extended from its first point. */
export function extendStroke(s: Stroke, start: boolean, tail: CurveKnot[], closed = false): Stroke {
  if (s.closed || !tail.length) return s;
  const extra = tail.slice(1);
  const origin = start ? first(s) : last(s);
  const tangent = tail[0].out;
  const join = {...origin};
  if (tangent) {
    if (start) join.in = tangent;
    else join.out = tangent;
    delete join.smooth;
  }
  const knots = start ? [...reverse(extra), join, ...s.knots.slice(1)] : [...s.knots.slice(0, -1), join, ...extra];
  const next = {...s, knots: closed ? knots : uncap(knots)};
  return closed ? closeStroke(next) : next;
}
export function strokeSelection(m: Drawing, keys: string[]) {
  const parts = keys.map((k) => contourPart(m, k));
  if (!keys.length && m.shapes.length === 1) parts.push(contourPart(m, shapeKey(m.shapes[0])));
  const a = parts[0];
  if (!a || !parts.every((q) => q?.kind === "shapes" || q?.kind === "knots")) return;
  const i = a.i,
    s = m.shapes[i],
    one = parts.length === 1,
    same = parts.every((q) => q!.i === i);
  const points = parts.every((q) => q!.kind === "knots");
  const selected = points ? parts.map((p) => p!.j) : [];
  const endpoint = (q: NonNullable<typeof a>) =>
    q.kind === "knots" && !m.shapes[q.i].closed && (q.j === 0 || q.j === m.shapes[q.i].knots.length - 1);
  const start = (p: NonNullable<typeof a>) => (p.kind === "knots" ? p.j === 0 : undefined);
  const two = parts.length === 2 && parts.every((q) => q!.kind === "shapes" || endpoint(q!));
  const b = parts[1];
  const join = !!(two && b && !same && !s.closed && !m.shapes[b.i].closed && !(s.label && m.shapes[b.i].label));
  const canCut = one && points && !endpoint(a);
  const canExtend = one && !s.closed && (!points || endpoint(a));
  const canClose =
    same &&
    !s.closed &&
    s.knots.length >= 3 &&
    (!points || one || (two && selected.includes(0) && selected.includes(s.knots.length - 1)));
  function edit(cmd: Action): PathEdit | undefined {
    const shapes = m.shapes.slice();
    const replace = (v: Stroke, nextKeys = [shapeKey(v)]) => {
      shapes[i] = v;
      return {mark: {...m, shapes}, keys: nextKeys};
    };
    switch (cmd) {
      case "edit":
        return {mark: m, keys: [shapeKey(s)]};
      case "all":
        return {mark: m, keys: s.knots.map((_, j) => pointKey(i, j))};
      case "smooth":
      case "free":
      case "corner": {
        if (!points) return;
        for (const p of parts) shapes[p!.i] = editContourKnot(shapes[p!.i], p!.j, cmd);
        return {mark: {...m, shapes}, keys};
      }
      case "reverse":
        return one ? replace({...s, knots: reverse(s.knots)}) : undefined;
      case "split":
        return canCut ? splitStroke(m, i, a!.j) : undefined;
      case "open": {
        if (!one || !s.closed) return;
        const v = {...s};
        delete v.closed;
        return replace(v);
      }
      case "close":
        return canClose ? replace(closeStroke(s)) : undefined;
      case "join": {
        if (!join || !b) return;
        const joined = joinStrokes(s, m.shapes[b.i], start(a!), start(b));
        if (!joined) return;
        const result = replace(joined);
        shapes.splice(b.i, 1);
        return result;
      }
    }
  }
  return {i, s, one, points, same, canCut, canClose, canExtend, fromStart: start(a) ?? false, join, edit};
}
export type StrokeSelection = NonNullable<ReturnType<typeof strokeSelection>>;
export type StrokeAction = Action;
