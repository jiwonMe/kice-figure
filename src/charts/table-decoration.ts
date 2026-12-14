import {cardTokens, formatCardText, unformatCardText} from "../diagrams/card-text.js";
import type {TableMark} from "./table-types.js";
import {editCells, type GridCell} from "./table-compose.js";
import {plainTableText} from "./table-inline.js";

export type CellDecoration = "blank" | "underline";

export function hasCellDecoration(c: GridCell, kind: CellDecoration) {
  const text = plainTableText(c.cell);
  if (!text) return false;
  for (const token of cardTokens(text)) if (token[kind]) return true;
  return false;
}

/** Toggle the entire selection in a single edit. Preserve partial formatting
 * in cells that already have it when adding a style to a mixed selection. */
export function decorateCells(m: TableMark, selection: GridCell[], kind: CellDecoration) {
  const eligible = selection.filter((c) => plainTableText(c.cell) !== undefined);
  const remove = eligible.every((c) => hasCellDecoration(c, kind));
  let serial = 0;
  return editCells(m, eligible, (cell, c) => {
    const current = plainTableText(cell)!;
    if (!remove && hasCellDecoration(c, kind)) return cell;
    const text = remove
      ? unformatCardText(current, kind)
      : kind === "blank" && !current.trim()
        ? "[[(" + "가나다라마바사아자차카타파하"[serial++ % 14] + ")]]"
        : formatCardText(current, 0, current.length, kind).text;
    if (typeof cell !== "object" || !("text" in cell)) return text;
    const next = {...cell, text};
    if (remove && kind === "blank") delete next.blankWidth;
    return next;
  });
}

export function sizeCellBlanks(m: TableMark, selection: GridCell[], width?: number) {
  return editCells(m, selection, (cell, c) => {
    if (!hasCellDecoration(c, "blank")) return cell;
    const base = typeof cell === "object" ? cell : {text: cell};
    if (!("text" in base)) return cell;
    const next = {...base};
    if (width === undefined) delete next.blankWidth;
    else next.blankWidth = Math.max(1, Math.min(c.w - 2 * (c.style.padding ?? 4), width));
    return next;
  });
}
