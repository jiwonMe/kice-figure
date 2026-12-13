import type {DiagramPoint} from "./diagram-types.js";
import type {FieldGrid} from "../physics/electricity/field-types.js";
import type {DiagramPainter} from "./diagram.js";
import {xy, type Plane} from "./projected.js";

const sequence = (a: number, b: number) =>
  Array.from({length: Math.max(0, Math.floor(b) - Math.ceil(a) + 1)}, (_, i) => i + Math.ceil(a));
export function checkGrid(g: FieldGrid | undefined) {
  if (!g) return;
  const {left, right, bottom, top, columns, rows} = g;
  if (left >= right || top <= bottom) throw new RangeError("Field grid needs positive extents");
  if ((!columns && right - left > 256) || (!rows && top - bottom > 256))
    throw new RangeError("Too many automatic grid lines");
}
export function drawGrid(p: DiagramPainter, g: FieldGrid | undefined, project: Plane) {
  if (!g) return;
  const {left, right, bottom, top, columns = sequence(left, right), rows = sequence(bottom, top)} = g;
  const segment = (a: DiagramPoint, b: DiagramPoint) =>
    p.path("M" + xy(a) + "L" + xy(b), g.strokeWidth ?? 0.9, undefined, "black", undefined, g.dash ?? [4, 3]);
  for (const x of columns) segment(project(x, bottom), project(x, top));
  for (const y of rows) segment(project(left, y), project(right, y));
}
