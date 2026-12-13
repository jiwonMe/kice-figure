import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure} from "../../src/index.js";
import {
  cellGrid,
  draftTable,
  tableDefaults,
  styleCells,
  mergeCells,
  splitCells,
  fractionCells,
  clearCells,
  editTableLine,
  copyTableRange,
  pasteTableRange,
  selectionRect,
} from "../../src/charts/table-compose.js";
import type {TableMark} from "../../src/charts/table-types.js";

const settings = {...tableDefaults, tableHeader: true, stroke: "black", fill: "#eee", fontSize: 16, strokeWidth: 1};
const make = () => draftTable(40, 50, 340, 96, settings);
function check(table: TableMark) {
  const figure = {figureVersion: 1 as const, marks: [table]};
  assertFigureSchema(figure);
  compileFigure(figure);
  const grid = cellGrid(table);
  assert.equal(
    grid.cells.reduce((n, c) => n + c.colSpan * c.rowSpan, 0),
    grid.rows.length * grid.columns.length,
  );
  return grid;
}
test("draw equal or square cells in any direction from a corner or center", () => {
  const normal = check(make());
  assert.deepEqual(normal.xs, [0, 85, 170, 255, 340]);
  assert.deepEqual(normal.ys, [0, 32, 64, 96]);
  assert.equal(normal.cells[2].style.fill, "#eee");
  assert.equal(normal.cells[5].style.fill, undefined);
  const center = draftTable(200, 110, -100, -72, settings, true, true);
  const square = check(center);
  assert.equal(center.x, 100);
  assert.equal(center.y, 35);
  assert.equal(square.view(1, 2).w, square.view(1, 2).h);
  const snap = check({...make(), width: 343, snap: true, rowHeight: 17.5});
  assert.deepEqual(snap.xs, [0, 86, 172, 257, 343]);
  assert.deepEqual(snap.ys, [0, 18, 35, 53]);
});
test("extend a rectangle across every intersecting span and preserve one numeric or multiple nonempty values", () => {
  const m: TableMark = {
    ...make(),
    rows: [{cells: ["", "", 12, ""]}, {cells: ["", "X", "Y", "Z"]}, {cells: ["", "", "", ""]}],
  };
  const a = cellGrid(m);
  assert.throws(() => mergeCells(m, [a.view(0, 0), a.view(1, 1)]), /직사각형/);
  const b = mergeCells(m, a.range(a.view(0, 1), a.view(0, 2)));
  const g = check(b);
  assert.deepEqual(g.view(0, 2).cell, {text: 12, colSpan: 2});
  const c = mergeCells(b, g.range(g.view(1, 2), g.view(2, 3)));
  const q = check(c);
  assert.deepEqual(q.view(2, 3).cell, {text: "Y\nZ", colSpan: 2, rowSpan: 2});
  const group = q.range(q.view(2, 2), q.view(0, 3));
  assert.deepEqual(selectionRect(group), {row: 0, col: 1, rowSpan: 3, colSpan: 3, full: true});
  assert.deepEqual(
    group.map((p) => p.id),
    ["B1", "D1", "B2", "C2", "B3"],
  );
  const merged = mergeCells(c, group);
  const l = check(merged);
  assert.deepEqual(l.view(2, 3).cell, {text: "12\nX\nY\nZ", rowSpan: 3, colSpan: 3});
  assert.deepEqual(check(splitCells(merged, l.cells)).rows[0].cells, ["", "12\nX\nY\nZ", "", ""]);
  assert.deepEqual(m.rows?.[0].cells, ["", "", 12, ""]);
});
test("rows and columns inside merges keep values, widths and paired rules after inserting and removing an anchor", () => {
  const m: TableMark = {
    type: "table",
    x: 0,
    y: 0,
    doubleRules: [{afterRow: 2}, {afterColumn: 2, offset: 3}],
    columns: [{width: 33}, {width: 44, align: "right"}, {width: 57}],
    rows: [{cells: [{text: "A", rowSpan: 2, colSpan: 2}, "B"]}, {cells: ["C"]}, {cells: [1, 2, 3]}],
  };
  const plus = editTableLine(editTableLine(m, "col", 1), "row", 1);
  const a = check(plus);
  assert.equal(a.view(2, 2).id, "A1");
  assert.equal(a.view(0, 0).w, 121);
  assert.equal(a.view(2, 3).cell, "C");
  assert.deepEqual(
    plus.doubleRules?.map((q) => q.afterRow ?? q.afterColumn),
    [3, 3],
  );
  const shrink = editTableLine(editTableLine(plus, "col", 0, true), "row", 0, true);
  const b = check(shrink);
  assert.deepEqual(b.view(0, 0).cell, {text: "A", rowSpan: 2, colSpan: 2});
  assert.equal(b.view(1, 2).cell, "C");
  assert.equal(b.columns[1].align, "right");
  const only = editTableLine(editTableLine(shrink, "col", 2, true), "col", 1, true);
  check(only);
  assert.equal(only.doubleRules?.length, 1);
  assert.throws(() => editTableLine(only, "col", 0, true), /마지막/);
  assert.equal(check(m).view(0, 0).w, 77);
});
test("case-sensitive text, formatted fractions and quoted TSV survive copy, paste and a merged-cell collision", () => {
  const m = make();
  const b = pasteTableRange(m, cellGrid(m).view(1, 2), '"두\n줄"\t2/3\tA\r\nB\tC\tD\r\nE\tF\tG');
  const q = check(b);
  assert.equal(q.width, 425);
  assert.equal(q.height, 128);
  assert.equal(copyTableRange(q, q.range(q.view(1, 2), q.view(2, 3))), '"두\n줄"\t2/3\nB\tC');
  const c = styleCells(b, [q.view(1, 3)], {align: "right", fill: "#ccc"});
  const d = fractionCells(c, [cellGrid(c).view(1, 3)], true);
  const g = check(d);
  assert.deepEqual(g.view(1, 3).cell, {fraction: ["2", "3"], align: "right", fill: "#ccc"});
  assert.deepEqual(check(clearCells(d, [g.view(1, 3)])).view(1, 3).cell, {text: "", align: "right", fill: "#ccc"});
  const e = mergeCells(d, g.range(g.view(1, 3), g.view(2, 3)));
  const k = check(e);
  assert.deepEqual(k.view(2, 3).cell, {text: "2/3\nC", align: "right", fill: "#ccc", rowSpan: 2});
  assert.throws(() => pasteTableRange(e, k.view(1, 2), "foo\tbar\none\ttwo"), /D3/);
  assert.equal(k.view(1, 2).cell, "두\n줄");
  assert.equal(copyTableRange(k, [k.view(1, 2), k.view(2, 4)]), '"두\n줄"\t\t\n\t\tD');
});
test("editing any boundary of an irregular table produces valid rows even if all cells are merged", () => {
  let table = make();
  for (const coords of [
    [0, 0, 2, 0],
    [0, 2, 1, 3],
    [2, 2, 2, 3],
    [0, 0, 2, 3],
  ]) {
    const [r, c, u, v] = coords;
    const g = cellGrid(table);
    table = mergeCells(table, g.range(g.view(r, c), g.view(u, v)));
    const grid = check(table);
    for (const axis of ["row", "col"] as const) {
      const length = axis === "row" ? grid.rows.length : grid.columns.length;
      for (let i = 0; i <= length; i++) {
        const extra = editTableLine(table, axis, i);
        check(extra);
        const smaller = check(editTableLine(extra, axis, i, true));
        assert.deepEqual(smaller.rows, grid.rows);
        if (i !== length) check(editTableLine(table, axis, i, true));
      }
    }
  }
  assert.equal(cellGrid(table).cells.length, 1);
});
