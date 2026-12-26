import { t } from "../../i18n/index.js";
import {clipboardField, parseClipboard} from "../../workspace/sheet.js";
import {cellGrid, cellValue, replaceText, type CellGrid} from "../table-compose.js";
import type {TableMark} from "../table-types.js";
import {pairColumn} from "./pairs.js";
import {arrangePairs} from "./pair-edit.js";

export function pairLabel(grid: CellGrid, index: number) {
  const first = grid.pairs?.offset(index) ?? 0;
  const label = grid.map[index][first];
  return grid.pairs?.label(index, first) ? label : grid.map[index][index];
}

export function pairMatrix(mark: TableMark) {
  if (!mark.pairs) throw Error(t('거리표를 먼저 선택하세요.'));
  const g = cellGrid(mark);
  const labels = g.rows.map((_, i) => cellValue(pairLabel(g, i).cell));
  const col = (i: number) => pairColumn(mark.pairs!, labels.length, i);
  return [
    ["", ...labels],
    ...labels.map((name, i) => [
      name,
      ...labels.map((_, j) => (i === j ? "" : cellValue(g.map[Math.max(i, j)][col(Math.min(i, j))].cell))),
    ]),
  ]
    .map((row) => row.map(clipboardField).join("\t"))
    .join("\n");
}

/** Accept the conventional named square matrix in either orientation.
 * Both halves are checked before changing even one cell. */
export function readPairMatrix(raw: string) {
  const matrix = parseClipboard(raw);
  const labels = matrix[0]?.slice(1).map((v) => v.trim()) ?? [];
  const n = labels.length;
  if (n < 2 || n > 256 || matrix.length !== n + 1)
    throw Error(t('첫 행과 첫 열에 같은 항목 이름을 넣은 정사각형 표를 붙여넣으세요.'));
  if (labels.some((x) => !x) || new Set(labels).size !== n) throw Error(t('첫 행에 서로 다른 항목 이름을 입력하세요.'));
  const lookup = new Map<string, string[]>();
  for (const [name, ...values] of matrix.slice(1)) {
    const label = name.trim();
    if (!labels.includes(label) || lookup.has(label))
      throw Error(t('첫 열의 ‘{0}’ 항목을 확인하세요. 이름은 행과 열에 한 번씩 있어야 합니다.', label));
    if (values.length > n) throw Error(t('첫 행보다 값이 많은 행이 있어요.'));
    lookup.set(label, values);
  }
  const data = labels.map((label, i) => {
    const row = lookup.get(label)!;
    const diagonal = row[i]?.trim();
    if (diagonal && diagonal !== label && !/^(0(?:\.0+)?|[-–—×])$/.test(diagonal))
      throw Error(t('‘{0}’과 같은 항목이 만나는 칸을 비워 주세요.', label));
    return labels.slice(0, i + 1).map((other, j) => {
      if (j === i) return label;
      const a = row[j] ?? "",
        b = lookup.get(other)![i] ?? "";
      if (a.trim() && b.trim() && a.trim() !== b.trim())
        throw Error(t('‘{0}’ ↔ ‘{1}’ 두 값이 다릅니다({2}, {3}). 한쪽을 비우거나 같은 값으로 맞춰 주세요.', other, label, b, a));
      return a.trim() ? a : b;
    });
  });
  return {labels, data};
}

export function applyPairMatrix(mark: TableMark, {labels, data}: ReturnType<typeof readPairMatrix>) {
  const grid = cellGrid(mark);
  const next =
    labels.length === grid.rows.length
      ? mark
      : arrangePairs(
          mark,
          grid,
          "row",
          labels.map((_, i) => (i < grid.rows.length ? i : -1)),
        );
  const rows = next.rows!.map((q, i) => {
    const line = next.pairs?.side === "right" ? data[i].slice().reverse() : data[i];
    return {...q, cells: line.map((v, j) => replaceText(q.cells[j], v))};
  });
  return {...next, rows};
}
