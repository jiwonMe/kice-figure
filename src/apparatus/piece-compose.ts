import type {ApparatusKind, ApparatusUnit, ApparatusSceneMark, Hanger} from "./apparatus-types.js";
import {apparatusFrame, apparatusLayout} from "./apparatus-geometry.js";
import {addApparatusPart, apparatusPreset, deviceNames} from "./apparatus-edit.js";
import type {GlassKind, GlasswareMark} from "./glass-types.js";
import {addGlass, glassPreset} from "./glass-edit.js";
import {glassNames, glassFrame} from "./glass-geometry.js";
import {nextId} from "../science-edit.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";

export type DevicePiece = `device-${ApparatusKind}`;
export type GlassPiece = `glass-${GlassKind}`;
export type Piece = DevicePiece | GlassPiece;
export type Assembly = ApparatusSceneMark | GlasswareMark;
export const devicePieces = Object.keys(deviceNames).map((k) => "device-" + k) as DevicePiece[];
export const glassPieces = Object.keys(glassNames).map((k) => "glass-" + k) as GlassPiece[];
export function isDevice(s: string): s is DevicePiece {
  return s.startsWith("device-") && Object.hasOwn(deviceNames, s.slice(7));
}
export function isGlass(s: string): s is GlassPiece {
  return s.startsWith("glass-") && Object.hasOwn(glassNames, s.slice(6));
}
export function isPiece(s: string): s is Piece {
  return isDevice(s) || isGlass(s);
}
const device = (key: DevicePiece) => key.slice(7) as ApparatusKind;
const vessel = (key: GlassPiece) => key.slice(6) as GlassKind;
export function pieceTitle(key: Piece) {
  if (key === "glass-calorimeter") return "열량계 본체";
  return isDevice(key) ? deviceNames[device(key)] : glassNames[vessel(key)];
}

function centeredGlass(key: GlassPiece, id: string, k: number, at: Point) {
  const q = glassPreset(vessel(key), id, at.x, 0, k);
  const t = glassFrame(q, 20 * k, 1.35 * k);
  q.y = at.y - ((t.thermal?.base ?? t.bottom) + t.base + (t.thermal?.probe?.top ?? -t.depth)) / 2;
  return q;
}
function centeredDevice(key: DevicePiece, id: string, k: number, at: Point) {
  const u = apparatusPreset(device(key), id, k);
  const {center} = apparatusFrame(u, {x: 0, y: 0}).pins;
  u.x = at.x - center.x;
  u.y = at.y - center.y;
  return u;
}
export function makePiece(key: Piece, x: number, y: number, k = 1): Assembly {
  if (isGlass(key))
    return {
      type: "glassware",
      x,
      y,
      strokeWidth: 1.35 * k,
      fontSize: 20 * k,
      vessels: [centeredGlass(key, "V1", k, {x: 0, y: 0})],
    };
  return {
    type: "apparatusScene",
    x,
    y,
    strokeWidth: 1.2 * k,
    fontSize: 23 * k,
    units: [centeredDevice(key, device(key) + "1", k, {x: 0, y: 0})],
  };
}
export function firstPiece(m: Assembly) {
  return m.type === "glassware" ? "vessels:0" : "units:" + m.units[0].id;
}
export function clickPiece(m: Assembly, key: Piece, selected?: string) {
  if (m.type === "glassware" && isGlass(key)) return addGlass(m, vessel(key));
  if (m.type === "apparatusScene" && isDevice(key)) {
    let source = selected?.startsWith("units:") ? selected.slice(6) : undefined;
    const current = m.units.find((u) => u.id === source);
    const parent = current?.support && m.units.find((u) => u.id === current.support);
    // Repeated clicks add a pair to a pulley, then leave the free placement
    // controls available for hanging another item below either of them.
    if (
      current?.kind === "load" &&
      parent &&
      parent.kind === "pulley" &&
      device(key) === "load" &&
      ["leftRope", "rightRope"].some((at) => !m.units.some((u) => u.support === parent.id && u.hang?.at === at))
    )
      source = parent.id;
    return addApparatusPart(m, device(key), source);
  }
}
type Join = {unit: ApparatusUnit; target?: Point; hint: string};
const rests = new Set<ApparatusKind>([
  "bench",
  "rail",
  "cart",
  "floor",
  "scale",
  "block",
  "load",
  "magnet",
  "cylinder",
]);
const hooks = new Set<ApparatusKind>(["stand", "ceiling", "springScale", "pulley", "chargingRod", "load", "magnet"]);
const suspended = new Set<ApparatusKind>(["load", "pulley", "springScale", "metalSphere", "magnet", "cylinder"]);
// Score possible seats in screen pixels. A suspended load may be
// arbitrarily far below its pin, while a resting base must be near a seat.
function joinDevice(m: ApparatusSceneMark, u: ApparatusUnit, z: number, free: boolean): Join {
  let best: Join = {unit: u, hint: "장치에 추가"};
  if (free) return best;
  let score = 18;
  const {units} = apparatusLayout(m);
  function consider(cost: number, unit: ApparatusUnit, target: Point, hint: string) {
    if (cost >= score) return;
    score = cost;
    best = {unit, target, hint};
  }
  for (const {unit: v, pins} of units) {
    const title = deviceNames[v.kind];
    if (rests.has(v.kind) && !["ceiling", "floor", "bench"].includes(u.kind)) {
      const x = u.x - pins.seat.x;
      const outside = Math.max(0, Math.abs(x) - v.width / 2);
      const distance = Math.hypot(outside, u.y - pins.seat.y) * z;
      consider(distance, {...u, support: v.id, x: Math.abs(x) * z < 6 ? 0 : x, y: 0}, pins.seat, title + " 위에 놓기");
    }
    if (!hooks.has(v.kind) || !suspended.has(u.kind)) continue;
    const candidates: Hanger[] = v.kind === "pulley" ? ["leftRope", "rightRope"] : ["hook"];
    for (const at of candidates) {
      if (v.coupled && m.units.some((t) => t.support === v.id && t.hang?.at === at)) continue;
      const pin = pins[at];
      const h = u.kind === "metalSphere" ? u.width : u.height;
      const y = u.y - (u.height + h) / 2 - pin.y;
      if (y * z < -16) continue;
      const d = Math.hypot(u.x - pin.x, Math.min(y, 0)) * z;
      const delta = Math.max(0, y);
      const cost = d + Math.min(6, 0.03 * delta * z);
      const side = at === "leftRope" ? " 왼쪽 줄" : at === "rightRope" ? " 오른쪽 줄" : "";
      consider(cost, {...u, height: h, support: v.id, hang: {at}, x: 0, y: delta}, pin, title + side + "에 매달기");
    }
  }
  return best;
}
export function placePiece(m: Assembly, key: Piece, at: Point, z: number, free = false) {
  if (m.type === "glassware" && isGlass(key)) {
    const q = centeredGlass(key, nextId(m.vessels, "V"), (m.fontSize ?? 20) / 20, at);
    let near = 9,
      target: Point | undefined;
    const frame = glassFrame(q, m.fontSize ?? 20, m.strokeWidth ?? 1.35);
    const bottom = frame.caption.y;
    if (!free)
      for (const v of m.vessels) {
        const t = glassFrame(v, m.fontSize ?? 20, m.strokeWidth ?? 1.35);
        const dy = t.caption.y - bottom;
        if (Math.abs(dy) * z >= near) continue;
        near = Math.abs(dy) * z;
        q.y = frame.y + dy;
        target = {x: t.x, y: t.caption.y};
      }
    const next = {...m, vessels: [...m.vessels, q]};
    return {
      next,
      key: "vessels:" + m.vessels.length,
      hint: target ? "용기 바닥 맞추기" : "용기 추가",
      target,
      outline: glassFrame(q, m.fontSize ?? 20, m.strokeWidth ?? 1.35).outline,
      base: {x: q.x, y: target?.y ?? bottom},
    };
  }
  if (m.type === "apparatusScene" && isDevice(key)) {
    const u = centeredDevice(key, nextId(m.units, device(key)), (m.fontSize ?? 23) / 23, at);
    const {unit, target, hint} = joinDevice(m, u, z, free);
    const next = {...m, units: [...m.units, unit]};
    const t = apparatusLayout(next).units.at(-1)!;
    return {next, key: "units:" + unit.id, hint, target, outline: t.outline, base: unit.hang ? t.pins.top : t.base};
  }
}
