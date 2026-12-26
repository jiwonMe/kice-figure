import { t as tr } from "../i18n/index.js";
import type {OxygenShift, TetrahedralNetMark} from "./tetra-types.js";
import {tetraAxis, tetraLayout, tetraPattern, unitKey, vertexKey, type Oxygen} from "./tetra-geometry.js";
import type {Path} from "../workspace/figure-path.js";
import {address, type Sheet} from "../workspace/sheet.js";

export type TetraPreset = "single" | "chain" | "double" | "sheet" | "ring" | "cluster";
const presets = {
  single: {rows: 1, chains: 1},
  chain: {rows: 6, chains: 1},
  double: {rows: 7, chains: 2},
  sheet: {rows: 7, chains: 4},
  ring: {rows: 3, chains: 2, inward: true},
  cluster: {rows: 7, chains: 4, trim: true},
};
export function makeTetra(x: number, y: number, k = 1, preset: TetraPreset = "double"): TetrahedralNetMark {
  const m: TetrahedralNetMark = {
    type: "tetrahedralNet",
    x,
    y,
    ...presets[preset],
    style: "faces",
    radius: 17 * k,
    strokeWidth: 1.08 * k,
    fontSize: 22 * k,
  };
  const b = tetraLayout(m);
  return {...m, x: x - (b.left + b.right) / 2, y: y - (b.top + b.bottom) / 2};
}
export function changeTetra(m: TetrahedralNetMark, patch: Partial<TetrahedralNetMark>) {
  const next = {...m, ...patch};
  const hidden = new Set(next.omitted?.map(unitKey));
  const pattern = tetraPattern(next);
  if (!pattern.some((t) => !hidden.has(unitKey(t))))
    next.omitted = next.omitted?.filter((t) => unitKey(t) !== unitKey(pattern[0]));
  return next;
}
export function tetraPreset(m: TetrahedralNetMark, preset: TetraPreset) {
  const before = tetraLayout(m);
  const next = {...m, inward: false, trim: false, ...presets[preset]};
  delete next.omitted;
  delete next.shifts;
  const after = tetraLayout(next);
  next.x += (before.left + before.right - after.left - after.right) / 2;
  next.y += (before.top + before.bottom - after.top - after.bottom) / 2;
  return next;
}
export function tetraPart(m: TetrahedralNetMark, key: string) {
  if (key === "diagram") return {kind: key} as const;
  const {units, byKey} = tetraLayout(m);
  const unit = units.find((q) => "unit:" + q.key === key);
  if (unit) return {kind: "unit", unit} as const;
  const vertex = key.startsWith("vertex:") ? byKey.get(key.slice(7)) : undefined;
  if (vertex) return {kind: "vertex", vertex} as const;
}
export function removeTetraPart(m: TetrahedralNetMark, key: string) {
  const q = tetraPart(m, key);
  if (!q || q.kind === "diagram") return m;
  if (q.kind === "vertex") return {...m, shifts: m.shifts?.filter((v) => vertexKey(v) !== q.vertex.key) ?? []};
  if (tetraLayout(m).units.length <= 1) return m;
  const {row, chain} = q.unit;
  return {...m, omitted: [...(m.omitted ?? []), {row, chain}]};
}
const tidy = (v: number) => Math.round(v * 1000) / 1000;
export function shiftVertices(m: TetrahedralNetMark, points: Oxygen[], dx: number, dy: number, lock = false) {
  const d = tetraAxis(m, dx, dy, true);
  if (lock) d[Math.abs(d.x) > Math.abs(d.y) ? "y" : "x"] = 0;
  const out = new Map((m.shifts ?? []).map((t) => [vertexKey(t), t]));
  for (const {key, u, v, shift} of points) {
    const x = tidy(shift.x + d.x),
      y = tidy(shift.y + d.y);
    if (x || y) out.set(key, {u, v, x, y});
    else out.delete(key);
  }
  return [...out.values()];
}
export function tetraSheet(m: TetrahedralNetMark, path: Path): Sheet {
  const {vertices} = tetraLayout(m);
  return {
    headers: [tr("주소"), tr("공유 수"), tr("이동 X"), tr("이동 Y")],
    rows: vertices.map((q) => [
      {value: q.key, locked: true},
      {value: q.units.length, locked: true},
      {value: q.shift.x},
      {value: q.shift.y},
    ]),
    write({row, col}, matrix) {
      const shifts = new Map<string, OxygenShift>((m.shifts ?? []).map((t) => [vertexKey(t), {...t}]));
      matrix.forEach((line, j) =>
        line.forEach((raw, i) => {
          const x = col + i,
            y = row + j,
            q = vertices[y],
            where = address(y, x);
          if (!q || x > 3) throw Error(tr('{0} 사슬의 길이와 줄 수를 확인하세요.', where));
          if (x < 2) {
            if (raw !== (x ? String(q.units.length) : q.key)) throw Error(tr('{0} 공유 정보는 구조에서 계산합니다.', where));
            return;
          }
          if (!raw.trim() || !Number.isFinite(+raw)) throw Error(tr('{0} 이동 거리를 숫자로 입력하세요.', where));
          const t = shifts.get(q.key) ?? {u: q.u, v: q.v, x: 0, y: 0};
          t[x === 2 ? "x" : "y"] = +raw;
          shifts.set(q.key, t);
        }),
      );
      return [[[...path, "shifts"], [...shifts.values()].filter((q) => q.x || q.y)]];
    },
  };
}
