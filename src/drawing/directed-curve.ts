import {delta} from "../graphics/geometry-clip.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
import type {DiagramPainter} from "../graphics/diagram.js";
import {offsetPoint} from "../graphics/diagram-vector.js";
import {offsetLabel, type OffsetLabel} from "../graphics/diagram-label.js";
import {cubicSegment} from "../graphics/cubic.js";

export interface DirectedCurve {
  id: string;
  from: string;
  to: string;
  /** Local drawing-space vectors from the start and end to their respective controls. */
  out?: DiagramPoint;
  in?: DiagramPoint;
  /** Parametric location of the centre of the arrow. */
  at?: number;
  arrow?: boolean;
  headSize?: number;
  strokeWidth?: number;
  dash?: number[];
  label?: OffsetLabel;
  labelAt?: number;
}
export function directedCurve(c: DirectedCurve, a: DiagramPoint, b: DiagramPoint, fs: number) {
  const start = {x: a.x, y: a.y, out: c.out},
    end = {x: b.x, y: b.y, in: c.in};
  const segment = cubicSegment(start, end);
  const {at = 0.5, headSize = fs * 0.49, labelAt = at} = c;
  const pos = segment.at(at),
    angle = segment.angle(at),
    label = segment.at(labelAt);
  const base = offsetPoint(pos, angle, -headSize * 0.53),
    tip = offsetPoint(pos, angle, headSize * 0.47);
  const path = "M" + [a.x, a.y] + segment.command;
  return {curve: c, a, b, segment, headSize, path, at, angle, pos, base, tip, label, mid: segment.at(0.5)};
}
export type CurveLayout = ReturnType<typeof directedCurve>;
export function paintDirectedCurve(p: DiagramPainter, layout: CurveLayout, fs: number, reverse = false) {
  const {curve: c, path, headSize, base, tip, label} = layout;
  p.path(path, c.strokeWidth ?? p.strokeWidth, undefined, "black", "round", c.dash);
  if (c.arrow !== false) p.arrow(reverse ? tip : base, reverse ? base : tip, 0, headSize, headSize * 0.79);
  offsetLabel(p, c.label, label, fs, 0, -fs * 0.82);
}

/** Project on the closest section even for curves which double back. */
export function nearestCurveParameter(layout: Pick<CurveLayout, "segment">, q: DiagramPoint) {
  const distance = (t: number) => {
    const p = layout.segment.at(t);
    return (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  };
  let best = 0;
  for (let i = 1; i <= 48; i++) if (distance(i / 48) < distance(best)) best = i / 48;
  let lo = Math.max(best - 1 / 48, 0),
    hi = Math.min(best + 1 / 48, 1);
  for (let i = 0; i < 32; i++) {
    const a = (2 * lo + hi) / 3,
      b = (lo + 2 * hi) / 3;
    if (distance(a) < distance(b)) hi = b;
    else lo = a;
  }
  return (lo + hi) / 2;
}

export function reverseCurve(c: DirectedCurve): DirectedCurve {
  const {out: outgoing, in: incoming, at, labelAt, ...rest} = c;
  return {
    ...rest,
    from: c.to,
    to: c.from,
    ...(outgoing && {in: outgoing}),
    ...(incoming && {out: incoming}),
    ...(at !== undefined && {at: 1 - at}),
    ...(labelAt !== undefined && {labelAt: 1 - labelAt}),
  };
}

export function bendProcess({curve, segment: s}: CurveLayout, t: number, dx: number, dy: number) {
  // Both controls contribute with total weight 3t(1−t). Move them in tandem so
  // that the picked position follows the pointer exactly, keeping both ends fixed.
  t = Math.max(0.1, Math.min(0.9, t));
  const shift = 3 * t * (1 - t);
  const out = delta(s.c, s.a),
    incoming = delta(s.d, s.b);
  return {
    ...curve,
    out: {x: out.x + dx / shift, y: out.y + dy / shift},
    in: {x: incoming.x + dx / shift, y: incoming.y + dy / shift},
  };
}
