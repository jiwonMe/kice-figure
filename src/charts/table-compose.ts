import { t as tr } from "../i18n/index.js";
import {unformatCardText} from "../diagrams/card-text.js";
import {diagonalText, readDiagonal} from "./table-diagonal.js";
import {arrangePairs} from "./table/pair-edit.js";
import {pairLayout} from "./table/pairs.js";
import {remapTear} from "./table/tear.js";
import {layoutColumns} from "./table.js";
import type {TableMark, TableRow, TableCell, TableStyle} from "./table-types.js";
import {address, clipboardField, parseClipboard} from "../workspace/sheet.js";

export const tableDefaults = {tableRows: 3, tableColumns: 4, tableHeader: false, tableDiagonal: false};
export function draftTable(
  x: number,
  y: number,
  dx: number,
  dy: number,
  style: typeof tableDefaults & {fontSize: number; strokeWidth: number; stroke: string; fill: string},
  square = false,
  center = false,
): TableMark {
  const {tableRows: n, tableColumns: k, fontSize: fs, strokeWidth, stroke, fill} = style;
  const click = Math.hypot(dx, dy) < 3;
  const factor = center && !click ? 2 : 1;
  let w = click ? fs * 4.9 * k : Math.max(Math.abs(dx) * factor, 4 * k),
    h = click ? fs * 1.95 * n : Math.max(Math.abs(dy) * factor, 4 * n);
  if (square) {
    const u = Math.max(w / k, h / n);
    w = u * k;
    h = u * n;
  }
  return {
    type: "table",
    x: x - (click || center ? w / 2 : dx < 0 ? w : 0),
    y: y - (click || center ? h / 2 : dy < 0 ? h : 0),
    width: w,
    rowHeight: h / n,
    fontSize: fs,
    strokeWidth,
    stroke,
    rows: Array.from({length: n}, (_, i) => ({
      ...(!i && style.tableHeader ? {fill} : {}),
      cells: Array.from({length: k}, (_, j) =>
        !i && !j && style.tableDiagonal ? {diagonal: {top: "열", bottom: "행"}} : "",
      ),
    })),
  };
}
export type TableSlot = {row: number; col: number; rowSpan: number; colSpan: number; cell: TableCell; index: number};
export type GridCell = TableSlot & {id: string; x: number; y: number; w: number; h: number; style: TableStyle};
const objectCell = (cell: TableCell) => (typeof cell === "object" ? cell : {text: cell});
export function cellValue(cell: TableCell) {
  const q = objectCell(cell);
  if ("diagonal" in q) return diagonalText(q.diagonal);
  return "text" in q ? String(q.text) : q.fraction.join("/");
}
export function cellGrid(mark: TableMark) {
  if (!mark.rows?.length || mark.from) throw Error(tr('고정된 표에서 셀을 편집할 수 있습니다.'));
  const columns = layoutColumns(mark),
    rows = mark.rows;
  const xs = [0],
    ys = [0],
    step = mark.rowHeight ?? (mark.fontSize ?? 18) * 1.6;
  for (const column of columns) xs.push(xs.at(-1)! + column.width);
  for (const row of rows) ys.push(ys.at(-1)! + (row.height ?? step));
  if (mark.snap && step >= 1 && rows.every((q) => (q.height ?? step) >= 1))
    for (let i = 1; i < ys.length; i++) ys[i] = Math.round(ys[i]);
  const pairs = pairLayout(mark, xs, ys);
  const map = rows.map(() => Array<GridCell>(columns.length));
  const cells: GridCell[] = [];
  const defaults = {
    align: mark.align,
    fontSize: mark.fontSize,
    font: mark.font,
    fill: mark.fill,
    lineHeight: mark.lineHeight ?? (mark.fontSize ?? 18) * 1.15,
    padding: mark.padding,
    dx: mark.dx,
    dy: mark.dy,
    fit: mark.fit,
  };
  for (const [row, {cells: content, ...style}] of rows.entries()) {
    let col = pairs?.offset(row) ?? 0;
    for (const [index, cell] of content.entries()) {
      while (map[row][col]) col++;
      const spec = objectCell(cell),
        rowSpan = spec.rowSpan ?? 1,
        colSpan = spec.colSpan ?? 1;
      const x = xs[col],
        y = ys[row];
      const info: GridCell = {
        id: address(row, col),
        row,
        col,
        index,
        rowSpan,
        colSpan,
        x,
        y,
        w: xs[col + colSpan] - x,
        h: ys[row + rowSpan] - y,
        cell,
        ...pairs?.box(row,col),
        style: {...defaults, ...columns[col], ...style, ...pairs?.fill(row,col), ...spec},
      };
      cells.push(info);
      for (let i = row; i < row + rowSpan; i++) for (let j = col; j < col + colSpan; j++) map[i][j] = info;
      col += colSpan;
    }
  }
  const view = (r: number, c: number) => {
    const row = Math.max(0, Math.min(map.length - 1, r));
    const first = pairs?.offset(row) ?? 0;
    const last = pairs ? first + row : columns.length - 1;
    return map[row][Math.max(first, Math.min(last, c))];
  };
  function range(a: GridCell, b: GridCell) {
    const group = new Set<GridCell>();
    let top = Math.min(a.row, b.row),
      bottom = Math.max(a.row, b.row),
      left = Math.min(a.col, b.col),
      right = Math.max(a.col, b.col);
    if (pairs) return cells.filter((q) => q.row >= top && q.row <= bottom && q.col >= left && q.col <= right);
    do {
      const t = top,
        l = left;
      for (let i = top; i <= bottom; i++)
        for (let j = left; j <= right; j++) {
          const q = map[i][j];
          if (group.has(q)) continue;
          group.add(q);
          top = Math.min(top, q.row);
          left = Math.min(left, q.col);
          bottom = Math.max(bottom, q.row + q.rowSpan - 1);
          right = Math.max(right, q.col + q.colSpan - 1);
        }
      if (
        t === top &&
        l === left &&
        group.size &&
        Array.from(group).reduce((s, p) => s + p.colSpan * p.rowSpan, 0) === (bottom - top + 1) * (right - left + 1)
      )
        break;
    } while (true);
    return cells.filter((c) => group.has(c));
  }
  return {cells, rows, columns, xs, ys, pairs, map, view, range, width: xs.at(-1)!, height: ys.at(-1)!};
}
export type CellGrid = ReturnType<typeof cellGrid>;
export function selectionRect(cells: GridCell[]) {
  const row = Math.min(...cells.map((p) => p.row)),
    col = Math.min(...cells.map((p) => p.col)),
    rowSpan = Math.max(...cells.map((p) => p.row + p.rowSpan)) - row,
    colSpan = Math.max(...cells.map((p) => p.col + p.colSpan)) - col;
  const full = cells.reduce((n, q) => n + q.colSpan * q.rowSpan, 0) === rowSpan * colSpan;
  return {row, col, rowSpan, colSpan, full};
}

function formatCell(cell: TableCell, rowSpan: number, colSpan: number): TableCell {
  const value = {...objectCell(cell)};
  if (rowSpan > 1) value.rowSpan = rowSpan;
  else delete value.rowSpan;
  if (colSpan > 1) value.colSpan = colSpan;
  else delete value.colSpan;
  return Object.keys(value).length === 1 && "text" in value ? value.text : value;
}
export function pack(m: TableMark, rows: TableRow[], slots: TableSlot[]): TableMark {
  const result = rows.map((r) => ({...r, cells: [] as TableCell[]}));
  for (const q of slots.slice().sort((a, b) => a.row - b.row || a.col - b.col))
    result[q.row].cells.push(formatCell(q.cell, q.rowSpan, q.colSpan));
  return {...m, rows: result};
}

export function replaceText(source: TableCell, text: string): TableCell {
  const prev = objectCell(source);
  if ("diagonal" in prev) return {...prev, diagonal: readDiagonal(text, prev.diagonal)};
  if ("fraction" in prev) {
    const items = text.includes("\n") ? [] : text.split("/");
    if (items.length === 2) return {...prev, fraction: [items[0], items[1]]};
    const {fraction, ...style} = prev;
    return {...style, text};
  }
  const value = typeof prev.text === "number" && text.trim() && Number.isFinite(Number(text)) ? Number(text) : text;
  return typeof source === "object" ? {...prev, text: value} : value;
}
export function mergeCells(m: TableMark, cells: GridCell[]) {
  if (m.pairs) throw Error(tr('거리표의 각 칸은 항목 한 쌍을 나타내므로 합칠 수 없습니다.'));
  if (cells.length < 2) return m;
  const {row, col, rowSpan, colSpan, full} = selectionRect(cells);
  if (!full) throw Error(tr('하나의 직사각형 범위를 선택하세요.'));
  const grid = cellGrid(m),
    keys = new Set(cells.map((p) => p.id));
  const slots: TableSlot[] = grid.cells.filter((p) => !keys.has(p.id));
  const top = grid.view(row, col);
  const filled = grid.cells.filter((p) => {
    if (!keys.has(p.id)) return false;
    const value = objectCell(p.cell);
    if ("diagonal" in value) return value.diagonal.top !== "" || value.diagonal.bottom !== "";
    return cellValue(p.cell) !== "";
  });
  let cell = top.cell;
  if (filled.length === 1 && filled[0].id !== top.id) {
    const value = objectCell(filled[0].cell);
    const target = objectCell(top.cell);
    cell =
      "text" in value && "text" in target
        ? {...target, text: value.text, ...(value.blankWidth !== undefined && {blankWidth: value.blankWidth})}
        : value;
  } else if (filled.length > 1) {
    const current = objectCell(top.cell);
    const text = filled.map((q) => cellValue(q.cell)).join("\n");
    if ("diagonal" in current) {
      const {diagonal, ...style} = current;
      cell = {...style, text};
    } else cell = replaceText(top.cell, text);
  }
  slots.push({...top, rowSpan, colSpan, cell});
  return pack(m, grid.rows, slots);
}
export function splitCells(m: TableMark, selected: GridCell[]) {
  const keys = new Set(selected.map((q) => q.id)),
    g = cellGrid(m);
  const slots: TableSlot[] = [];
  for (const q of g.cells) {
    if (!keys.has(q.id) || q.rowSpan * q.colSpan === 1) {
      slots.push(q);
      continue;
    }
    let blank = replaceText(q.cell, "");
    if (typeof blank === "object" && "diagonal" in blank) {
      const {diagonal, ...style} = blank;
      blank = {...style, text: ""};
    }
    for (let r = q.row; r < q.row + q.rowSpan; r++)
      for (let c = q.col; c < q.col + q.colSpan; c++)
        slots.push({
          row: r,
          col: c,
          index: 0,
          rowSpan: 1,
          colSpan: 1,
          cell: r === q.row && c === q.col ? q.cell : blank,
        });
  }
  return pack(m, g.rows, slots);
}
export function editCells(m: TableMark, selected: GridCell[], edit: (cell: TableCell, c: GridCell) => TableCell) {
  const rows = m.rows!.map((r) => ({...r, cells: [...r.cells]}));
  for (const q of selected) rows[q.row].cells[q.index] = edit(q.cell, q);
  return {...m, rows};
}
export function styleCells(m: TableMark, selection: GridCell[], style: TableStyle) {
  return editCells(m, selection, (cell) => ({...objectCell(cell), ...style}));
}
export function clearCells(m: TableMark, selection: GridCell[]) {
  return editCells(m, selection, (cell) => replaceText(cell, ""));
}
/** Preserve text, merged spans and custom styles when changing the divider. */
export function bendDividers(m: TableMark, selection: GridCell[], bend: number | "auto" | undefined) {
  return editCells(m, selection, (cell, c) => {
    if (typeof cell !== "object" || !("diagonal" in cell)) return cell;
    const diagonal = {...cell.diagonal};
    if (bend == null) delete diagonal.bend;
    else
      diagonal.bend = Math.max(
        0,
        Math.min(0.42, bend === "auto" ? Math.min(0.15, Math.round(((c.h * 0.29) / c.w) * 1000) / 1000) : bend),
      );
    return {...cell, diagonal};
  });
}
export function diagonalCells(m: TableMark, selection: GridCell[], direction: "down" | "up" | undefined) {
  return editCells(m, selection, (cell) => {
    const spec = objectCell(cell);
    if ("diagonal" in spec) {
      const {diagonal, ...style} = spec;
      return direction
        ? {...style, diagonal: {...diagonal, direction}}
        : {...style, text: [diagonal.top, diagonal.bottom].filter((v) => v !== "").join("\n")};
    }
    if (!direction) return cell;
    if ("fraction" in spec) {
      const {fraction, ...style} = spec;
      return {...style, diagonal: {top: fraction[0], bottom: fraction[1], direction}};
    }
    const {text, justify, answerLine, blankWidth, ...style} = spec;
    const content = unformatCardText(String(text));
    const defaults = {top: "열", bottom: "행", direction};
    if (!content) return {...style, diagonal: defaults};
    if (content.includes(" \\ ")) return {...style, diagonal: readDiagonal(content, defaults)};
    const index = content.indexOf("\n");
    return {
      ...style,
      diagonal: {
        top: index < 0 ? (typeof text === "number" ? text : content) : content.slice(0, index),
        bottom: index < 0 ? "행" : content.slice(index + 1),
        direction,
      },
    };
  });
}

export function fractionCells(m: TableMark, selection: GridCell[], fraction: boolean) {
  return editCells(m, selection, (cell) => {
    const spec = objectCell(cell);
    if ("diagonal" in spec) {
      const {diagonal, ...style} = spec;
      return fraction ? {...style, fraction: [diagonal.top, diagonal.bottom]} : cell;
    }
    if (fraction && "text" in spec) {
      const {text, justify, answerLine, blankWidth, ...rest} = spec;
      const content = unformatCardText(String(text));
      const slash = content.indexOf("/");
      return {
        ...rest,
        fraction:
          slash < 0
            ? [typeof text === "number" ? text : content || "분자", "분모"]
            : [content.slice(0, slash), content.slice(slash + 1)],
      };
    }
    if (fraction || "text" in spec) return cell;
    const {fraction: values, ...style} = spec;
    return {...style, text: values.join("/")};
  });
}

/** A boundary inside a merged cell grows or shortens the span. Preserve the
 * upper left cell if a row or column containing its anchor is removed. */
export function editTableLine(m: TableMark, axis: "row" | "col", index: number, remove = false) {
  const g = cellGrid(m);
  const row = axis === "row",
    other = row ? "col" : "row",
    span = row ? "rowSpan" : "colSpan",
    cross = row ? "colSpan" : "rowSpan";
  const n = row ? g.rows.length : g.columns.length;
  const delta = remove ? -1 : 1;
  if (index < 0 || index > n || !Number.isInteger(index) || (remove && (n <= 1 || index === n)))
    throw Error(tr('마지막 행이나 열은 삭제할 수 없습니다.'));
  if (m.pairs) {
    const order=Array.from({length:n},(_,i)=>i);
    if(remove) order.splice(index,1);
    else order.splice(index,0,-1);
    return arrangePairs(m,g,axis,order);
  }
  const rows = g.rows.slice(),
    columns = g.columns.slice(),
    lineCount = n + delta;
  if (row) {
    if (remove) rows.splice(index, 1);
    else {
      const height = rows[Math.min(index, n - 1)].height;
      rows.splice(index, 0, height === undefined ? {cells: []} : {height, cells: []});
    }
  } else {
    if (remove) columns.splice(index, 1);
    else columns.splice(index, 0, {width: columns[Math.min(index, n - 1)].width});
  }
  const occupied = new Set<number>(),
    slots: TableSlot[] = [];
  for (const p of g.cells) {
    const q = {...p};
    if (remove) {
      if (q[axis] > index) q[axis]--;
      else if (q[axis] + q[span] > index) q[span]--;
    } else if (q[axis] >= index) q[axis]++;
    else if (q[axis] + q[span] > index) {
      q[span]++;
      for (let i = q[other]; i < q[other] + q[cross]; i++) occupied.add(i);
    }
    if (q[span]) slots.push(q);
  }
  if (!remove)
    for (let j = 0; j < (row ? columns.length : rows.length); j++) {
      if (!occupied.has(j))
        slots.push({row: row ? index : j, col: row ? j : index, cell: "", rowSpan: 1, colSpan: 1, index: 0});
    }
  const fixed = pack(m, rows, slots);
  if (m.tear) {
    fixed.tear = remapTear(m.tear, (p) => {
      const v = p[axis];
      if (v === index && remove && (axis === "col" && m.tear?.side === "left" ? index === 0 : index === n - 1)) return;
      return {
        ...p,
        [axis]:
          v > index || (!remove && v === index)
            ? v + delta
            : remove && v === index && axis === "col" && m.tear?.side === "left"
              ? v - 1
              : v,
      };
    });
    if (!fixed.tear) delete fixed.tear;
  }
  if (!row) {
    if (m.width !== undefined) fixed.width = columns.reduce((n, c) => n + c.width, 0);
    if (m.columns?.length || m.width === undefined) fixed.columns = columns;
  }
  const rules: NonNullable<TableMark["doubleRules"]> = [];
  const seen = new Set<string>();
  for (const rule of m.doubleRules ?? []) {
    const horizontal = rule.afterRow !== undefined;
    const k = horizontal ? rule.afterRow! : rule.afterColumn!;
    const next = horizontal === row && k > index ? k + delta : k;
    const key = String(horizontal) + next;
    if ((horizontal === row && (next <= 0 || next >= lineCount)) || seen.has(key)) continue;
    seen.add(key);
    rules.push(horizontal ? {afterRow: next, offset: rule.offset} : {afterColumn: next, offset: rule.offset});
  }
  if (rules.length) fixed.doubleRules = rules;
  else delete fixed.doubleRules;
  return fixed;
}

export function copyTableRange(g: CellGrid, selected: GridCell[]) {
  const {row, col, rowSpan, colSpan} = selectionRect(selected);
  const ids = new Set(selected.map((p) => p.id));
  return Array.from({length: rowSpan}, (_, i) =>
    Array.from({length: colSpan}, (_, j) => {
      const p = g.map[row + i][col + j];
      return p && ids.has(p.id) && p.row === row + i && p.col === col + j ? clipboardField(cellValue(p.cell)) : "";
    }).join("\t"),
  ).join("\n");
}
export function pasteTableRange(m: TableMark, start: GridCell, raw: string) {
  return pasteTableValues(m, start, parseClipboard(raw));
}
export function pasteTableValues(m: TableMark, start: Pick<GridCell,"row"|"col">, values: string[][]) {
  const r = start.row + values.length,
    c = start.col + values.reduce((n, q) => Math.max(n, q.length), 0);
  if (r * c > 65536) throw Error(tr('붙여넣을 표 범위가 너무 큽니다.'));
  let next = m;
  let g = cellGrid(next);
  if (c > g.columns.length || r > g.rows.length) {
    if (m.pairs) throw Error(tr('거리표에 항목을 추가한 뒤 붙여넣으세요.'));
    const cols = Math.max(c, g.columns.length),
      rows = Math.max(r, g.rows.length);
    if (cols * rows > 65536) throw Error(tr('붙여넣을 표 범위가 너무 큽니다.'));
    const data = g.rows.map((v) => ({...v, cells: [...v.cells, ...Array(cols - g.columns.length).fill("")]}));
    const height = data.at(-1)?.height;
    while (data.length < rows) data.push({...(height !== undefined && {height}), cells: Array(cols).fill("")});
    const columns = [...g.columns];
    while (columns.length < cols) columns.push({width: columns.at(-1)!.width});
    next = {...m, rows: data};
    if (m.width !== undefined) next.width = columns.reduce((w, q) => w + q.width, 0);
    if (m.columns?.length || m.width === undefined) next.columns = columns;
    g = cellGrid(next);
  }
  const rows = g.rows.map((row) => ({...row, cells: [...row.cells]}));
  for (const [i, line] of values.entries())
    for (const [j, text] of line.entries()) {
      const y = start.row + i,
        x = start.col + j,
        q = g.map[y][x];
      if (!q) {
        if (text) throw Error(tr('{0}는 거리표의 빈 영역입니다. 한쪽 삼각형만 붙여넣으세요.', address(y,x)));
      } else if (q.row !== y || q.col !== x) {
        if (text) throw Error(tr('{0}은 병합된 셀입니다. 병합을 해제한 뒤 다시 붙여넣으세요.', address(y, x)));
      } else rows[y].cells[q.index] = replaceText(q.cell, text);
    }
  return {...next, rows};
}
