import { t } from "../../i18n/index.js";
import type {TableMark, TablePairs} from "../table-types.js";

export function pairOffset(pairs: TablePairs | undefined, n: number, row: number) {
  return pairs?.side === "right" ? n - row - 1 : 0;
}

export function pairColumn(pairs: TablePairs, n: number, index: number) {
  return pairs.side === "right" ? n - index - 1 : index;
}

/** Gaps consume space within the outer bounds. Distribute the remaining
 * space by original track size so that the two outside edges never move. */
function pairTracks(starts: number[], requested = 0) {
  const count = starts.length - 1;
  const length = starts[count];
  const gap = Math.max(0, Math.min(requested, (length / count) * 0.8));
  const ratio = 1 - ((count - 1) * gap) / length;
  const bounds = starts.slice(0, count).map((at, i) => ({
    at: at * ratio + i * gap,
    end: starts[i + 1] * ratio + i * gap,
  }));
  const lines = [...new Set(bounds.flatMap((q) => [q.at, q.end]))];
  return {bounds, lines};
}

export function pairLayout(mark: TableMark, xs: number[], ys: number[]) {
  const {pairs, rows = []} = mark;
  if (!pairs) return;
  if (mark.choices || mark.from || mark.tear || mark.doubleRules)
    throw Error(t('거리표는 고정 행과 단일 경계선으로 구성하세요.'));
  if (rows.length < 2 || rows.length > 256 || rows.length + 1 !== xs.length)
    throw Error(t('거리표는 행과 열 수가 같은 2~256개 항목으로 만드세요.'));
  rows.forEach((q, i) => {
    if (q.cells.length !== i + 1)
      throw Error(t('거리표 {0}행에는 {1}개의 셀이 필요합니다. 빈 삼각형은 생략하세요.', i + 1, i + 1));
    if (q.cells.some((c) => typeof c === "object" && ((c.rowSpan ?? 1) !== 1 || (c.colSpan ?? 1) !== 1)))
      throw Error(t('거리표에서는 셀을 합칠 수 없습니다.'));
  });
  const x = pairTracks(xs, pairs.gapX),
    y = pairTracks(ys, pairs.gapY);
  const label = (row: number, col: number) => pairColumn(pairs, rows.length, row) === col;
  return {
    offset: (r: number) => pairOffset(pairs, rows.length, r),
    label,
    xs: x.lines,
    ys: y.lines,
    box(row: number, col: number) {
      const a = x.bounds[col],
        b = y.bounds[row];
      return {x: a.at, y: b.at, w: a.end - a.at, h: b.end - b.at};
    },
    fill(row: number, col: number) {
      return label(row, col) ? {fill: pairs.labelFill ?? "#e6e6e6"} : {};
    },
  };
}
