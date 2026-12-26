import { t } from "../../i18n/index.js";
import {cellGrid, editCells, type GridCell} from "../table-compose.js";
import type {BorderSide, TableBorder, TableBorders, TableCell, TableMark} from "../table-types.js";

export type BorderTarget = BorderSide | "all" | "outside" | "inside" | "horizontal" | "vertical";
const opposite = {top: "bottom", right: "left", bottom: "top", left: "right"} as const;
const sides = Object.keys(opposite) as BorderSide[];
export function bordersOf(cell: TableCell): TableBorders | undefined {
  return typeof cell === "object" ? cell.borders : undefined;
}

/** A side shared with several shorter sides may have a different line on
 * each subinterval. Assign the shortest owner, keeping changes local. */
export function paintBorders(mark: TableMark, cells: GridCell[], target: BorderTarget, rule: TableBorder | undefined) {
  if (mark.choices || mark.from) throw Error(t('일반 표에서 셀 테두리를 조절할 수 있습니다.'));
  const g = cellGrid(mark);
  const chosen = new Set(cells.map((c) => c.id));
  const updates = new Map<string, TableBorders>();
  function put(c: GridCell, side: BorderSide, ink?: TableBorder) {
    const before = updates.get(c.id) ?? {...bordersOf(c.cell)};
    if (ink) before[side] = ink;
    else delete before[side];
    updates.set(c.id, before);
  }
  for (const c of cells) {
    for (const side of sides) {
      const h = side === "top" || side === "bottom";
      const span = h ? "colSpan" : "rowSpan";
      for (let i = 0; i < c[span]; i++) {
        const row = h ? c.row + (side === "top" ? -1 : c.rowSpan) : c.row + i;
        const col = h ? c.col + i : c.col + (side === "left" ? -1 : c.colSpan);
        const other = g.map[row]?.[col];
        const shared = !!other && chosen.has(other.id);
        const match =
          target === "all" ||
          (shared
            ? target === "inside" || target === (h ? "horizontal" : "vertical")
            : target === "outside" || target === side);
        if (!match) continue;
        // Separated cells have independent edges, even when both are selected.
        if (h ? mark.pairs?.gapY : mark.pairs?.gapX) {
          put(c, side, rule);
          continue;
        }
        if (!other) {
          put(c, side, rule);
          continue;
        }
        if (shared && (side === "top" || side === "left")) continue;
        const peer = opposite[side];
        if (c[span] === other[span]) {
          put(c, side, rule);
          if (bordersOf(other.cell)?.[peer]) put(other, peer);
          continue;
        }
        const [short, edge, long, back] =
          c[span] < other[span] ? ([c, side, other, peer] as const) : ([other, peer, c, side] as const);
        // Returning to the default on a part of a pre-styled merged edge
        // must mask that style, not erase it on the unselected parts.
        put(short, edge, rule ?? (bordersOf(long.cell)?.[back] ? {} : undefined));
      }
    }
  }
  return editCells(
    mark,
    g.cells.filter((c) => updates.has(c.id)),
    (cell, q) => {
      const borders = updates.get(q.id)!;
      const copy = typeof cell === "object" ? {...cell} : {text: cell};
      if (Object.keys(borders).length) return {...copy, borders};
      delete copy.borders;
      return Object.keys(copy).length === 1 && "text" in copy ? copy.text : copy;
    },
  );
}
