import { t as tr } from "../i18n/index.js";
import type {HorizonLayout} from "./strata-geometry.js";
import type {StrataMark} from "./strata-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {curvePath, splitSegment, type CurveKnot} from "../graphics/cubic.js";

function cut(line: HorizonLayout, x: number) {
  let knots = line.knots;
  const j = knots.findIndex((q) => q.x >= x);
  if (knots[j].x !== x) knots = splitSegment(knots, j - 1, (x - knots[j - 1].x) / (knots[j].x - knots[j - 1].x));
  return [knots.slice(0, j + 1), knots.slice(j)];
}
function reverse(a: CurveKnot[]) {
  return a
    .slice()
    .reverse()
    .map((p) => ({...p, in: p.out, out: p.in}));
}
function path(a: CurveKnot[], b: CurveKnot[]) {
  return curvePath(a) + "L" + curvePath(reverse(b)).slice(1) + "Z";
}

export function faultGeometry(m: StrataMark, contacts: HorizonLayout[]) {
  const f = m.fault;
  if (!f) return;
  const first = m.beds.findIndex((v) => v.id === f.first),
    last = m.beds.findIndex((v) => v.id === f.last);
  if (first < 0 || last < first) throw Error(tr('단층이 가로지르는 지층의 순서를 확인해 주세요.'));
  const width = m.width,
    top = contacts[first],
    bottom = contacts[last + 1],
    dy = f.throw ?? 0;
  if ([f.startX, f.endX].some((v) => v < 0 || v > width)) throw Error(tr('단층의 양끝은 단면의 너비 안에 있어야 합니다.'));
  function exit(x: number, i: number, t: number | undefined, normal: number) {
    const u = x === 0 || x === width ? (t ?? normal) : normal;
    return {x, y: contacts[i].at(x) * (1 - u) + contacts[i + 1].at(x) * u};
  }
  const start = exit(f.startX, first, f.startAt, 0),
    end = exit(f.endX, last, f.endAt, 1);
  const w = end.x - start.x,
    h = end.y - start.y,
    len = Math.hypot(w, h);
  if (h < 0.001) throw Error(tr('단층의 아래쪽 끝을 위쪽 끝보다 낮게 놓아 주세요.'));
  const dx = f.along ? (dy * w) / h : 0;
  if (Math.abs(dx) > width * 4) throw Error(tr('단층 기울기에 비해 낙차가 큽니다.'));
  const localX = (x: number) => Math.max(0, Math.min(width, x - dx));
  function shifted(line: HorizonLayout, dy: number) {
    const knots = line.knots.map((p) => ({...p, x: p.x + dx, y: p.y + dy}));
    if (dx > 0) knots.unshift({x: 0, y: knots[0].y});
    if (dx < 0) knots.push({x: width, y: knots.at(-1)!.y});
    return knots;
  }
  const center = {x: (end.x + start.x) / 2, y: (end.y + start.y) / 2};
  const leftEdge = cut(top, start.x),
    rightEdge = cut(bottom, end.x);
  // Include the short vertical segment to the edge for a partial endpoint.
  const through = "L" + [start.x, start.y] + "L" + [end.x, end.y];
  const left = curvePath(leftEdge[0]) + through + "L" + curvePath(reverse(rightEdge[0])).slice(1) + "Z",
    right = path(leftEdge[1], rightEdge[1]).slice(0, -1) + "L" + [end.x, end.y] + "L" + [start.x, start.y] + "Z";
  const xAt = (y: number) => start.x + ((y - start.y) * w) / h;
  const between = (p: Point) => p.y >= top.at(p.x) && p.y <= bottom.at(p.x);
  const rightOf = (p: Point) => p.x > xAt(p.y);
  const live = (i: number) => first < i && i <= last;
  const shift = (p: Point) => (between(p) && rightOf(p) ? dy : 0);
  const edgePoint = (i: number, x: number) => {
    const y = contacts[i].at(x);
    if (!live(i) || !dy) return {x, y};
    if (!rightOf({x, y})) return {x, y};
    const q = {x: x === width ? width : x + dx, y: (x === width ? contacts[i].at(localX(width)) : y) + dy};
    if (q.x < 0 || q.x > width) return;
    return between(q) && rightOf(q) ? q : undefined;
  };
  // A displaced contact can appear twice under the cursor, one on each side.
  // Keep the original x as well as the visible point so edits land on the curve.
  function contactAt(i: number, x: number, near?: number) {
    const surface = contacts[i],
      y = surface.at(x);
    const plain = {x, y, original: x};
    if (!live(i) || !dy) return plain;
    const original = localX(x),
      moved = {x, y: surface.at(original) + dy, original};
    const a = !rightOf(plain),
      b = between(moved) && rightOf(moved);
    if (a && (!b || near === undefined || Math.abs(near - y) <= Math.abs(near - moved.y))) return plain;
    if (b) return moved;
  }
  function edges(i: number) {
    const h = contacts[i];
    if (!live(i) || !dy) return [{d: h.d, offset: 0, clip: undefined}];
    return [
      {d: h.d, offset: 0, clip: left},
      {d: curvePath(shifted(h, dy)), offset: dy, clip: right},
    ];
  }
  function faces(i: number, end = i) {
    const roof = contacts[i],
      floor = contacts[end + 1],
      d = roof.d + "L" + floor.back + "Z";
    if (!dy || i < first || i > last) return [{d, offset: 0, clip: undefined}];
    // Keep the envelope fixed. Where a block drops, expose the uppermost bed
    // up to its roof. Where it rises, extend the last bed down to its floor.
    const level = (y: number) => [
      {x: 0, y},
      {x: width, y},
    ];
    const a = i === first ? level(Math.min(top.lo, top.lo + dy)) : shifted(roof, dy);
    const b = end === last ? level(Math.max(bottom.hi, bottom.hi + dy)) : shifted(floor, dy);
    return [
      {d, offset: 0, clip: left},
      {d: path(a, b), offset: dy, clip: right},
    ];
  }
  // Intersect an overlying body with a contiguous range of exposed beds.
  // The outer mask only applies inside the fault's own span.
  function bands(i: number, j: number) {
    const full = (a: number, b: number) => ({d: path(contacts[a].knots, contacts[b + 1].knots), clip: undefined});
    if (!dy || (!live(i) && !live(j + 1))) return [full(i, j)];
    return [
      ...(i < first ? [full(i, first - 1)] : []),
      ...faces(Math.max(first, i), Math.min(last, j)),
      ...(j > last ? [full(last + 1, j)] : []),
    ];
  }
  const angle = (Math.atan2(h, w) * 180) / Math.PI;
  const arrow = (side: number, s: number, r: number) => ({
    x: center.x + (side * h * r + s * w * r) / len,
    y: center.y + (-side * w * r + s * h * r) / len,
  });
  return {
    f,
    first,
    last,
    dy,
    dx,
    localX,
    top,
    bottom,
    start,
    end,
    center,
    left,
    right,
    w,
    h,
    len,
    angle,
    between,
    rightOf,
    contactAt,
    bands,
    edgePoint,
    shift,
    faces,
    edges,
    arrow,
  };
}

export type FaultLayout = NonNullable<ReturnType<typeof faultGeometry>>;
export function bedAt(contacts: HorizonLayout[], fault: FaultLayout | undefined, p: Point) {
  if (fault?.between(p) && fault.rightOf(p)) {
    const y = p.y - fault.dy;
    for (let i = fault.first; i < fault.last; i++) if (y < contacts[i + 1].at(fault.localX(p.x))) return i;
    return fault.last;
  }
  return contacts.findIndex((a, i) => i < contacts.length - 1 && p.y >= a.at(p.x) && p.y <= contacts[i + 1].at(p.x));
}
