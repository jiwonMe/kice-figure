import { t } from "../../i18n/index.js";
import {arrangePairs} from "./pair-edit.js";
import {cellGrid, editTableLine, pack, type CellGrid, type TableSlot} from "../table-compose.js";
import type {TableMark} from "../table-types.js";
import type {TableAxis} from "./sizing.js";
import {remapTear} from "./tear.js";
import {choiceStart} from "../choices/layout.js";

function validLines(grid: CellGrid, axis: TableAxis, indices: number[]) {
  const count = axis === "row" ? grid.rows.length : grid.columns.length;
  const list = [...new Set(indices)].sort((a, b) => a - b);
  if (!list.length || list.some((i) => !Number.isInteger(i) || i < 0 || i >= count))
    throw Error(t('행이나 열을 먼저 선택하세요.'));
  return {list, count};
}

export type TrackEdit = {mark: TableMark; indices: number[]};
export type InsertSide = "before" | "after";
function ensureSize(g: CellGrid, axis: TableAxis, extra: number) {
  if (
    (axis === "row" ? g.rows.length + extra : g.columns.length + extra) *
      (axis === "row" ? g.columns.length : g.rows.length) >
    65536
  )
    throw Error(t('표가 너무 큽니다. 추가할 개수를 줄여 주세요.'));
}

export function changeTracks(
  mark: TableMark,
  axis: TableAxis,
  indices: number[],
  action: InsertSide | "delete",
  n = 1,
): TrackEdit {
  const grid = cellGrid(mark);
  const {list, count} = validLines(grid, axis, indices);
  let next = mark;
  if (action === "delete") {
    if (list.length >= count) throw Error(t('표에는 최소 한 행과 한 열이 필요합니다.'));
    if (mark.pairs) {
      const order = Array.from({length: count}, (_, i) => i).filter((i) => !list.includes(i));
      next = arrangePairs(mark, grid, axis, order);
    } else for (let j = list.length - 1; j >= 0; j--) next = editTableLine(next, axis, list[j], true);
    return {mark: next, indices: [Math.min(count - list.length - 1, list[0])]};
  }
  if (!Number.isInteger(n) || n < 1 || n > 100) throw Error(t('추가할 개수는 1~100 사이로 입력하세요.'));
  ensureSize(grid, axis, n);
  const at = action === "before" ? list[0] : list.at(-1)! + 1;
  if (mark.pairs) {
    const order = Array.from({length: count}, (_, i) => i);
    order.splice(at, 0, ...Array<number>(n).fill(-1));
    next = arrangePairs(mark, grid, axis, order);
  } else for (let i = 0; i < n; i++) next = editTableLine(next, axis, at);
  return {mark: next, indices: Array.from({length: n}, (_, i) => at + i)};
}

function arrange(mark: TableMark, g: CellGrid, axis: TableAxis, order: number[], extraAt?: number, extraCount = 0) {
  if (mark.pairs) return arrangePairs(mark, g, axis, order);
  const row = axis === "row";
  const span = row ? "rowSpan" : "colSpan";
  const positions = new Map<number, number[]>();
  order.forEach((value, index) => {
    const list = positions.get(value) ?? [];
    list.push(index);
    positions.set(value, list);
  });
  const slots: TableSlot[] = [];
  for (const c of g.cells) {
    const start = c[axis];
    const dest = positions.get(start)!;
    for (let j = 1; j < c[span]; j++) {
      const next = positions.get(start + j)!;
      if (next.length !== dest.length || next.some((v, i) => v !== dest[i] + j))
        throw Error(t('병합된 부분을 모두 포함하거나 병합을 해제하세요.'));
    }
    for (const at of dest) slots.push({...c, [axis]: at});
  }
  const rows = row ? order.map((i) => g.rows[i]) : g.rows;
  const result = pack(mark, rows, slots);
  if (!row) {
    const columns = order.map((i) => g.columns[i]);
    result.columns = columns;
    if (result.width !== undefined) result.width = columns.reduce((s, c) => s + c.width, 0);
  }
  if (extraAt !== undefined && mark.tear) {
    result.tear = remapTear(mark.tear, (p) => (p[axis] >= extraAt ? {...p, [axis]: p[axis] + extraCount} : p));
  }
  if (extraAt !== undefined && mark.doubleRules) {
    result.doubleRules = mark.doubleRules.map((d) => {
      if (row && d.afterRow !== undefined && d.afterRow > extraAt) return {...d, afterRow: d.afterRow + extraCount};
      if (!row && d.afterColumn !== undefined && d.afterColumn > extraAt)
        return {...d, afterColumn: d.afterColumn + extraCount};
      return d;
    });
  }
  return result;
}

/** A destination is a gap, numbered in the original table (0 ... count). */
export function moveTracks(mark: TableMark, axis: TableAxis, indices: number[], destination: number): TrackEdit {
  const g = cellGrid(mark);
  const {list, count} = validLines(g, axis, indices);
  const selected = new Set(list);
  if (!Number.isInteger(destination) || destination < 0 || destination > count)
    throw Error(t('표 안의 경계에 놓아 주세요.'));
  if (mark.choices && axis === "row" && Math.min(list[0], destination) < choiceStart(mark.choices))
    throw Error(t('선택지 머리글은 첫 행에 두세요.'));
  const order = Array.from({length: count}, (_, i) => i).filter((i) => !selected.has(i));
  const at = destination - list.filter((k) => k < destination).length;
  order.splice(at, 0, ...list);
  if (order.every((n, i) => n === i)) return {mark, indices: list};
  return {mark: arrange(mark, g, axis, order), indices: list.map((_, i) => at + i)};
}

export function duplicateTracks(mark: TableMark, axis: TableAxis, indices: number[]): TrackEdit {
  const g = cellGrid(mark);
  const {list, count} = validLines(g, axis, indices);
  ensureSize(g, axis, list.length);
  const at = list.at(-1)! + 1;
  const order = Array.from({length: count}, (_, i) => i);
  order.splice(at, 0, ...list);
  return {mark: arrange(mark, g, axis, order, at, list.length), indices: list.map((_, i) => at + i)};
}
