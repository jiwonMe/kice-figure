import type {MotionAnchor, MotionBody, MotionPlacement, MotionTrackMark} from "./motion-types.js";
import {motionLayout} from "./motion-geometry.js";
import {nextId} from "../../science-edit.js";

const lists = ["ticks", "walls", "intervals", "guides", "springs"] as const;
type List = (typeof lists)[number];
type Part = {kind: "bodies" | "arrows"; i: number} | {kind: List; i: number} | {kind: "track"; i: 0};
export function motionPart(m: MotionTrackMark, key: string): Part | undefined {
  if (key === "track") return {kind: "track", i: 0};
  const split = key.indexOf(":"),
    kind = key.slice(0, split),
    value = key.slice(split + 1);
  if (split < 1) return;
  if (kind === "bodies" || kind === "arrows") {
    const i = m.bodies.findIndex((b) => b.id === value);
    if (i >= 0 && (kind === "bodies" || m.bodies[i].arrow)) return {kind, i};
  }
  for (const k of lists) if (k === kind && /^\d+$/.test(value) && m[k]?.[+value]) return {kind: k, i: +value};
}
export function motionRoot(m: MotionTrackMark, i: number) {
  const seen = new Set<number>();
  while (true) {
    if (seen.has(i)) throw new TypeError("Circular motionTrack attachment");
    seen.add(i);
    const at = m.bodies[i].at;
    if (typeof at === "number") return {at, i};
    i = m.bodies.findIndex((b) => b.id === at.body);
    if (i < 0) throw new RangeError("Unknown motionTrack attachment");
  }
}
export function canAttach(m: MotionTrackMark, i: number, target: string) {
  let k = m.bodies.findIndex((b) => b.id === target);
  for (let n = 0; n < m.bodies.length && k !== -1 && k !== i; n++) {
    const at = m.bodies[k].at;
    if (typeof at === "number") return true;
    k = m.bodies.findIndex((b) => b.id === at.body);
  }
  return false;
}
type Contact = Exclude<MotionPlacement, number>;
/** Detaching keeps the current absolute position, including the supporting surface. */
export function placeBody(m: MotionTrackMark, i: number, at?: Contact): MotionTrackMark {
  const next = structuredClone(m);
  const body = next.bodies[i];
  if (at) {
    if (!canAttach(m, i, at.body)) throw new TypeError("Invalid motionTrack attachment");
    body.at = at;
    delete body.lift;
  } else {
    const {box} = motionLayout(m).positions[i];
    body.at = box.x;
    body.lift = -box.bottom;
  }
  return next;
}
export function removeMotionPart(m: MotionTrackMark, key: string) {
  const sel = motionPart(m, key);
  if (!sel || sel.kind === "track") return m;
  const {kind, i} = sel;
  const next = structuredClone(m);
  if (kind === "arrows") delete next.bodies[i].arrow;
  else if (kind === "bodies") {
    if (m.bodies.length === 1) return m;
    const {positions, anchor} = motionLayout(m),
      id = m.bodies[i].id;
    next.bodies.forEach((b, j) => {
      if (typeof b.at !== "number" && b.at.body === id) {
        b.at = positions[j].box.x;
        b.lift = -positions[j].box.bottom;
      }
    });
    next.bodies.splice(i, 1);
    const freeze = (a: MotionAnchor) => (typeof a !== "number" && "body" in a && a.body === id ? anchor(a) : a);
    for (const g of [...(next.guides ?? []), ...(next.springs ?? [])]) {
      g.from = freeze(g.from);
      g.to = freeze(g.to);
    }
  } else next[kind]?.splice(i, 1);
  return next;
}

export function addMotionPart(
  m: MotionTrackMark,
  kind: List | "bodies" | "copy" | "arrows" | "speaker" | "soundMeter",
  i = 0,
) {
  const next = structuredClone(m);
  const {size, positions} = motionLayout(m),
    body = next.bodies[i],
    {box} = positions[i];
  const w = m.length;
  let key: string;
  if (kind === "speaker" || kind === "soundMeter") {
    const meter = kind === "soundMeter";
    const id = nextId(m.bodies, meter ? "P" : "S");
    const empty = Array.from({length: 12}, (_, j) => (w * (j + 1)) / 13).sort((a, b) => {
      const gap = (x: number) => Math.min(...positions.map(({box: q}) => Math.abs(q.x - x) - q.width / 2), x, w - x);
      return gap(b) - gap(a);
    })[0];
    const fs = m.fontSize ?? 26;
    next.bodies.push({
      id,
      shape: kind,
      at: empty,
      width: size,
      height: size * 2.1,
      sound: {
        mount: meter ? "stand" : "wheels",
        facing: empty > w / 2 ? "left" : "right",
        ...(!meter && {waves: {count: 3, pitch: size * 0.33}}),
      },
      title: {text: meter ? "음파 측정기" : "음원", dy: -size * 1.05 - fs * 0.77, fontSize: fs * 0.87},
    });
    key = "bodies:" + id;
  } else if (kind === "bodies" || kind === "copy") {
    const id = nextId(next.bodies, "B");
    const item: MotionBody = kind === "copy" ? structuredClone(body) : {id, at: 0, label: {text: id}};
    item.id = id;
    if (item.label?.text === body.id) item.label.text = id;
    item.at = box.right + (item.width ?? size) / 2 + size * 0.5;
    if (item.at > w) item.at = size * 0.75;
    item.lift = -box.bottom;
    next.bodies.push(item);
    key = "bodies:" + id;
  } else if (kind === "arrows") {
    body.arrow ??= {length: size, label: {text: "*v*"}};
    key = "arrows:" + body.id;
  } else {
    key = kind + ":" + (m[kind]?.length ?? 0);
    if (kind === "ticks") (next.ticks ??= []).push({at: w / 2, label: {text: "P"}});
    if (kind === "intervals")
      (next.intervals ??= []).push({from: w * 0.36, to: w * 0.64, thickness: size * 0.22, label: {text: "마찰 구간"}});
    if (kind === "walls")
      (next.walls ??= []).push({
        side: next.walls?.some((a) => a.side === "right") ? "left" : "right",
        width: size * 0.55,
        height: size * 1.8,
        label: {text: "벽"},
      });
    const other = positions.filter((q) => q.box.left > box.right).sort((a, b) => a.box.left - b.box.left)[0];
    if (kind === "springs")
      (next.springs ??= []).push({
        from: {body: body.id, edge: "right"},
        to: other ? {body: other.body.id, edge: "left"} : {x: box.right + size * 1.3, y: box.y},
        radius: size * 0.24,
        coils: 6,
      });
    if (kind === "guides")
      (next.guides ??= []).push({
        from: {body: body.id, edge: "bottom"},
        to: other ? {body: other.body.id, edge: "bottom"} : box.x + size * 2,
        kind: "dimension",
        label: "*L*",
        baseline: size * 0.65,
      });
  }
  return {next, key};
}

export function intervalEdge(a: number, b: number, first: boolean, target: number) {
  const min = Math.min(1, (b - a) / 2);
  return first ? Math.min(b - min, target) : Math.max(a + min, target);
}
/** Make the arrow follow the pointer when it crosses the opposite face. */
export function sweepArrow(length: number, extent: number, gap: number, delta: number) {
  const offset = Math.max(0, extent / 2 + gap);
  const end = length + Math.sign(length) * offset + delta;
  return (Math.sign(end) || Math.sign(length)) * Math.max(1, Math.abs(end) - offset);
}
