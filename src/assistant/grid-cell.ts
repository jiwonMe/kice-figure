import { t } from "../i18n/index.js";
import {gridFills, maxGridSide, type GridFill, type GridMapMark} from "../maps/grid/types.js";
import {paintCells} from "../maps/grid/edit.js";

/** A grid's blank cells are addressable even when the JSON omits empty rows.
 * Writing or erasing a slot never shifts adjacent cells. */
export function writeGridSlot(m: GridMapMark, tail: string[], value: unknown) {
  if (tail.length !== 5 || tail[0] !== "panels" || !["values", "fills"].includes(tail[2])) return false;
  const keys = [tail[1], tail[3], tail[4]];
  if (!keys.every((k) => /^(0|[1-9]\d*)$/.test(k))) throw Error(t('지도와 행·열 번호는 0부터 시작합니다.'));
  const [i, r, c] = keys.map(Number);
  if (
    !Array.isArray(m.panels) ||
    !m.panels[i] ||
    !(r < Math.min(m.rows, maxGridSide) && c < Math.min(m.columns, maxGridSide))
  )
    throw Error(t('격자에 없는 칸입니다.'));
  if (typeof value !== "string" && typeof value !== "number") throw Error(t('칸에는 숫자 또는 글자만 넣을 수 있습니다.'));
  const fill = tail[2] === "fills";
  if (fill && !gridFills.includes(value as GridFill)) throw Error(t('칸의 음영이나 무늬를 확인하세요.'));
  m.panels = paintCells(m, [{i, r, c}], fill ? {fill: value as GridFill} : {value}).panels;
  return true;
}
