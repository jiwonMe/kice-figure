import type {ApparatusAnchor, ApparatusSceneMark, ApparatusUnit} from "./apparatus-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {rigGeometry, suspensionFrame} from "./rig-geometry.js";
import {between, offsetPoint} from "../graphics/diagram-vector.js";
import {ellipse, oblique, quad, xy} from "../graphics/projected.js";
import {orbitArc, orbitPoint} from "../earth/orbit-geometry.js";
import {curvePath, type CurveKnot} from "../graphics/cubic.js";

export function apparatusFrame(u: ApparatusUnit, base: Point) {
  const {width: w, height: h, skew = 0, depth: d = {x: 0, y: 0}, kind} = u;
  const plane = oblique(base, w, h, d, skew, u.backWidth),
    {at, side, face, top} = plane;
  let center = at(0.5, 0.5),
    target = center,
    seat = top(0.5, 0.5),
    jack = side(1, 0.5);
  let outline = plane.outline;
  const tilt = u.tilt ?? w * 0.105;
  const lid = (a: number, b: number) => ({
    x: base.x + w * (a - 0.5) + d.x + tilt * b,
    y: base.y + (u.screenSkew ?? skew) * (a - 0.5) + d.y - h * b,
  });
  const angle = u.angle ?? (kind === "meter" ? 65 : kind === "chargingRod" ? 0 : 160);
  const axis = (origin: Point, x: number, y = 0) => offsetPoint(offsetPoint(origin, angle, x), angle - 90, y);
  const radius =
    u.radius ?? (kind === "meter" ? w * 0.44 : kind === "cart" ? Math.min(w * 0.154, h * 0.38) : w * 0.148);
  let body = face;
  if (kind === "speaker" || kind === "sensor") {
    body = u.face === "side" && u.depth ? side : face;
    target = body(0.5, kind === "sensor" ? 0.646 : 0.5);
    jack = side(1, 0.17);
  } else if (kind === "microphone") {
    center = {x: base.x, y: base.y - h * 0.745};
    body = (a, b) => axis(center, w * (a - 0.5), w * 0.22 * (0.5 - b));
    target = body(1, 0.5);
    jack = body(-0.08, 0.5);
    seat = body(0.5, 1);
    outline = quad(body, -0.08, -0.14, 1.16, 1.14) + ellipse(base, w * 0.253, h * 0.15);
  } else if (kind === "meter") {
    target = base;
    jack = axis(base, -h);
    center = between(base, jack);
    body = (a, b) => axis(base, -h * (1 - b), w * (a - 0.5));
    seat = target;
    outline = quad(body, 0, 0, 1, 0.74) + ellipse(base, radius, radius);
  } else if (kind === "laptop") {
    target = center = lid(0.5, 0.5);
    seat = lid(0.5, 1);
    jack = at(0, 0, 0.74);
    body = lid;
    outline = quad(lid) + quad((a, b) => at(a, 0, b));
  } else if (kind === "bench" || kind === "rail") {
    center = target = seat;
  } else if (kind === "gate") center = target = at(0.5, 0.53, 0.5);
  const rig = rigGeometry(u, base);
  if (rig) {
    outline = rig.outline;
    target = center = rig.center;
    seat = rig.seat;
  }
  const pins = {
    base,
    seat,
    center,
    target,
    jack,
    top: kind === "laptop" ? seat : at(0.5, 1),
    left: at(0, 0.5),
    right: at(1, 0.5),
    leadA: rig?.kind === "solenoid" ? rig.a : at(0, 0),
    leadB: rig?.kind === "solenoid" ? rig.b : at(1, 0),
    hook: rig?.hook ?? base,
    readout: rig?.readout ?? center,
    leftRope: rig?.leftRope ?? base,
    rightRope: rig?.rightRope ?? base,
  };
  if (rig?.kind === "metalSphere") {
    pins.left = {x: center.x - rig.r, y: center.y};
    pins.right = {x: center.x + rig.r, y: center.y};
    pins.top = rig.seat;
  }
  if (rig?.kind === "chargingRod") {
    pins.left = base;
    pins.right = rig.tip;
    pins.top = rig.tip;
    pins.jack = rig.hook;
  }
  const suspension = suspensionFrame(u, kind === "load" ? seat : at(0.5, 1));
  const waves = u.waves;
  const arcs = waves
    ? Array.from({length: waves.count}, (_, index) => {
        const spread = waves.spread ?? 32,
          r = waves.radius ?? h * 0.43,
          gap = waves.gap ?? h * 0.4;
        const sign = d.x < 0 ? -1 : 1;
        const cx = target.x + sign * (gap - r),
          angle = sign > 0 ? 0 : 180;
        const o = {id: u.id, cx, cy: target.y, rx: r + index * waves.pitch};
        const a = orbitPoint(o, angle - spread);
        return {
          mid: orbitPoint(o, angle),
          end: orbitPoint(o, angle + spread),
          index,
          d: "M" + xy(a) + orbitArc(o, angle - spread, spread * 2),
          sign,
          spread,
          center: {x: cx, y: target.y},
        };
      })
    : [];
  return {unit: u, base, plane, pins, body, lid, tilt, angle, radius, arcs, outline, rig, suspension};
}
export type ApparatusFrame = ReturnType<typeof apparatusFrame>;

export function apparatusLayout(m: ApparatusSceneMark) {
  const fs = m.fontSize ?? 23;
  const byId = new Map(m.units.map((u) => [u.id, u]));
  if (byId.size !== m.units.length) throw Error("Duplicate apparatus ID");
  const placed = new Map<string, ApparatusFrame>();
  const stack = new Set<string>();
  function frame(id: string): ApparatusFrame {
    const item = placed.get(id);
    if (item) return item;
    const u = byId.get(id);
    if (!u) throw Error("Unknown apparatus: " + id);
    if (stack.has(id)) throw Error("Circular apparatus support: " + id);
    stack.add(id);
    if (u.hang && !u.support) throw Error("A suspension needs a support: " + id);
    const parent = u.support ? frame(u.support) : undefined;
    if (u.hang && u.hang.at !== "hook" && parent?.unit.kind !== "pulley") throw Error("Rope end needs a pulley: " + id);
    const ref = parent?.pins[u.hang?.at ?? "seat"] ?? {x: 0, y: 0};
    const d = u.hang && u.kind === "load" ? u.depth : undefined;
    const out = apparatusFrame(u, {
      x: ref.x + u.x - (d?.x ?? 0) / 2,
      y: ref.y + u.y + (u.hang ? u.height : 0) - (d?.y ?? 0) / 2,
    });
    placed.set(id, out);
    stack.delete(id);
    return out;
  }
  const units = m.units.map((u) => frame(u.id));
  for (const {unit: u} of units)
    if (u.kind === "pulley" && u.coupled) {
      for (const side of ["leftRope", "rightRope"])
        if (m.units.filter((t) => t.support === u.id && t.hang?.at === side).length > 1)
          throw Error("A coupled pulley supports only one load per rope end: " + u.id);
    }
  function anchor(a: ApparatusAnchor): Point {
    if (typeof a === "string") return frame(a).pins.target;
    if ("x" in a) return a;
    const p =
      "between" in a
        ? between(frame(a.between[0]).pins.target, frame(a.between[1]).pins.target, a.at)
        : frame(a.unit).pins[a.pin ?? "target"];
    return {x: p.x + (a.dx ?? 0), y: p.y + (a.dy ?? 0)};
  }
  if (new Set(m.cables?.map((c) => c.id)).size !== (m.cables?.length ?? 0)) throw Error("Duplicate cable ID");
  const cables = (m.cables ?? []).map((cable) => {
    const start = anchor(cable.from),
      end = anchor(cable.to);
    const middle = (cable.knots ?? []).map((k, i, list) => {
      const p = between(start, end, (i + 1) / (list.length + 1));
      return {...k, x: p.x + k.x, y: p.y + k.y};
    });
    const knots: CurveKnot[] = [{...start, out: cable.out}, ...middle, {...end, in: cable.in}];
    return {cable, knots, d: curvePath(knots)};
  });
  const guides = (m.guides ?? []).map((guide) => ({guide, a: anchor(guide.from), b: anchor(guide.to)}));
  const angles = (m.angles ?? []).map((item) => ({
    item,
    p: anchor(item.vertex),
    a: anchor(item.from),
    b: anchor(item.to),
  }));
  return {fs, units, anchor, cables, guides, angles, frame};
}
