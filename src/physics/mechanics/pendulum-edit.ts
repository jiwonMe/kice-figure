import { t } from "../../i18n/index.js";
import type {BobPosition, PendulumMark} from "./pendulum-types.js";
import type {Path} from "../../workspace/figure-path.js";
import {nextId, scienceSheet} from "../../science-edit.js";
import {pendulumLayout} from "./pendulum-geometry.js";

/** A single throw of the string, measured from the downward vertical. */
export function bobAngle(dx: number, dy: number, shift = false, free = false) {
  const angle = (Math.atan2(dx, dy) * 180) / Math.PI;
  const snap = Math.round(angle / 15) * 15;
  return shift || (!free && Math.abs(angle - snap) < 1.3) ? snap : +angle.toFixed(5);
}
export function draftPendulum(
  x: number,
  y: number,
  dx: number,
  dy: number,
  fs: number,
  sw: number,
  radius: number,
  ghost = false,
  shift = false,
): PendulumMark {
  const span = Math.hypot(dx, dy);
  return {
    type: "pendulum",
    name: "진자",
    x,
    y,
    length: span < 0.5 ? fs * 6 : +span.toFixed(6),
    radius,
    fontSize: fs,
    strokeWidth: sw,
    positions: [{id: "A", angle: span < 0.5 ? 0 : bobAngle(dx, dy, shift, true), ...(ghost && {ghost: true})}],
  };
}
export function placeBob(m: PendulumMark, angle: number, ghost = true) {
  const existing = m.positions.find((q) => Math.abs(Math.sin(((q.angle - angle) * Math.PI) / 360)) < 1e-6);
  if (existing) return {key: "positions:" + existing.id, next: m};
  const id = nextId(m.positions, "P");
  const spec: BobPosition = {id, angle, ...(ghost && {ghost: true})};
  return {key: "positions:" + id, next: {...m, positions: [...m.positions, spec]}};
}
export function traceSwing(m: PendulumMark) {
  const poses = m.positions.slice().sort((a, b) => a.angle - b.angle);
  const a = poses[0],
    b = poses.at(-1)!;
  if (!m.arc && (a === b || a.angle === b.angle)) return m;
  if (m.arc) {
    const next = {...m};
    delete next.arc;
    return next;
  }
  return {...m, arc: {from: a.id, to: b.id}};
}

export function makePendulum(x: number, y: number, k = 1): PendulumMark {
  return {
    type: "pendulum",
    x,
    y: y - 103 * k,
    length: 196 * k,
    radius: 10.5 * k,
    fontSize: 21 * k,
    strokeWidth: 1.3 * k,
    positions: [
      {
        id: "A",
        angle: -39,
        fill: "#ddd",
        label: {text: "A", dx: -25 * k, dy: 0},
        angleMark: {radius: 48 * k, label: {text: "*θ*"}},
        measure: {bend: 21 * k, label: {text: "*l*"}},
      },
      {id: "B", angle: 0, ghost: true, dot: 3.6 * k, label: {text: "B"}},
      {id: "C", angle: 39, ghost: true, label: {text: "C", dx: 25 * k, dy: 0}},
    ],
    arc: {from: "A", to: "C"},
    heights: [{from: "C", to: "B", x: 146 * k, label: {text: "*h*"}}],
  };
}
export function pendulumPart(m: PendulumMark, key: string) {
  if (key === "pivot") return {kind: key, i: 0} as const;
  if (key === "arc" && m.arc) return {kind: key, i: 0} as const;
  if (key.startsWith("positions:")) {
    const i = m.positions.findIndex((p) => p.id === key.slice(10));
    if (i !== -1) return {kind: "positions", i} as const;
  }
  if (key.startsWith("heights:")) {
    const i = Number(key.slice(8));
    if (m.heights?.[i]) return {kind: "heights", i} as const;
  }
}
export function removePendulumPart(m: PendulumMark, key: string) {
  const part = pendulumPart(m, key);
  if (!part || part.kind === "pivot") return m;
  if (part.kind === "arc") {
    const next = {...m};
    delete next.arc;
    return next;
  }
  if (part.kind === "heights") return {...m, heights: m.heights?.filter((_, i) => part.i !== i)};
  if (m.positions.length === 1) return m;
  const id = m.positions[part.i].id;
  const next = {...m, positions: m.positions.filter((q) => q.id !== id)};
  if (m.arc && (m.arc.from === id || m.arc.to === id)) delete next.arc;
  if (m.heights) next.heights = m.heights.filter((h) => h.from !== id && h.to !== id);
  return next;
}
export function addBob(m: PendulumMark) {
  const values = [-84, 84, ...m.positions.map((p) => p.angle).filter((v) => Math.abs(v) <= 84)].sort((a, b) => a - b);
  let gap = 0,
    angle = 0;
  for (let i = 1; i < values.length; i++) {
    if (values[i] - values[i - 1] > gap) {
      gap = values[i] - values[i - 1];
      angle = (values[i - 1] + values[i]) / 2;
    }
  }
  return placeBob(m, angle);
}
export function pendulumSheet(m: PendulumMark, base: Path) {
  return scienceSheet(
    m.positions,
    [...base, "positions"],
    [
      {key: "id", name: "위치", locked: true},
      {key: "angle", name: "각도 (°)", numeric: true},
      {key: "radius", name: "반지름", numeric: true, optional: true},
      {key: "dot", name: "점 크기", numeric: true, optional: true},
    ],
    (rows) => {
      if (rows.some((p) => Math.abs(p.angle) > 180)) throw Error(t('각도는 −180°와 180° 사이로 입력하세요.'));
      if (rows.some((p) => (p.radius ?? 1) <= 0 || (p.dot ?? 1) <= 0)) throw Error(t('반지름은 양수로 입력하세요.'));
      pendulumLayout({...m, positions: rows});
    },
  );
}
