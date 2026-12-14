import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {TextSources} from "../../src/print/text-source.js";
import type {TableMark} from "../../src/charts/table-types.js";
import {tableTextLayout} from "../../src/charts/table-inline.js";
import {decorateCells, hasCellDecoration, sizeCellBlanks} from "../../src/charts/table-decoration.js";
import {
  cellGrid,
  copyTableRange,
  diagonalCells,
  editTableLine,
  fractionCells,
  mergeCells,
  pasteTableRange,
  splitCells,
} from "../../src/charts/table-compose.js";

const raw = "__높은 산__이 있는\n[[(가)]] 지역";
function make(): TableMark {
  return {
    type: "table",
    x: 25,
    y: 6,
    columns: [{width: 210}, {width: 140}],
    rowHeight: 68,
    fontSize: 18,
    rows: [{cells: [{text: raw, align: "left", blankWidth: 64, justify: true}, "[[(나)]] 지역"]}, {cells: ["", ""]}],
  };
}
const doc = (m: TableMark) => ({figureVersion: 1 as const, page: {width: 460, height: 260}, marks: [m]});
test("answer frames and underlined fragments point back to one field for either cell representation", async () => {
  const labels: TextSources = new Map();
  const svg = await renderSVG(compileFigureInput(doc(make()), undefined, labels));
  assert.doesNotMatch(svg, /\[\[|__높은|NaN|Infinity/);
  assert.ok(svg.includes("높은") && svg.includes("산") && svg.includes("(나)"));
  for (const tail of ["0.text", "1"]) {
    const fields = [...labels.values()].filter((p) => p.join(".") === "marks.0.rows.0.cells." + tail);
    assert.ok(fields.length >= 3, tail);
  }
  const plain = tableTextLayout({x: 0, y: 0, w: 100, h: 40}, "정사각형 [ㄱ] 2_3");
  assert.equal(plain, undefined);
});
test("a resized or merged cell keeps answer frames inside its margins and scales long content uniformly", () => {
  const m = make();
  const original = cellGrid(m).cells[0];
  const q = tableTextLayout({...original, ...original.style}, original.cell)!;
  assert.equal(q.blanks.length, 1);
  assert.equal(q.blanks[0].w, 64);
  for (const align of ["center", "right", "left"] as const) {
    for (const w of [26, 72, 138, 260]) {
      const box = {x: 10, y: 20, w, h: 47, padding: 3, align};
      const layout = tableTextLayout(box, "__조사__ 지역\n[[(가)]]와 [[(나)]]")!;
      assert.equal(layout.blanks.length, 2);
      for (const b of layout.blanks) {
        assert.ok(b.x >= 13 - 1e-6 && b.y >= 20 && b.w > 0 && b.h > 0);
        assert.ok(b.x + b.w <= 10 + w - 3 + 1e-6 && b.y + b.h <= 67);
      }
    }
  }
  const grid = cellGrid(m);
  const merged = mergeCells(m, grid.cells.slice(0, 2));
  const wide = editTableLine(merged, "col", 1);
  const a = cellGrid(wide).cells[0];
  assert.equal(tableTextLayout({...a, ...a.style}, a.cell)?.blanks.length, 2);
  assertFigureSchema(doc(splitCells(wide, [a])));
  assert.equal(cellGrid(m).cells[0].w, 210);
});
test("multi-cell formatting, paste, reset and switching to paired cells keep their schemas", () => {
  const m = make();
  const selected = cellGrid(m).cells.slice(2);
  const filled = decorateCells(m, selected, "blank");
  assert.deepEqual(filled.rows![1].cells, ["[[(가)]]", "[[(나)]]"]);
  const sized = sizeCellBlanks(filled, cellGrid(filled).cells.slice(2), 82);
  const g = cellGrid(sized);
  for (const c of g.cells.slice(2)) assert.ok(hasCellDecoration(c, "blank"));
  const copied = copyTableRange(g, g.cells.slice(0, 2));
  const pasted = pasteTableRange(sized, g.cells[2], copied);
  assert.deepEqual(pasted.rows![1].cells[0], {text: raw, blankWidth: 82});
  const undone = decorateCells(pasted, cellGrid(pasted).cells.slice(2), "blank");
  assert.deepEqual(undone.rows![1].cells[0], {text: raw.replace("[[(가)]]", "(가)")});
  assert.deepEqual(m.rows![1].cells, ["", ""]);
  const grid = cellGrid(pasted);
  for (const q of [diagonalCells(pasted, [grid.cells[0]], "up"), fractionCells(pasted, [grid.cells[0]], true)]) {
    assertFigureSchema(doc(q));
    const converted = q.rows![0].cells[0];
    assert.ok(typeof converted === "object" && !("blankWidth" in converted));
    assert.doesNotMatch(JSON.stringify(converted), /\[\[|__높은/);
  }
  const pair = {...m, rows: [{cells: ["", {text: raw, blankWidth: 79}]}]};
  const single = mergeCells(pair, cellGrid(pair).cells);
  assert.deepEqual(single.rows![0].cells[0], {text: raw, blankWidth: 79, colSpan: 2});
  assert.throws(() => assertFigureSchema(doc({...m, rows: [{cells: [{text: raw, blankWidth: 0}, ""]}]})));
});
