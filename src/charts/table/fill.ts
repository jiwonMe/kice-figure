import { t } from "../../i18n/index.js";
import {parseClipboard} from "../../workspace/sheet.js";
import {
  cellGrid,
  cellValue,
  editCells,
  pasteTableValues,
  replaceText,
  selectionRect,
  type GridCell,
} from "../table-compose.js";
import type {TableMark} from "../table-types.js";

export type FillDirection = "down" | "right";
export type TableEdit = {mark: TableMark; ids: string[]};

export function setCellValues(mark: TableMark, cells: GridCell[], value: string) {
  return editCells(mark, cells, (original) => replaceText(original, value));
}

/** A single value goes only to the selected anchors (including disconnected
 * selections). Larger rectangles tile exactly or expand once from the corner. */
export function pasteCells(mark: TableMark, cells: GridCell[], text: string): TableEdit {
  if (!cells.length) throw Error(t('먼저 붙여넣을 셀을 선택하세요.'));
  const values = parseClipboard(text);
  const w = values.reduce((max, row) => Math.max(row.length, max), 0);
  if (w === 1 && values.length === 1)
    return {mark: setCellValues(mark, cells, values[0][0]), ids: cells.map((c) => c.id)};
  const rect = selectionRect(cells);
  const grid = cellGrid(mark);
  const allPairs = !!mark.pairs && cells.length === grid.cells.length;
  if (!rect.full && !allPairs) throw Error(t('여러 값을 붙여넣을 때는 연속된 범위를 선택하세요.'));
  const tiled =
    !allPairs &&
    rect.rowSpan % values.length === 0 &&
    rect.colSpan % w === 0 &&
    values.every((line) => line.length === w);
  const rows = tiled
    ? Array.from({length: rect.rowSpan}, (_, r) =>
        Array.from({length: rect.colSpan}, (_, c) => values[r % values.length][c % w]),
      )
    : values;
  const start = mark.pairs && rect.row === 0 && w === grid.columns.length ? {row: 0, col: 0} : rect;
  const next = pasteTableValues(mark, start, rows);
  const g = cellGrid(next);
  const ids = new Set<string>();
  for (const [r, row] of rows.entries())
    for (let c = 0; c < row.length; c++) {
      const cell = g.map[start.row + r][start.col + c];
      if (cell) ids.add(cell.id);
    }
  return {mark: next, ids: [...ids]};
}

const sequences = [
  "가나다라마바사아자차카타파하",
  "ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ",
  "㉠㉡㉢㉣㉤㉥㉦㉧㉨㉩㉪㉫㉬㉭",
  "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳",
  "갑을병정무기경신임계",
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  "abcdefghijklmnopqrstuvwxyz",
];

/** Infer an arithmetic series from two fields. A lone literal (including
 * a number) is repeated. Keep units, sign convention and leading zeroes. */
export function seriesValue(first: string, second: string, i: number) {
  if (i === 0 || !second || first === second) return first;
  if (i === 1) return second;
  const numeric = /^(.*?)([+−-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)([^\d]*)$/u;
  const a = first.match(numeric),
    b = second.match(numeric);
  if (a && b && a[1] === b[1] && a[3] === b[3]) {
    const number = (s: string) => Number(s.replaceAll(",", "").replace("−", "-"));
    const n = number(a[2]),
      d = number(b[2]) - n;
    const v = n + d * i;
    const decimals = Math.max(...[a, b].map((x) => x[2].split(".")[1]?.length ?? 0));
    if (Number.isFinite(v) && decimals <= 12 && Math.abs(v) < Number.MAX_SAFE_INTEGER) {
      const [whole, fraction] = Math.abs(v).toFixed(decimals).split(".");
      const padding = a[2].match(/^[+−-]?(0\d+)/)?.[1].length ?? 0;
      let digits = whole.padStart(padding, "0");
      if (a[2].includes(",") || b[2].includes(",")) digits = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      const sign =
        v < 0 && Number(whole + "." + (fraction ?? "0"))
          ? (a[2] + b[2]).includes("−")
            ? "−"
            : "-"
          : a[2].startsWith("+") && b[2].startsWith("+")
            ? "+"
            : "";
      return a[1] + sign + digits + (fraction ? "." + fraction : "") + a[3];
    }
  }
  if (first.length === second.length) {
    const k = first.split("").findIndex((ch, j) => ch !== second[j]);
    if (k >= 0 && first.slice(k + 1) === second.slice(k + 1)) {
      const list = sequences.find((s) => s.includes(first[k]) && s.includes(second[k]));
      if (list) {
        const start = list.indexOf(first[k]),
          delta = list.indexOf(second[k]) - start;
        const ch = list[start + i * delta];
        if (ch) return first.slice(0, k) + ch + first.slice(k + 1);
      }
    }
  }
  return i % 2 ? second : first;
}

export function fillCells(mark: TableMark, cells: GridCell[], direction: FillDirection, series = false) {
  if (cells.length < 2) throw Error(t('채울 셀을 두 개 이상 선택하세요.'));
  const down = direction === "down";
  const lines = new Map<number, GridCell[]>();
  for (const cell of cells) {
    const index = down ? cell.col : cell.row;
    if (!lines.has(index)) lines.set(index, []);
    lines.get(index)!.push(cell);
  }
  const values = new Map<string, string>();
  for (const line of lines.values()) {
    line.sort((a, b) => (down ? a.row - b.row : a.col - b.col));
    if (line.length < 2) continue;
    const first = cellValue(line[0].cell);
    const second = series ? cellValue(line[1].cell) : "";
    if (series && !first) continue;
    for (let i = 1; i < line.length; i++) {
      if (series && i === 1 && second) continue;
      values.set(line[i].id, seriesValue(first, second, i));
    }
  }
  if (!values.size)
    throw Error(
      series
        ? t('첫 셀에 값 하나를 입력하거나 연속된 값 둘과 빈칸을 선택하세요.')
        : t('한 줄 또는 한 칸 안에서 채울 범위를 선택하세요.'),
    );
  return editCells(mark, cells, (cell, q) => (values.has(q.id) ? replaceText(cell, values.get(q.id)!) : cell));
}

export function autoDirection(cells: GridCell[]): FillDirection {
  const rect = selectionRect(cells);
  if (rect.colSpan === 1) return "down";
  if (rect.rowSpan === 1) return "right";
  const below = cells.find((c) => c.col === rect.col && c.row > rect.row);
  const right = cells.find((c) => c.row === rect.row && c.col > rect.col);
  const has = (c?: GridCell) => !!(c && cellValue(c.cell));
  if (has(below) !== has(right)) return has(below) ? "down" : "right";
  return rect.rowSpan >= rect.colSpan ? "down" : "right";
}
