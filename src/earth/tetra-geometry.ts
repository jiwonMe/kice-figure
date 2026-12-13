import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import type {TetrahedralNetMark, TetraUnit} from "./tetra-types.js";
import {rad} from "./orbit-geometry.js";

export const unitKey = ({row, chain}: TetraUnit) => row + ":" + chain;
export const vertexKey = ({u, v}: {u: number; v: number}) => u + ":" + v;
export function tetraAxis(m: TetrahedralNetMark, x: number, y: number, inverse = false) {
  const a = (m.rotation ?? 0) * rad * (inverse ? -1 : 1);
  return {x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a)};
}
export function tetraPattern(m: TetrahedralNetMark) {
  const units: {u: number; v: number; right: boolean; row: number; chain: number}[] = [];
  for (let row = 0; row < m.rows; row++) {
    const inner = (row % 2 === 0) === !!m.inward;
    for (let chain = 0; chain < m.chains; chain++) {
      if (
        m.trim &&
        m.rows > 2 &&
        m.chains > 2 &&
        (row === 0 || row === m.rows - 1) &&
        (chain === 0 || chain === m.chains - 1)
      )
        continue;
      const odd = chain % 2 === 1;
      const index = 6 * Math.floor(chain / 2) + (odd ? 4 : 0) + (inner ? (odd ? -1 : 1) : 0);
      units.push({row, chain, right: inner !== odd, u: index * 2, v: row * 2});
    }
  }
  return units;
}
export interface Oxygen extends Point {
  u: number;
  v: number;
  key: string;
  shift: Point;
  units: string[];
}
export function tetraLayout(m: TetrahedralNetMark) {
  const r = m.radius,
    style = m.style ?? "spheres",
    faces = style === "faces",
    rods = style === "rods";
  const step = Math.sqrt(3) * r * (m.aspect ?? 1),
    sw = m.strokeWidth ?? 0.94;
  const fs = m.fontSize ?? 23;
  const oxygen = m.oxygenRadius ?? r * (faces ? 0.31 : rods ? 0.43 : 0.64);
  const center = m.centerRadius ?? oxygen;
  const dot = m.dotRadius ?? center * (rods ? 0.5 : 0.39);
  const hidden = new Set(m.omitted?.map(unitKey));
  const shifts = new Map(m.shifts?.map((q) => [vertexKey(q), q]));
  if (shifts.size !== (m.shifts?.length ?? 0)) throw Error("Oxygen adjustments must have unique addresses");
  const byKey = new Map<string, Oxygen>();
  function vertex(u: number, v: number, owner: string) {
    const key = vertexKey({u, v});
    if (!byKey.has(key)) {
      const shift = shifts.get(key) ?? {x: 0, y: 0};
      const p = tetraAxis(m, (u * r) / 2 + shift.x, (v * step) / 2 + shift.y);
      byKey.set(key, {...p, u, v, key, shift, units: []});
    }
    const q = byKey.get(key)!;
    q.units.push(owner);
    return q;
  }
  const pattern = tetraPattern(m);
  const units = pattern
    .filter((q) => !hidden.has(unitKey(q)))
    .map((t) => {
      const {u, v, right} = t,
        key = unitKey(t),
        side = right ? 1 : -1;
      const points = [vertex(u + 2 * side, v, key), vertex(u - side, v - 1, key), vertex(u - side, v + 1, key)];
      const x = points.reduce((n, q) => n + q.x, 0) / 3,
        y = points.reduce((n, q) => n + q.y, 0) / 3;
      const path = "M" + points.map((q) => q.x + "," + q.y).join("L") + "Z";
      return {...t, key, x, y, points, path};
    });
  if (!units.length) throw Error("The tetrahedral network needs at least one visible unit");
  const vertices = [...byKey.values()];
  const left = Math.min(...vertices.map((q) => q.x)) - oxygen,
    right = Math.max(...vertices.map((q) => q.x)) + oxygen;
  const bottom = Math.max(...vertices.map((q) => q.y)) + oxygen;
  const top = Math.min(...vertices.map((q) => q.y)) - oxygen;
  const caption = {x: (left + right) / 2, y: bottom};
  const l = (Math.min(...vertices.map((q) => q.u)) * r) / 2;
  const h = (Math.max(...vertices.map((q) => q.u)) * r) / 2;
  const end = (m.rows - 1) * step;
  const mid = (l + h) / 2;
  return {
    units,
    pattern,
    vertices,
    byKey,
    faces,
    rods,
    step,
    oxygen,
    center,
    dot,
    sw,
    fs,
    caption,
    top,
    left,
    bottom,
    right,
    l,
    h,
    end,
    mid,
  };
}
