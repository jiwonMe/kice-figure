import type {CardStyle} from "./card-types.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
// The ray from the centre may hit a rounded corner. Find the intersection
// with the corner arc so even a transparent card has no line through its text.
export function cardEdge(dx: number, dy: number, width: number, height: number, corner = 0) {
  const u = Math.abs(dx),
    v = Math.abs(dy),
    rx = width / 2,
    ry = height / 2;
  if (u <= rx && v <= ry) return 1;
  const t = Math.min(rx / u, ry / v);
  const r = Math.min(corner, rx, ry),
    a = rx - r,
    b = ry - r;
  if (u * t <= a || v * t <= b || !r) return t;
  const d = u * u + v * v,
    dot = a * u + b * v;
  return (dot + Math.sqrt(Math.max(0, dot * dot - d * (a * a + b * b - r * r)))) / d;
}

export const cardSides = ["top", "right", "bottom", "left"] as const;
export type CardSide = (typeof cardSides)[number];
export type CardAnchor = {side: CardSide; at: number};
type Box = {width: number; height: number; fs: number};
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
function faces({width: w, height: h}: Box, p: DiagramPoint, edge: CardSide) {
  if (edge === "top") return p.y < -h / 2;
  if (edge === "bottom") return p.y > h / 2;
  return edge === "left" ? p.x < -w / 2 : p.x > w / 2;
}
function edgePoint(c: CardStyle, box: Box, edge: CardSide, pos: number) {
  const {width: w, height: h, fs} = box;
  const vertical = edge === "left" || edge === "right";
  const half = (vertical ? h : w) / 2;
  const room = half - Math.min(c.corner ?? 0, w / 2, h / 2);
  const base = c.connector === "wedge" ? Math.min(2 * room, c.tailWidth ?? fs * 0.72) : 0;
  const limit = room - base / 2;
  const along = clamp(pos, -limit, limit);
  return {
    x: vertical ? (edge === "left" ? -w : w) / 2 : along,
    y: vertical ? along : (edge === "top" ? -h : h) / 2,
    side: edge,
    at: 0.5 + along / (2 * half),
    tailAt: limit ? 0.5 + along / (2 * limit) : 0.5,
    base,
    vertical,
    elbow: c.connector === "elbow",
  };
}
// Keep a chosen attachment in relative paper coordinates when its card
// reflows. Once the point is behind that side, fall back to the facing side.
export function cardDock(c: CardStyle, box: Box, tip: DiagramPoint) {
  const {width: w, height: h} = box,
    {x, y} = tip;
  const t = cardEdge(x, y, w, h, c.corner);
  if (t >= 1) return;
  const saved = c.attachment;
  if (saved && faces(box, tip, saved.side)) {
    const length = saved.side === "left" || saved.side === "right" ? h : w;
    return edgePoint(c, box, saved.side, (saved.at - 0.5) * length);
  }
  const vertical = Math.abs(x) * h > Math.abs(y) * w;
  const side = vertical ? (x > 0 ? "right" : "left") : y > 0 ? "bottom" : "top";
  if (c.connector === "elbow") return edgePoint(c, box, side, 0);
  const q = edgePoint(c, box, side, (vertical ? y : x) * t);
  return q.base ? q : {...q, x: x * t, y: y * t};
}
export function moveDock(
  c: CardStyle,
  box: Box,
  tip: DiagramPoint,
  dx: number,
  dy: number,
  snap = false,
): CardAnchor | undefined {
  const original = cardDock(c, box, tip);
  if (!original) return;
  const x = original.x + dx,
    y = original.y + dy;
  let best: CardAnchor | undefined,
    score = Infinity;
  for (const side of cardSides) {
    if (!faces(box, tip, side)) continue;
    const q = edgePoint(c, box, side, side === "left" || side === "right" ? y : x);
    const d = Math.hypot(q.x - x, q.y - y);
    if (d < score) {
      score = d;
      best = {side, at: snap ? Math.round(q.at * 4) / 4 : Math.round(q.at * 10000) / 10000};
    }
  }
  return best;
}
type Dock = NonNullable<ReturnType<typeof cardDock>>;
function elbowPoint(q: Dock, tip: DiagramPoint) {
  return q.vertical ? {x: tip.x, y: q.y} : {x: q.x, y: tip.y};
}

/** Intersect the right-angled leader with the marker, including bends inside its disc. */
export function elbowLeader(q: Dock, tip: DiagramPoint, radius: number): DiagramPoint[] {
  const mid = elbowPoint(q, tip);
  const leg = Math.hypot(tip.x - mid.x, tip.y - mid.y);
  const end = (p: DiagramPoint, goal: DiagramPoint, trim: number) => ({
    x: p.x + Math.sign(goal.x - p.x) * trim,
    y: p.y + Math.sign(goal.y - p.y) * trim,
  });
  if (leg <= radius) return [end(mid, q, Math.sqrt(radius * radius - leg * leg))];
  return [mid, end(tip, mid, radius)];
}

export function dockGrip(q: Dock, tip: DiagramPoint, space: number) {
  const target = q.elbow ? elbowPoint(q, tip) : tip;
  const x = target.x - q.x,
    y = target.y - q.y;
  const strut = Math.min(0.38, space / Math.max(0.01, Math.hypot(x, y)));
  return {x: q.x + x * strut, y: q.y + y * strut, angle: (Math.atan2(y, x) * 180) / Math.PI};
}
