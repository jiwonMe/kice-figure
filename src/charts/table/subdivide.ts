import { t } from "../../i18n/index.js";
import {cellGrid, pack, selectionRect, type CellGrid, type GridCell, type TableSlot} from "../table-compose.js";
import type {TableCell, TableMark} from "../table-types.js";
import type {TableEdit} from "./fill.js";
import {remapTear} from "./tear.js";
import {address} from "../../workspace/sheet.js";

type Panel = {source: GridCell; x: number; y: number; w: number; h: number; cell: TableCell};
const block = (q: GridCell): Panel => ({source: q, x: q.x, y: q.y, w: q.w, h: q.h, cell: q.cell});
const coordinate = (v: number) => Math.round(v * 1e7) / 1e7;

function stops(original: number[], edges: number[], removed?: number) {
  const values = new Set(original.filter((_, k) => k !== removed).map(coordinate));
  for (const n of edges) values.add(coordinate(n));
  const sorted = Array.from(values).sort((a, b) => a - b);
  const index = new Map(sorted.map((v, i) => [v, i]));
  const at = (v: number) => index.get(coordinate(v))!;
  let i = 0;
  const lines = sorted.slice(0, -1).map((v, k) => {
    while (i + 1 < original.length - 1 && coordinate(original[i + 1]) <= v) i++;
    return {inherited: i, size: sorted[k + 1] - v};
  });
  return {lines, at};
}

const styleFields = ["padding", "fit", "font", "fontSize", "align", "lineHeight", "fill", "dx", "dy"] as const;

/** Cut only at visible cell boundaries. All surrounding cells span the new
 * grid lines, so local sizing and arbitrary splits remain ordinary table JSON. */
function regrid(
  mark: TableMark,
  g: CellGrid,
  panels: Panel[],
  selected: Set<string>,
  remove?: {axis: "col" | "row"; at: number},
): TableEdit {
  const x = stops(
    g.xs,
    panels.flatMap((c) => [c.x, c.x + c.w]),
    remove?.axis === "col" ? remove.at : undefined,
  );
  const y = stops(
    g.ys,
    panels.flatMap((c) => [c.y, c.y + c.h]),
    remove?.axis === "row" ? remove.at : undefined,
  );
  if (x.lines.length * y.lines.length > 65536) throw Error(t('셀을 더 나누면 표가 너무 커집니다.'));
  const columns = x.lines.map(({inherited, size}) => ({...g.columns[inherited], width: size}));
  const rows = y.lines.map(({inherited, size}) => ({...g.rows[inherited], height: size}));
  const ids: string[] = [];
  const slots = panels.map((p): TableSlot => {
    const col = x.at(p.x),
      row = y.at(p.y);
    const colSpan = x.at(p.x + p.w) - col,
      rowSpan = y.at(p.y + p.h) - row;
    if (!colSpan || !rowSpan) throw Error(t('이 셀은 더 작게 나눌 수 없습니다.'));
    if (selected.has(p.source.id)) ids.push(address(row, col));
    let cell = p.cell;
    if (x.lines[col].inherited !== p.source.col || y.lines[row].inherited !== p.source.row) {
      const after = {...mark, ...columns[col], ...rows[row]};
      const old = {...mark, ...g.columns[p.source.col], ...g.rows[p.source.row]};
      const fallback = {
        padding: 4,
        fit: false,
        font: "kice:gothic",
        fontSize: 18,
        align: "center",
        lineHeight: (mark.fontSize ?? 18) * 1.15,
        fill: "white",
        dx: 0,
        dy: 0,
      };
      for (const k of styleFields) {
        if ((typeof cell === "object" && k in cell) || old[k] === after[k]) continue;
        cell = {...(typeof cell === "object" ? cell : {text: cell}), [k]: old[k] ?? fallback[k]};
      }
    }
    return {cell, row, col, colSpan, rowSpan, index: 0};
  });
  const result = pack(mark, rows, slots);
  result.columns = columns;
  if (mark.snap && rows.some((q) => !Number.isInteger(q.height))) delete result.snap;
  if (mark.doubleRules)
    result.doubleRules = mark.doubleRules.map((d) =>
      d.afterRow !== undefined
        ? {...d, afterRow: y.at(g.ys[d.afterRow])}
        : {...d, afterColumn: x.at(g.xs[d.afterColumn])},
    );
  if (mark.tear) {
    const left = mark.tear.side === "left";
    result.tear = remapTear(mark.tear, (p) => {
      const col = left ? x.at(g.xs[p.col + 1]) - 1 : x.at(g.xs[p.col]);
      const row = y.at(g.ys[p.row]);
      if (!Number.isInteger(col) || !Number.isInteger(row))
        throw Error(t('찢김 시작점에서는 줄이나 칸 전체를 선택해 움직이세요.'));
      return {row, col};
    });
  }
  return {mark: result, ids};
}

function emptyStyle(cell: TableCell): TableCell {
  if (typeof cell !== "object") return "";
  const kept = Object.fromEntries(styleFields.flatMap((k) => (cell[k] === undefined ? [] : [[k, cell[k]]])));
  return Object.keys(kept).length ? {text: "", ...kept} : "";
}

export function divideCells(mark: TableMark, selection: GridCell[], rows: number, columns: number): TableEdit {
  if (
    !selection.length ||
    ![rows, columns].every((n) => Number.isInteger(n) && n >= 1 && n <= 32) ||
    rows * columns === 1
  )
    throw Error(t('1~32 범위에서 행 또는 열을 두 개 이상으로 나누세요.'));
  if (mark.pairs) throw Error(t('거리표는 항목을 추가하여 행과 열을 함께 늘리세요.'));
  if (mark.choices && rows > 1) throw Error(t('선택지 표에서는 열만 나눌 수 있습니다.'));
  const grid = cellGrid(mark);
  const selected = new Set(selection.map((c) => c.id));
  if (grid.cells.length + selected.size * (rows * columns - 1) > 65536)
    throw Error(t('셀을 더 나누면 표가 너무 커집니다.'));
  const panels: Panel[] = [];
  for (const cell of grid.cells) {
    if (!selected.has(cell.id)) {
      panels.push(block(cell));
      continue;
    }
    const w = cell.w / columns,
      h = cell.h / rows;
    if (w < 1 || h < 1) throw Error(t('나눈 셀이 너무 작습니다. 셀 크기부터 늘려 주세요.'));
    const blank = emptyStyle(cell.cell);
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < columns; j++)
        panels.push({
          x: cell.x + j * w,
          y: cell.y + i * h,
          w,
          h,
          source: cell,
          cell: i || j ? blank : cell.cell,
        });
  }
  return regrid(mark, grid, panels, selected);
}

/** Shift+arrows adjust a single local seam, keeping the other rows, columns
 * and the outside box still. Never slice a neighbour crossing a corner. */
export function moveLocalEdge(mark: TableMark, cells: GridCell[], axis: "col" | "row", delta: number): TableEdit {
  const grid = cellGrid(mark);
  if (mark.pairs) throw Error(t('거리표는 Ctrl과 방향키로 한 행 또는 열 전체를 조절하세요.'));
  const horizontal = axis === "col";
  const cross = horizontal ? "row" : "col",
    size = horizontal ? "w" : "h",
    pos = horizontal ? "x" : "y";
  const span = horizontal ? "colSpan" : "rowSpan",
    crossSpan = horizontal ? "rowSpan" : "colSpan";
  const selected = new Set(cells.map((c) => c.id));
  if (!cells.length || !selectionRect(cells).full) throw Error(t('연속된 범위를 선택하세요.'));
  if (mark.choices && !horizontal) throw Error(t('선택지의 전체 행 높이를 조절하세요.'));
  const rect = selectionRect(cells);
  const edge = rect[axis] + rect[span];
  if (mark.doubleRules?.some((d) => (horizontal ? d.afterColumn : d.afterRow) === edge))
    throw Error(t('이중선은 줄이나 칸 전체를 선택해 옮겨 주세요.'));
  const touching = grid.cells.filter(
    (c) => c[axis] === edge && c[cross] < rect[cross] + rect[crossSpan] && c[cross] + c[crossSpan] > rect[cross],
  );
  if (!touching.length) throw Error(t('표 바깥쪽은 Ctrl과 방향키로 조절하세요.'));
  if (touching.some((c) => c[cross] < rect[cross] || c[cross] + c[crossSpan] > rect[cross] + rect[crossSpan]))
    throw Error(t('옆의 병합 셀 높이와 너비에 맞춰 범위를 선택하세요.'));
  const neighbours = new Set(touching);
  const target = new Set(grid.cells.filter((c) => selected.has(c.id) && c[axis] + c[span] === edge));
  const amount = Math.max(
    1 - Math.min(...[...target].map((c) => c[size])),
    Math.min(delta, Math.min(...touching.map((c) => c[size])) - 1),
  );
  if (!amount) return {mark, ids: [...selected]};
  const panels = grid.cells.map((c) => {
    const p = block(c);
    if (target.has(c)) p[size] += amount;
    if (neighbours.has(c)) {
      p[pos] += amount;
      p[size] -= amount;
    }
    return p;
  });
  return regrid(mark, grid, panels, selected, {axis, at: edge});
}
