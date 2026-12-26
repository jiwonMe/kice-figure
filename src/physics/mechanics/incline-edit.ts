import { t as tr } from "../../i18n/index.js";
import type {InclineTrackMark, InclineBody, InclineSuspension, InclineCord} from "./incline-types.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {inclineLayout, inclineProfile} from "./incline-geometry.js";
import {splitSegment} from "../../graphics/cubic.js";
import {nextId} from "../../science-edit.js";
import {directionOf, offsetPoint, between} from "../../graphics/diagram-vector.js";
import {distance} from "../../graphics/routed-path.js";

export function draftIncline(x: number, y: number, dx: number, dy: number, fs: number, sw: number): InclineTrackMark {
  if (Math.hypot(dx, dy) < 3) {
    dx = fs * 13;
    dy = -fs * 4.5;
    x -= dx / 2;
    y -= dy / 2;
  }
  if (dx < 0) {
    x += dx;
    y += dy;
    dx = -dx;
    dy = -dy;
  }
  return {
    type: "inclineTrack",
    x,
    y,
    knots: [
      {x: 0, y: 0},
      {x: dx, y: dy},
    ],
    fontSize: fs,
    strokeWidth: sw,
  };
}
export function makeIncline(x: number, y: number, k = 1): InclineTrackMark {
  const s = (n: number) => n * k;
  return {
    type: "inclineTrack",
    x: x - s(196),
    y: y + s(119),
    fontSize: s(21),
    strokeWidth: s(1.32),
    knots: [
      {x: 0, y: 0},
      {x: s(269), y: s(-178)},
      {x: s(269), y: s(0)},
    ],
    bodies: [
      {
        id: "A",
        at: 0.28,
        width: s(46),
        label: {text: "A"},
        arrow: {length: s(53), gap: s(7), label: {text: "*v*", dx: -s(6), dy: -s(17)}},
      },
      {id: "B", at: 0.66, width: s(46), label: {text: "B"}},
      {
        id: "C",
        at: {pulley: "P1", side: "right", length: s(92)},
        width: s(47),
        height: s(47),
        label: {text: "*m*"},
        caption: {text: "C", dx: s(37), dy: 0},
      },
    ],
    wheels: [{id: "P1", at: 1, dx: s(14), dy: -s(21), radius: s(13)}],
    cords: [{id: "R1", from: "B", via: [{wheel: "P1"}], to: "C", label: {text: "p", dy: -s(15)}}],
    guides: [{from: {x: -s(3), y: 0}, to: {x: s(372), y: 0}}],
    angles: [{vertex: {x: 0, y: 0}, from: {x: s(100), y: 0}, to: {x: s(269), y: -s(178)}, radius: s(42), label: "θ"}],
  };
}
export function inclinePart(m: InclineTrackMark, key: string) {
  if (key === "profile") return {kind: "profile", i: 0} as const;
  for (const kind of ["bodies", "wheels", "cords"] as const) {
    if (!key.startsWith(kind + ":")) continue;
    const i = m[kind]?.findIndex((q) => q.id === key.slice(kind.length + 1)) ?? -1;
    if (i >= 0) return {kind, i};
  }
  for (const kind of ["knots", "stations", "bands", "guides", "angles"] as const) {
    if (!key.startsWith(kind + ":")) continue;
    const i = Number(key.slice(kind.length + 1));
    if (m[kind]?.[i]) return {kind, i};
  }
}
function remap(m: InclineTrackMark, at: (v: number) => number) {
  for (const q of [...(m.bodies ?? []), ...(m.wheels ?? []), ...(m.stations ?? [])])
    if (typeof q.at === "number") q.at = at(q.at);
  for (const b of m.bands ?? []) {
    b.from = at(b.from);
    b.to = at(b.to);
  }
}
/** Reindex array-backed pins. Removing a target preserves the measurement at its last position. */
function rebind(m: InclineTrackMark, map: (id: string) => string | Point) {
  for (const g of [...(m.guides ?? []), ...(m.angles ?? [])]) {
    if (typeof g.from === "string") g.from = map(g.from);
    if (typeof g.to === "string") g.to = map(g.to);
    if ("vertex" in g && typeof g.vertex === "string") g.vertex = map(g.vertex);
  }
}
function shiftKnots(m: InclineTrackMark, first: number) {
  rebind(m, (id) =>
    id.startsWith("knot:") && Number(id.slice(5)) >= first ? "knot:" + (Number(id.slice(5)) + 1) : id,
  );
}
export function measureIncline(
  m: InclineTrackMark,
  from: string,
  to: string,
  guide: import("../../graphics/diagram-types.js").DiagramGuide<Point>,
  fontSize: number,
) {
  const layout = inclineLayout(m),
    a = layout.anchor(from),
    b = layout.anchor(to);
  if (distance(a, b) < 0.001) throw Error(tr('서로 다른 두 점을 선택하세요.'));
  const entry = {...guide, from, to, fontSize: guide.fontSize ?? fontSize};
  if (guide.kind === "dimension")
    entry.baseline = (guide.baseline ?? 0) + (guide.axis === "aligned" ? 0 : guide.axis === "y" ? a.x : a.y);
  const key = "guides:" + (m.guides?.length ?? 0);
  return {key, next: {...m, guides: [...(m.guides ?? []), entry]}};
}
/** A split preserves every existing profile attachment exactly. */
export function splitIncline(m: InclineTrackMark, i: number, t = 0.5) {
  const q = structuredClone(m);
  q.knots = splitSegment(m.knots, i, t);
  shiftKnots(q, i + 1);
  remap(q, (v) => (v <= i ? v : v >= i + 1 ? v + 1 : v <= i + t ? i + (v - i) / t : i + 1 + (v - i - t) / (1 - t)));
  return q;
}
export function extendIncline(m: InclineTrackMark, p: Point, start = false) {
  const q = structuredClone(m);
  if (start) {
    remap(q, (v) => v + 1);
    q.knots.unshift(p);
    shiftKnots(q, 0);
  } else q.knots.push(p);
  return q;
}
export function removeInclinePart(m: InclineTrackMark, key: string) {
  const item = inclinePart(m, key);
  if (!item || item.kind === "profile") return m;
  const {kind, i} = item,
    q = structuredClone(m);
  if (kind === "knots") {
    if (q.knots.length < 3) return m;
    const prev = inclineProfile(m.knots);
    q.knots.splice(i, 1);
    const next = inclineProfile(q.knots);
    remap(q, (v) => (v < i - 1 ? v : v > i + 1 ? v - 1 : next.closest(prev.resolve(v).a).at));
  } else if (kind === "bodies") {
    const body = q.bodies!.splice(i, 1)[0];
    q.cords = q.cords?.filter((c) => c.from !== body.id && c.to !== body.id);
  } else if (kind === "wheels") {
    const w = q.wheels!.splice(i, 1)[0],
      layout = inclineLayout(m);
    for (const b of q.bodies ?? [])
      if (typeof b.at === "object" && "pulley" in b.at && b.at.pulley === w.id) b.at = layout.body(b.id).center;
    for (const c of q.cords ?? []) {
      if (c.via) c.via = c.via.filter((v) => v.wheel !== w.id);
      if (c.cut) c.cut.segment = Math.min(c.cut.segment, c.via?.length ?? 0);
      if (c.segment !== undefined) c.segment = Math.min(c.segment, c.via?.length ?? 0);
    }
  } else q[kind]!.splice(i, 1);
  const prefixes: Record<string, string[]> = {
    knots: ["knot"],
    stations: ["station"],
    bands: ["start", "end"],
    bodies: ["body", "foot", "top", "left", "right"],
    wheels: ["wheel"],
  };
  if (prefixes[kind] && (q.guides?.length || q.angles?.length)) {
    const layout = inclineLayout(m);
    const target = kind === "bodies" ? m.bodies![i].id : kind === "wheels" ? m.wheels![i].id : undefined;
    rebind(q, (id) => {
      const colon = id.indexOf(":"),
        k = id.slice(0, colon),
        v = id.slice(colon + 1);
      if (!prefixes[kind].includes(k)) return id;
      if (v === (target ?? String(i))) return layout.anchor(id);
      if (target === undefined && Number(v) > i) return k + ":" + (Number(v) - 1);
      return id;
    });
  }
  return q;
}

export type TrackAsset = "block" | "ball" | "dot" | "wheel" | "band" | "load" | "cord" | "extend";
const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
export function addIncline(m: InclineTrackMark, kind: TrackAsset, at = 0.5, end?: number, free?: Point) {
  const {profile, fs, wheels, bodies} = inclineLayout(m),
    next = structuredClone(m);
  const {a, angle} = profile.resolve(at);
  if (kind === "extend") {
    const v = m.knots.at(-1)!,
      to = free ?? {x: v.x + fs * 5, y: v.y};
    return {next: extendIncline(m, to), key: "knots:" + m.knots.length};
  }
  if (kind === "band") {
    const bands = (next.bands ??= []),
      i = bands.length;
    let from = at,
      to = end ?? Math.min(profile.last, at + 0.26);
    if (Math.abs(from - to) < 0.000001) {
      from = Math.max(0, at - 0.14);
      to = Math.min(profile.last, at + 0.14);
    }
    bands.push({
      from: Math.min(from, to),
      to: Math.max(from, to),
      thickness: fs * 0.41,
      fill: "#aaa",
      label: {text: "마찰 구간"},
    });
    return {next, key: "bands:" + i};
  }
  if (kind === "dot") {
    const dots = (next.stations ??= []),
      i = dots.length;
    dots.push({at, label: {text: String.fromCharCode(112 + (i % 10))}});
    return {next, key: "stations:" + i};
  }
  if (kind === "wheel") {
    const arr = (next.wheels ??= []),
      id = nextId(arr, "P"),
      c = free ?? offsetPoint(a, angle + 69, fs * 1.05);
    arr.push({id, at, dx: c.x - a.x, dy: c.y - a.y, radius: fs * 0.56});
    return {next, key: "wheels:" + id};
  }
  if (kind === "cord") {
    if (bodies.length < 2) throw Error(tr('실을 연결할 물체를 두 개 이상 추가하세요.'));
    return joinIncline(
      m,
      bodies[0].id,
      bodies.at(-1)!.id,
      wheels.map((q) => ({wheel: q.id})),
    );
  }
  const list = (next.bodies ??= []),
    id = letters.find((v) => !list.some((t) => t.id === v)) ?? nextId(list, "A");
  const q: InclineBody = {id, at: free ?? at, width: fs * 1.85, label: {text: id}};
  if (kind === "ball") q.shape = "ball";
  if (kind === "load") {
    const w =
      free && wheels.length
        ? wheels.reduce((p, t) => (distance(free, t.center) < distance(free, p.center) ? t : p))
        : wheels.at(-1);
    if (!w) throw Error(tr('도르래를 먼저 추가하세요.'));
    const length = free ? Math.max(0, free.y - w.center.y - q.width / 2) : fs * 3.3;
    q.at = {pulley: w.id, side: free && free.x < w.center.x ? "left" : "right", length};
  }
  list.push(q);
  return {next, key: "bodies:" + id};
}
export function joinIncline(m: InclineTrackMark, from: string, to: string, via: InclineCord["via"] = []) {
  if (from === to) throw Error(tr('서로 다른 두 물체를 선택하세요.'));
  const id = nextId(m.cords ?? [], "R");
  const next = {...m, cords: [...(m.cords ?? []), {id, from, to, via}]};
  inclineLayout(next);
  return {next, key: "cords:" + id};
}
/** Independent dashed copy, constrained to the same surface or pulley by default. */
export function priorInclineBody(m: InclineTrackMark, source: string, at: number, cursor: Point, free = false) {
  const {q, hang, attached, height, angle} = inclineLayout(m).body(source);
  const id = nextId(m.bodies!, source);
  const b: InclineBody = {id, width: q.width, dash: q.dash ?? [4, 3], fill: "none", at: cursor};
  if (q.height !== undefined) b.height = q.height;
  if (q.shape) b.shape = q.shape;
  if (q.strokeWidth) b.strokeWidth = q.strokeWidth;
  if (!free && attached) {
    b.at = at;
    if (q.lift) b.lift = q.lift;
    if (q.contact) b.contact = q.contact;
    if (q.angle !== undefined) b.angle = q.angle;
  } else if (!free && hang) {
    const wheel = inclineLayout(m).wheel(hang.pulley);
    b.at = {...hang, length: Math.max(0, cursor.y - wheel.center.y - height / 2)};
    b.hideThread = true;
  } else if (angle) b.angle = angle;
  return {next: {...m, bodies: [...m.bodies!, b]}, key: "bodies:" + id};
}
export function toggleInclineCut(c: InclineCord, segment = c.segment ?? 0): InclineCord {
  if (c.cut) {
    const {cut, ...rest} = c;
    return rest;
  }
  return {...c, cut: {segment, start: 0.36, end: 0.64}};
}
export function resizeInclineBody(
  q: InclineBody,
  key: "width" | "height",
  value: number,
  proportional = false,
): InclineBody {
  if (q.shape === "ball") return {...q, width: value};
  const height = q.height ?? q.width;
  if (key === "width") return {...q, width: value, height: proportional ? (height * value) / q.width : height};
  return {...q, height: value, width: proportional ? (q.width * value) / height : q.width};
}
export function moveInclineBody(m: InclineTrackMark, i: number, dx: number, dy: number, free = false) {
  const {bodies, profile} = inclineLayout(m),
    b = bodies[i],
    center = {x: b.center.x + dx, y: b.center.y + dy};
  const q = {...b.q};
  if (free || (!b.hang && !b.attached)) {
    q.at = center;
    q.angle = b.angle;
  } else if (b.hang) q.at = {...b.hang, length: Math.max(0, b.hang.length + dy)};
  else q.at = profile.closest({x: b.attached!.a.x + dx, y: b.attached!.a.y + dy}).at;
  return q;
}
export function bindIncline(
  m: InclineTrackMark,
  i: number,
  mode: "free" | "profile" | InclineSuspension["side"],
  wheel?: string,
) {
  const layout = inclineLayout(m),
    b = layout.bodies[i],
    q = {...b.q};
  if (mode === "free") {
    q.at = b.center;
    q.angle = b.angle;
  } else {
    delete q.angle;
    if (mode === "profile") {
      const offset = b.ball ? 0 : q.contact === "left" ? -b.width / 2 : q.contact === "right" ? b.width / 2 : 0;
      q.at = layout.profile.closest(b.local(offset, -b.height / 2)).at;
    } else {
      const w = wheel ? layout.wheel(wheel) : layout.wheels[0];
      if (!w) throw Error(tr('도르래를 먼저 추가하세요.'));
      q.at = {pulley: w.id, side: mode, length: Math.max(0, b.center.y - w.center.y - b.height / 2)};
    }
  }
  return q;
}
export function slopeOf(m: InclineTrackMark, i: number) {
  const a = m.knots[i],
    b = m.knots[i + 1];
  const angle = directionOf(a, b),
    length = distance(a, b);
  return {
    angle,
    length,
    mid: between(a, b),
    at: (theta = angle, size = length) => ({...b, ...offsetPoint(a, theta, size)}),
  };
}
