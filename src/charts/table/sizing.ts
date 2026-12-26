import { t } from "../../i18n/index.js";
import {cellGrid, cellValue, type CellGrid, type GridCell} from "../table-compose.js";
import type {TableMark} from "../table-types.js";
import {printLabelWidth} from "../../print/typography.js";
import {tableTextLayout} from "../table-inline.js";

export type TableAxis = "col" | "row";

export function trackIndices(cells: GridCell[], axis: TableAxis) {
  const span = axis === "col" ? "colSpan" : "rowSpan";
  const ids = new Set<number>();
  for (const cell of cells) for (let n = 0; n < cell[span]; n++) ids.add(cell[axis] + n);
  return [...ids].sort((a, b) => a - b);
}

export function trackSizes(g: CellGrid, axis: TableAxis) {
  const edges = axis === "col" ? g.xs : g.ys;
  return edges.slice(1).map((v, i) => v - edges[i]);
}

function sized(mark: TableMark, grid: CellGrid, axis: TableAxis, sizes: number[]): TableMark {
  if (sizes.some((n) => !Number.isFinite(n) || n <= 0)) throw Error(t('셀 크기는 0보다 커야 합니다.'));
  if (axis === "row") return {...mark, rows: grid.rows.map((row, i) => ({...row, height: sizes[i]}))};
  const columns = grid.columns.map((col, i) => ({...col, width: sizes[i]}));
  const result = {...mark};
  result.columns = columns;
  if (result.width !== undefined) result.width = sizes.reduce((a, b) => a + b, 0);
  return result;
}

export type SizeEdit = {set: number} | {by: number; fixed?: boolean} | "equal" | "fit";

export function sizeTracks(mark: TableMark, axis: TableAxis, indices: number[], edit: SizeEdit) {
  const grid = cellGrid(mark);
  const sizes = trackSizes(grid, axis);
  const valid = [...new Set(indices)]
    .filter((i) => Number.isInteger(i) && i >= 0 && i < sizes.length)
    .sort((a, b) => a - b);
  if (!valid.length) return mark;
  if (edit === "fit") fitTracks(grid, axis, valid, sizes);
  else if (edit === "equal") {
    if (valid.length < 2)
      throw Error(
        axis === "col" ? t('너비를 맞출 열을 두 개 이상 선택하세요.') : t('높이를 맞출 행을 두 개 이상 선택하세요.'),
      );
    const total = valid.reduce((s, i) => s + sizes[i], 0);
    for (const i of valid) sizes[i] = total / valid.length;
  } else if ("set" in edit) {
    for (const i of valid) sizes[i] = edit.set;
  } else {
    const next = valid.at(-1)! + 1;
    if (edit.fixed && next === sizes.length) throw Error(t('이웃 셀이 없습니다. Ctrl과 방향키로 표 크기를 변경하세요.'));
    let delta = edit.by;
    if (edit.fixed) delta = Math.min(delta, Math.max(0, sizes[next] - 1) / valid.length);
    delta = Math.max(delta, ...valid.map((i) => Math.min(0, 1 - sizes[i])));
    if (!delta) return mark;
    if (edit.fixed) sizes[next] -= delta * valid.length;
    for (const i of valid) sizes[i] += delta;
  }
  return sized(mark, grid, axis, sizes);
}

function minimum(c: GridCell) {
  const fs = c.style.fontSize ?? 18,
    pad = c.style.padding ?? 4,
    leading = c.style.lineHeight ?? fs * 1.15;
  const font = c.style.font === "kice:serif" ? "kice:serif" : "kice:gothic";
  const width = (text: string) => printLabelWidth(text, fs, font);
  const measure = (value: string | number) => String(value).split("\n").map(width);
  const cell = c.cell;
  let w = 0,
    h = 0;
  if (typeof cell === "object" && "fraction" in cell) {
    w = Math.max(...cell.fraction.flatMap(measure)) + fs * 0.7;
    h = fs * 2.55;
  } else if (typeof cell === "object" && "diagonal" in cell) {
    const {top, bottom} = cell.diagonal;
    const a = measure(top),
      b = measure(bottom);
    w = Math.max(...a, ...b) * 2.1;
    h = fs * 0.85 + leading * (a.length + b.length);
  } else {
    const layout = tableTextLayout({...c.style, x: 0, y: 0, w: 1e6, h: 1e6}, cell);
    const widths = layout ? layout.rows.map((r) => r.width) : measure(cellValue(cell));
    w = Math.max(0, ...widths);
    const boxed = !!layout?.blanks.length;
    h = fs * (boxed ? 1.36 : 1.15) + Math.max(0, widths.length - 1) * Math.max(leading, boxed ? fs * 1.36 : 0);
  }
  return {
    col: Math.ceil(Math.max(fs * 1.5, w * 1.035) + pad * 2 + 2 * Math.abs(c.style.dx ?? 0)),
    row: Math.ceil(h + Math.max(4, fs * 0.28) + 2 * Math.abs(c.style.dy ?? 0)),
  };
}

/** Account for a merged label only once. Its neighbours keep their
 * measured size, with any remaining deficit shared by participating tracks. */
function fitTracks(grid: CellGrid, axis: TableAxis, indices: number[], sizes: number[]) {
  const chosen = new Set(indices),
    span = axis === "col" ? "colSpan" : "rowSpan";
  for (const i of indices) sizes[i] = 1;
  const sorted = grid.cells.slice().sort((a, b) => a[span] - b[span]);
  for (const c of sorted) {
    const slots = Array.from({length: c[span]}, (_, i) => c[axis] + i);
    const flexible = slots.filter((i) => chosen.has(i));
    if (!flexible.length) continue;
    const need = minimum(c)[axis] - slots.reduce((n, i) => n + sizes[i], 0);
    if (need > 0) for (const i of flexible) sizes[i] += need / flexible.length;
  }
}
