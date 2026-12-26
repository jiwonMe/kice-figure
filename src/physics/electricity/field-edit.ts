import { t } from "../../i18n/index.js";
import type {FieldAnchor, FieldDiagramMark, FieldPoint, FieldVector, FieldWire, FieldRegion} from "./field-types.js";
import type {Path} from "../../workspace/figure-path.js";
import type {Sheet} from "../../workspace/sheet.js";
import {nextId} from "../../science-edit.js";
import {fieldMotion, fieldPlane} from "./field-geometry.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";

export function fieldPart(mark: FieldDiagramMark, key: string) {
  for (const [i, p] of mark.points.entries()) if (key === "point:" + p.id) return {kind: "point", i} as const;
  for (const [i, w] of (mark.wires ?? []).entries()) {
    if (key === "wire:" + w.id) return {kind: "wire", i} as const;
    if (w.current && key === "current:" + w.id) return {kind: "current", i} as const;
  }
  for (const kind of ["vectors", "regions", "guides", "angles"] as const) {
    const i = mark[kind]?.findIndex((_, j) => key === kind + ":" + j) ?? -1;
    if (i >= 0) return {kind, i};
  }
  for (const kind of ["xAxis", "yAxis"] as const) if (key === kind && mark[kind]) return {kind} as const;
}

export function removeFieldPart(mark: FieldDiagramMark, key: string) {
  const sel = fieldPart(mark, key);
  if (!sel) return mark;
  const next = structuredClone(mark);
  if (sel.kind === "xAxis" || sel.kind === "yAxis") delete next[sel.kind];
  else if (sel.kind === "point") {
    const [p] = next.points.splice(sel.i, 1);
    if (next.vectors) next.vectors = next.vectors.filter((v) => v.from !== p.id);
    if (next.guides) next.guides = next.guides.filter((g) => g.from !== p.id && g.to !== p.id);
    if (next.angles) next.angles = next.angles.filter((g) => g.vertex !== p.id && g.from !== p.id && g.to !== p.id);
  } else if (sel.kind === "current") delete next.wires![sel.i].current;
  else if (sel.kind === "wire") next.wires!.splice(sel.i, 1);
  else if (sel.i !== undefined) next[sel.kind]!.splice(sel.i, 1);
  return next;
}

export function withCharge(mark: FieldDiagramMark, kind: FieldPoint["kind"] = "charge") {
  const id = nextId(mark.points, "P");
  const x0 = mark.xAxis?.min ?? -2,
    x1 = mark.xAxis?.max ?? 2;
  const y0 = mark.yAxis?.min ?? 0,
    y1 = mark.yAxis?.max ?? 0;
  let x = 0,
    y = 0;
  // Prefer empty grid intersections, starting at the origin.
  let best = Infinity;
  for (let i = Math.max(-32, Math.ceil(x0)); i <= Math.min(32, Math.floor(x1)); i++)
    for (let j = Math.max(-32, Math.ceil(y0)); j <= Math.min(32, Math.floor(y1)); j++) {
      if (mark.points.some((p) => Math.hypot(p.x - i, p.y - j) < 0.3)) continue;
      const distance = Math.abs(i) + Math.abs(j) * 1.5 + (i < 0 ? 0.1 : 0);
      if (distance < best) {
        best = distance;
        x = i;
        y = j;
      }
    }
  if (!Number.isFinite(best)) {
    x = (x0 + x1) / 2;
    y = (y0 + y1) / 2;
  }
  const point: FieldPoint = {id, x, y, label: id, kind};
  return {...mark, points: [...mark.points, point]};
}

export function addVector(m: FieldDiagramMark, from: FieldAnchor) {
  const v: FieldVector = {from, angle: 30, length: 0.86, label: "*E*"};
  return {...m, vectors: [...(m.vectors ?? []), v]};
}

export function addWire(m: FieldDiagramMark, kind: FieldWire["kind"]) {
  const wires = m.wires ?? [],
    id = nextId(wires, "W");
  const w: FieldWire =
    kind === "loop"
      ? {kind, id, center: {x: 0, y: 0}, radius: 1, label: id}
      : {kind, id, from: {x: -1, y: -1.25}, to: {x: -1, y: 1.25}, label: id, dx: -24, dy: 0};
  return {...m, wires: [...wires, w]};
}

export function dragFieldPoint(m: FieldDiagramMark, p: FieldPoint, delta: DiagramPoint) {
  const {invert, ax, ay} = fieldPlane(m);
  const motion = fieldMotion(m, p);
  const d = invert(delta);
  const project = (angle: number) =>
    (delta.x * Math.cos((angle * Math.PI) / 180) - delta.y * Math.sin((angle * Math.PI) / 180)) / m.unit;
  const snap = (n: number) => (m.snap ? Number((Math.round(n / m.snap) * m.snap).toFixed(8)) : Number(n.toFixed(5)));
  return {
    x: motion === "y" ? p.x : snap(p.x + (motion === "x" ? project(ax) : d.x)),
    y: motion === "x" ? p.y : snap(p.y + (motion === "y" ? project(ay) : d.y)),
  };
}

export function resizeSymbolGrid(r: FieldRegion, columns: number, rows: number) {
  const old = r.columns ?? 2;
  const hiddenSymbols = (r.hiddenSymbols ?? [])
    .filter((k) => k % old < columns && Math.floor(k / old) < rows)
    .map((k) => Math.floor(k / old) * columns + (k % old));
  return {...r, columns, rows, hiddenSymbols};
}
export function toggleFieldSymbol(r: FieldRegion, index: number) {
  const hidden = new Set(r.hiddenSymbols);
  if (hidden.has(index)) hidden.delete(index);
  else hidden.add(index);
  return Array.from(hidden).sort((a, b) => a - b);
}

export function momentValues(r: FieldRegion, columns = r.columns ?? 3, rows = r.rows ?? 3) {
  const oldWidth = r.columns ?? 3;
  return Array.from({length: rows * columns}, (_, k) => {
    const j = Math.floor(k / columns),
      i = k % columns;
    const q = i < oldWidth && j < (r.rows ?? 3) ? r.moments?.[oldWidth * j + i] : undefined;
    return q === undefined ? (r.angle ?? 90) : q;
  });
}

export function momentSheet(r: FieldRegion, path: Path): Sheet {
  const values = momentValues(r),
    w = r.columns ?? 3,
    h = r.rows ?? 3;
  return {
    headers: Array.from({length: w}, (_, i) => i + 1 + "열 (°)"),
    rows: Array.from({length: h}, (_, j) => values.slice(j * w, j * w + w).map((value) => ({value}))),
    write({row, col}, matrix) {
      const result = values.slice();
      for (const [j, line] of matrix.entries())
        for (const [i, raw] of line.entries()) {
          if (i + col >= w || j + row >= h) throw Error(t('현재 자성체의 범위를 벗어났습니다.'));
          const value = raw.trim() ? Number(raw) : null;
          if (value !== null && !Number.isFinite(value)) throw Error(t('각도 또는 빈칸을 입력하세요.'));
          result[(j + row) * w + i + col] = value;
        }
      return [[[...path, "moments"], result]];
    },
  };
}
