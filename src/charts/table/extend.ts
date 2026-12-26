import { t as tr } from "../../i18n/index.js";
import {cellValue, editCells, replaceText, selectionRect, type GridCell, type CellGrid} from "../table-compose.js";
import type {TableMark} from "../table-types.js";
import {seriesValue} from "./fill.js";

export type FillAxis = "row" | "col";
export type Extension = {
  targets: {cell: GridCell; value: string}[];
  overwrite: number;
  series: boolean;
  end: GridCell;
};

/** Read each line in drag order. A longer sample is extended arithmetically
 * only when the whole sample agrees with the inferred sequence. */
function pattern(sample: GridCell[], repeat: boolean) {
  const values = sample.map((c) => cellValue(c.cell));
  const [a, b] = values;
  const series =
    !repeat &&
    !!a &&
    !!b &&
    a !== b &&
    values.every((value, i) => seriesValue(a, b, i) === value) &&
    seriesValue(a, b, 2) !== a;
  return {series, at: (i: number) => (series ? seriesValue(a, b, values.length + i) : values[i % values.length])};
}

export function extendSelection(
  grid: CellGrid,
  selection: GridCell[],
  axis: FillAxis,
  to: number,
  repeat = false,
): Extension | undefined {
  if (!selection.length) return;
  const rect = selectionRect(selection);
  if (!rect.full) throw Error(tr('한 덩어리로 붙은 셀을 선택하세요.'));
  const vertical = axis === "row";
  const cross = vertical ? "col" : "row",
    crossSpan = vertical ? "colSpan" : "rowSpan",
    span = vertical ? "rowSpan" : "colSpan";
  const start = rect[axis],
    stop = start + rect[span],
    endCross = rect[cross] + rect[crossSpan];
  const limit = vertical ? grid.rows.length : grid.columns.length;
  if (!Number.isInteger(to) || to < 0 || to >= limit || (to >= start && to < stop)) return;
  const back = to < start,
    step = back ? -1 : 1;
  const from = back ? start - 1 : stop;
  const cell = (n: number, k: number) => {
    const q = vertical ? grid.map[n][k] : grid.map[k][n];
    if (!q) throw Error(tr('거리표의 빈 영역까지 채울 수 없어요.'));
    return q;
  };
  const last = cell(to, endCross - 1);
  const until = last[axis] + (back ? 0 : last[span] - 1);
  const targets: Extension["targets"] = [];
  let overwrite = 0,
    series = false;
  for (let k = rect[cross]; k < endCross; ) {
    const breadth = cell(start, k)[crossSpan];
    function check(q: GridCell) {
      if (q[cross] !== k || q[crossSpan] !== breadth) throw Error(tr('병합한 셀의 범위가 달라 채울 수 없어요.'));
      if (typeof q.cell === "object" && !("text" in q.cell)) throw Error(tr('분수와 대각선 칸은 따로 입력하세요.'));
      return q;
    }
    const sample: GridCell[] = [];
    for (let n = start; n < stop; ) {
      const q = check(cell(n, k));
      sample.push(q);
      n += q[span];
    }
    const seq = pattern(back ? sample.reverse() : sample, repeat);
    series ||= seq.series;
    for (let n = from, i = 0; step * (until - n) >= 0; i++) {
      const q = check(cell(n, k)),
        edge = q[axis] + (back ? 0 : q[span] - 1);
      if (step * (edge - until) > 0) throw Error(tr('병합한 셀의 끝까지 끌어 주세요.'));
      const value = seq.at(i),
        previous = cellValue(q.cell);
      if (previous && previous !== value) overwrite++;
      targets.push({cell: q, value});
      n = edge + step;
    }
    k += breadth;
  }
  return {targets, overwrite, series, end: last};
}

export function applyExtension(mark: TableMark, extension: Extension) {
  const values = new Map(extension.targets.map((t) => [t.cell.id, t.value]));
  return editCells(
    mark,
    extension.targets.map((t) => t.cell),
    (cell, c) => replaceText(cell, values.get(c.id)!),
  );
}
