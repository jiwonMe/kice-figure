import type {HorizonLayout} from "./strata-geometry.js";
import type {StrataMark} from "./strata-types.js";
import type {DiagramPoint as Point} from "./diagram-types.js";
import {curvePath, splitSegment, type CurveKnot} from "./cubic.js";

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
const shifted = (line: HorizonLayout, dy: number) => line.knots.map((p) => ({...p, y: p.y + dy}));

export function faultGeometry(m: StrataMark, contacts: HorizonLayout[]) {
  const f = m.fault;
  if (!f) return;
  const first = m.beds.findIndex((v) => v.id === f.first),
    last = m.beds.findIndex((v) => v.id === f.last);
  if (first < 0 || last < first) throw Error("단층이 가로지르는 지층의 순서를 확인해 주세요.");
  const width = m.width,
    top = contacts[first],
    bottom = contacts[last + 1],
    dy = f.throw ?? 0;
  if ([f.startX, f.endX].some((v) => v < 0 || v > width)) throw Error("단층의 양끝은 단면의 너비 안에 있어야 합니다.");
  const start = {x: f.startX, y: top.at(f.startX)},
    end = {x: f.endX, y: bottom.at(f.endX)};
  const w = end.x - start.x,
    h = end.y - start.y,
    len = Math.hypot(w, h);
  if (h < 0.001) throw Error("단층의 아래쪽 끝을 위쪽 끝보다 낮게 놓아 주세요.");
  const center = {x: (end.x + start.x) / 2, y: (end.y + start.y) / 2};
  const leftEdge = cut(top, start.x),
    rightEdge = cut(bottom, end.x);
  const left = path(leftEdge[0], rightEdge[0]),
    right = path(leftEdge[1], rightEdge[1]);
  const xAt = (y: number) => start.x + ((y - start.y) * w) / h;
  const between = (p: Point) => p.y >= top.at(p.x) && p.y <= bottom.at(p.x);
  const rightOf = (p: Point) => p.x > xAt(p.y);
  const live = (i: number) => first < i && i <= last;
  const shift = (p: Point) => (between(p) && rightOf(p) ? dy : 0);
  const edgePoint = (i: number, x: number) => {
    const y = contacts[i].at(x);
    if (!live(i) || !dy) return {x, y};
    if (!rightOf({x, y})) return {x, y};
    const q = {x, y: y + dy};
    return between(q) && rightOf(q) ? q : undefined;
  };
  function edges(i: number) {
    const h = contacts[i];
    if (!live(i) || !dy) return [{d: h.d, offset: 0, clip: undefined}];
    return [
      {d: h.d, offset: 0, clip: left},
      {d: curvePath(shifted(h, dy)), offset: dy, clip: right},
    ];
  }
  function faces(i: number) {
    const roof = contacts[i],
      floor = contacts[i + 1],
      d = roof.d + "L" + floor.back + "Z";
    if (!dy || i < first || i > last) return [{d, offset: 0, clip: undefined}];
    // Keep the envelope fixed. Where a block drops, expose the uppermost bed
    // up to its roof. Where it rises, extend the last bed down to its floor.
    const level = (y: number) => [
      {x: 0, y},
      {x: width, y},
    ];
    const a = i === first ? level(Math.min(top.lo, top.lo + dy)) : shifted(roof, dy);
    const b = i === last ? level(Math.max(bottom.hi, bottom.hi + dy)) : shifted(floor, dy);
    return [
      {d, offset: 0, clip: left},
      {d: path(a, b), offset: dy, clip: right},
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
    for (let i = fault.first; i < fault.last; i++) if (y < contacts[i + 1].at(p.x)) return i;
    return fault.last;
  }
  return contacts.findIndex((a, i) => i < contacts.length - 1 && p.y >= a.at(p.x) && p.y <= contacts[i + 1].at(p.x));
}
