import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import type {ManometerMark, PressureFlask, TubeAnchor, TubeSide, UTube} from "./manometer-types.js";
import {between, directionOf, offsetPoint} from "../graphics/diagram-vector.js";
import {ellipse} from "../graphics/projected.js";

export function flaskFrame(f: PressureFlask) {
  const {x, y, width: w, kind} = f,
    r = w / 2,
    h = kind === "cone" ? (f.height ?? w) : f.width;
  const top = y - h / 2,
    bottom = y + h / 2;
  const neck = f.neck ?? w * 0.74,
    neckWidth = Math.min(f.neckWidth ?? w * (kind === "cone" ? 0.33 : 0.257), w * 0.87);
  const stop = top - neck,
    lip = stop + w * (kind === "cone" ? 0.189 : 0.241);
  const surface = bottom - h * (f.level ?? 0);
  const gas = {x, y: kind === "round" ? y : (surface + top) / 2};
  const liquid = {x, y: (surface + bottom) / 2};
  const funnel = {x: x - w * 0.048, y: stop - (f.funnel?.height ?? w * 0.82)};
  const a = neckWidth / 2;
  const edge = y - Math.sqrt(r * r - a * a);
  const neckLine = "M" + [x - a, lip] + "V" + edge + "A" + [r, r, 0, 1, 0, x + a, edge] + "V" + lip + "Z";
  const baseHeight = w * 0.175;
  const cone =
    "M" +
    [x - a, lip] +
    "V" +
    top +
    "L" +
    [x - r, bottom] +
    "C" +
    [x - r, bottom + baseHeight * 1.55, x + r, bottom + baseHeight * 1.55, x + r, bottom] +
    "L" +
    [x + a, top] +
    "V" +
    lip +
    "Z";
  const outline = kind === "round" ? ellipse({x, y}, r, r) : kind === "cone" ? cone : neckLine;
  const port = (offset: number, fromX: number) =>
    kind === "round" ? {x: x + (fromX < x ? -r : r), y} : {x: x + offset, y: stop};
  return {
    flask: f,
    x,
    y,
    r,
    w,
    h,
    top,
    bottom,
    neck,
    neckWidth,
    edge,
    stop,
    surface,
    gas,
    liquid,
    funnel,
    lip,
    baseHeight,
    outline,
    port,
  };
}
export type FlaskFrame = ReturnType<typeof flaskFrame>;

export function tubeDimensions(t: UTube) {
  const {x, y, span, bore} = t;
  const r = bore / 2,
    rx = span / 2,
    ry = t.drop ?? rx,
    l = x - rx,
    b = x + rx;
  if (rx <= r || ry <= r) throw new RangeError(t.id + " tube has no inner bend");
  for (const a of [t.left, t.right]) {
    if (a.level < 0 || a.level > a.height) throw new RangeError(t.id + " liquid must stay inside the tube");
  }
  const left = {x: l, y: y - t.left.level},
    right = {x: b, y: y - t.right.level};
  const pins = {
    left,
    right,
    leftEnd: {x: l, y: y - t.left.height},
    rightEnd: {x: b, y: y - t.right.height},
    leftBend: {x: l, y},
    rightBend: {x: b, y},
    bottom: {x, y: y + ry + r},
    middle: {x, y: y + ry},
  };
  const bend = (d: number, reverse = false) => "A" + [rx + d, ry + d, 0, 0, +reverse, reverse ? l - d : b + d, y];
  const curve = (d: number, start: number, end: number) => "M" + [l - d, start] + "V" + y + bend(d) + "V" + end;
  const strip = (start: number, end: number) =>
    curve(r, start, end) + "H" + (b - r) + "V" + y + bend(-r, true) + "V" + start + "Z";
  return {x, y, r, rx, ry, l, b, pins, curve, strip, liquid: strip(left.y, right.y)};
}

function armFrame(t: UTube, q: ReturnType<typeof tubeDimensions>, side: TubeSide, flasks: Map<string, FlaskFrame>) {
  const arm = t[side],
    spec = arm.link;
  const surface = q.pins[side],
    top = side === "left" ? q.pins.leftEnd : q.pins.rightEnd;
  const x = top.x,
    base = q.y;
  if (!spec) return {side, arm, top, surface, x, base, cut: top.y};
  const frame = flasks.get(spec.flask);
  if (!frame) throw Error("Unknown flask: " + spec.flask);
  const end = frame.port(spec.offset ?? 0, x),
    sign = Math.sign(end.x - x) || 1;
  const sidePort = frame.flask.kind === "round";
  const y = sidePort ? Math.min(end.y, surface.y) : top.y;
  const w = Math.abs(end.x - x),
    h = end.y - y;
  const k = Math.max(0, Math.min(spec.bend ?? Math.min(13, t.bore * 2), w * (sidePort ? 0.9 : 0.42), surface.y - y));
  const r = sidePort ? 0 : Math.min(k, Math.abs(h) * 0.77);
  const a = {x: x + sign * k, y},
    b = {x: end.x - sign * r, y},
    cut = y + k;
  const d =
    "M" +
    [x, cut] +
    "Q" +
    [x, y, a.x, y] +
    "H" +
    b.x +
    (r ? "Q" + [end.x, y, end.x, y + Math.sign(h) * r] : "") +
    "V" +
    end.y;
  const mount = between(a, b, spec.at ?? 0.5);
  const valve = spec.valve === "branch" ? {x: mount.x, y: mount.y - q.r * 5.84} : mount;
  return {side, arm, top, surface, x, base, cut, link: {frame, spec, d, a, b, end, valve, mount, sign, k}};
}

export function manometerLayout(m: ManometerMark) {
  const flasks = (m.flasks ?? []).map(flaskFrame),
    byId = new Map(flasks.map((f) => [f.flask.id, f]));
  const ids = new Set([...m.tubes, ...(m.flasks ?? [])].map((o) => o.id));
  if (ids.size !== m.tubes.length + flasks.length) throw Error("Duplicate manometer ID");
  const tubes = m.tubes.map((tube) => {
    const q = tubeDimensions(tube);
    const arms = (["left", "right"] as const).map((side) => armFrame(tube, q, side, byId));
    const outer = q.curve(q.r, arms[0].cut, arms[1].cut),
      inner = q.curve(-q.r, arms[0].cut, arms[1].cut);
    const d = q.strip(arms[0].cut, arms[1].cut);
    return {...q, tube, arms, d, outer, inner};
  });
  function anchor(a: TubeAnchor): Point {
    if (typeof a === "object" && "x" in a) return a;
    const id = typeof a === "string" ? a : a.tube;
    const f = byId.get(id);
    if (f && typeof a === "string") return {x: f.x, y: f.y};
    const t = tubes.find((t) => t.tube.id === id);
    if (!t) throw Error("Unknown tube: " + id);
    if (typeof a === "string") return t.pins.middle;
    const pos = t.pins[a.at];
    return {x: pos.x + (a.dx ?? 0), y: pos.y + (a.dy ?? 0)};
  }
  if (new Set(m.bridges?.map((b) => b.id)).size !== (m.bridges?.length ?? 0)) throw Error("Duplicate bridge ID");
  const bridges = (m.bridges ?? []).map((bridge) => {
    const f = byId.get(bridge.from),
      g = byId.get(bridge.to);
    if (!f || !g || f === g) throw Error("A bridge needs two distinct flasks");
    const angle = directionOf(f, g);
    const a = offsetPoint(f, angle, f.r - 1),
      b = offsetPoint(g, angle + 180, g.r - 1);
    return {bridge, a, b, angle, valve: between(a, b, bridge.at ?? 0.5)};
  });
  const guides = (m.guides ?? []).map((guide) => ({guide, a: anchor(guide.from), b: anchor(guide.to)}));
  return {tubes, flasks, bridges, guides, anchor, fs: m.fontSize ?? 26.7};
}
export type TubeFrame = ReturnType<typeof manometerLayout>["tubes"][number];
export type ArmFrame = TubeFrame["arms"][number];
