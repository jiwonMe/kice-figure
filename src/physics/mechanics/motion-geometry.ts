import type {MotionAnchor, MotionArrow, MotionBody, MotionTrackMark} from "./motion-types.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";
import {between} from "../../graphics/diagram-vector.js";

export type MotionBox = DiagramPoint & {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
};
export function motionBox(x: number, y: number, width: number, height: number): MotionBox {
  return {x, y, width, height, left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2};
}

export function motionArrow(a: MotionArrow, box: MotionBox, size: number) {
  if (!a.length) throw new RangeError("motionTrack arrow.length must be nonzero");
  const vertical = a.axis === "y",
    sign = Math.sign(a.length),
    gap = a.gap ?? size * 0.14,
    offset = a.offset ?? 0;
  const origin = vertical
    ? {x: box.x + offset, y: box.y - sign * (box.height / 2 + gap)}
    : {x: box.x + sign * (box.width / 2 + gap), y: box.y + offset};
  const tip = vertical ? {x: origin.x, y: origin.y - a.length} : {x: origin.x + a.length, y: origin.y};
  return {origin, tip, mid: between(origin, tip), vertical, sign, gap, offset};
}
export function motionLayout(mark: MotionTrackMark) {
  const {size = 40, fontSize = 26, length, bodies, road} = mark;
  const rows = new Map<string, MotionBody>();
  const boxes = new Map<string, MotionBox>();
  for (const b of bodies) {
    if (rows.has(b.id)) throw new TypeError("Duplicate motionTrack body: " + b.id);
    rows.set(b.id, b);
  }
  const visiting = new Set<string>();
  function resolve(id: string): MotionBox {
    const known = boxes.get(id);
    if (known) return known;
    const b = rows.get(id);
    if (!b) throw new RangeError("Unknown motionTrack body: " + id);
    if (visiting.has(id)) throw new TypeError("Circular motionTrack attachment: " + id);
    visiting.add(id);
    const w = b.width ?? size,
      h = b.height ?? w;
    const lift = b.lift ?? 0;
    let x, y;
    if (typeof b.at === "number") {
      x = b.at;
      y = -lift - h / 2;
    } else {
      const {side, offset = 0} = b.at;
      const parent = resolve(b.at.body);
      x =
        side === "top"
          ? parent.x + offset
          : side === "right"
            ? parent.right + w / 2 + offset
            : parent.left - w / 2 - offset;
      y = (side === "top" ? parent.top : parent.bottom) - lift - h / 2;
    }
    const box = motionBox(x, y, w, h);
    boxes.set(id, box);
    visiting.delete(id);
    return box;
  }
  const positions = bodies.map((body) => {
    const box = resolve(body.id);
    return {body, box, arrow: body.arrow && motionArrow(body.arrow, box, fontSize)};
  });
  function anchor(a: MotionAnchor): DiagramPoint {
    if (typeof a === "number") return {x: a, y: 0};
    if ("x" in a) return a;
    const b = resolve(a.body);
    switch (a.edge) {
      case "left":
        return {x: b.left, y: b.y};
      case "right":
        return {x: b.right, y: b.y};
      case "top":
        return {x: b.x, y: b.top};
      case "baseLeft":
        return {x: b.left, y: b.bottom};
      case "baseRight":
        return {x: b.right, y: b.bottom};
      case "bottom":
        return {x: b.x, y: b.bottom};
      default:
        return {x: b.x, y: b.y};
    }
  }
  const walls = (mark.walls ?? []).map((wall) => {
    const {width: w, height: h} = wall;
    const left = wall.side === "left",
      edge = left ? w : length - w;
    return {wall, edge, box: motionBox(left ? w / 2 : length - w / 2, -h / 2, w, h)};
  });
  const intervals = (mark.intervals ?? []).map((item) => {
    if (item.to <= item.from) throw new RangeError("motionTrack interval needs from < to");
    return {item, box: motionBox((item.from + item.to) / 2, item.thickness / 2, item.to - item.from, item.thickness)};
  });
  const ticks = (mark.ticks ?? []).map((tick) => {
    const h = road?.height ?? size * 1.5;
    const start = {x: tick.at, y: 0},
      end = {x: tick.at + (road?.skew ?? 0) * h, y: -h};
    return {tick, start, end};
  });
  const springs = (mark.springs ?? []).map((item) => {
    const a = anchor(item.from),
      b = anchor(item.to);
    return {item, a, b, mid: between(a, b), length: Math.hypot(a.x - b.x, a.y - b.y)};
  });
  const guides = (mark.guides ?? []).map((guide) => ({guide, a: anchor(guide.from), b: anchor(guide.to)}));
  return {positions, intervals, walls, ticks, springs, guides, size, fontSize, resolve, anchor};
}
