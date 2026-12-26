import { t } from "../../i18n/index.js";
import type {TableMark, TablePairs, TableCell} from "../table-types.js";
import type {CellGrid} from "../table-compose.js";
import {pairColumn} from "./pairs.js";

export function pairGrid(cx: number, cy: number, unit = 1): Extract<TableMark, {width: number; from?: never}> {
  const scale = (v: number) => Math.round(v * unit * 1000) / 1000;
  const width = scale(336),
    rowHeight = scale(39);
  return {
    type: "table",
    name: "거리 비교표",
    x: cx - width / 2,
    y: cy - rowHeight * 2,
    fontSize: scale(20),
    fit: true,
    padding: scale(4),
    rowHeight,
    width,
    pairs: {side: "left", gapX: scale(4), gapY: scale(4)},
    strokeWidth: scale(1),
    rows: [
      {cells: ["(가)"]},
      {cells: ["120", "(나)"]},
      {cells: ["260", "180", "(다)"]},
      {cells: ["350", "240", "110", "(라)"]},
    ],
  };
}

export function mirrorPairs(mark: TableMark): TableMark {
  if (!mark.pairs || !mark.rows) throw Error(t('거리표를 선택하세요.'));
  const pairs: TablePairs = {...mark.pairs, side: mark.pairs.side === "right" ? "left" : "right"};
  const rows = mark.rows.map((q) => ({...q, cells: q.cells.slice().reverse()}));
  // A short column list starts on the left. Expand it before reversing.
  const columns = mark.columns?.slice();
  if (columns) {
    if (mark.width !== undefined) while (columns.length < rows.length) columns.push({});
    columns.reverse();
  }
  return {...mark, pairs, rows, ...(columns && {columns})} as TableMark;
}

/** Physical rows are in item order. With right-aligned steps the first
 * column belongs to the last item. Translate an entire permutation together,
 * including empty slots for insertions and repeated slots for duplicates. */
export function arrangePairs(mark: TableMark, grid: CellGrid, axis: "row" | "col", indices: number[]): TableMark {
  const {pairs} = mark;
  const n = grid.rows.length;
  if (!pairs) throw Error(t('거리표를 선택하세요.'));
  if (indices.length < 2 || indices.length > 256) throw Error(t('거리표 항목은 2~256개까지 둘 수 있습니다.'));
  if (indices.some((i) => !Number.isInteger(i) || i < -1 || i >= n)) throw Error(t('거리표의 항목을 확인하세요.'));
  const order =
    axis === "col" && pairs.side === "right"
      ? indices
          .slice()
          .reverse()
          .map((i) => (i < 0 ? i : n - 1 - i))
      : indices;
  const colOf = (i: number) => pairColumn(pairs, n, i);
  const item = (a: number, b: number) => grid.map[Math.max(a, b)][colOf(Math.min(a, b))].cell;
  const existing = new Set(
    grid.rows.map((_, i) => {
      const c = item(i, i);
      return typeof c === "object" ? ("text" in c ? String(c.text) : "") : String(c);
    }),
  );
  let k = 0;
  function name() {
    let label = "";
    do {
      const letter = "가나다라마바사아자차카타파하"[k++];
      label = letter ? `(${letter})` : `항목 ${k}`;
    } while (existing.has(label));
    existing.add(label);
    return label;
  }
  const rows = order.map((a, r) => {
    const cells: TableCell[] = order.slice(0, r + 1).map((b, c) => {
      if (a < 0 || b < 0) return r === c ? name() : "";
      if (a === b && r !== c) return "";
      return item(a, b);
    });
    if (pairs.side === "right") cells.reverse();
    return a < 0 ? {height: grid.rows.at(-1)?.height, cells} : {...grid.rows[a], cells};
  });
  const fallback = grid.width / n;
  const columns = order.map((i) => (i < 0 ? {width: fallback} : grid.columns[colOf(i)]));
  if (pairs.side === "right") columns.reverse();
  const next = {...mark, rows};
  if (mark.width !== undefined) next.width = columns.reduce((a, c) => a + c.width, 0);
  if (mark.columns?.length || mark.width === undefined) next.columns = columns;
  return next;
}
