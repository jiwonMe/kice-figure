import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {
  cellGrid,
  cellValue,
  draftTable,
  mergeCells,
  tableDefaults,
  copyTableRange,
  styleCells,
} from "../../src/charts/table-compose.js";
import type {TableMark} from "../../src/charts/table-types.js";
import {applyExtension, extendSelection} from "../../src/charts/table/extend.js";
import {autoDirection, fillCells, pasteCells, seriesValue} from "../../src/charts/table/fill.js";
import {sizeTracks, trackIndices, trackSizes} from "../../src/charts/table/sizing.js";
import {divideCells, moveLocalEdge} from "../../src/charts/table/subdivide.js";
import {moveTracks, changeTracks, duplicateTracks} from "../../src/charts/table/structure.js";
import {paintBorders, bordersOf} from "../../src/charts/table/borders.js";

function basic(): TableMark {
  const t = draftTable(9, 8, 320, 96, {...tableDefaults, fill: "white", stroke: "#222", strokeWidth: 1, fontSize: 15});
  t.rows = [{cells: ["1", "2", "3", "4"]}, {cells: ["(가)", "(나)", "", ""]}, {cells: ["A", "B", "C", "D"]}];
  return t;
}
function checked(t: TableMark) {
  const doc = {figureVersion: 1 as const, marks: [t]};
  assertFigureSchema(doc);
  compileFigure(doc);
  const g = cellGrid(t);
  for (const row of g.map) for (const c of row) assert(c && c.w > 0 && c.h > 0);
  assert.equal(
    g.cells.reduce((sum, c) => sum + c.rowSpan * c.colSpan, 0),
    g.columns.length * g.rows.length,
  );
  return g;
}
const content = (m: TableMark) => {
  const g = checked(m);
  return copyTableRange(g, g.cells);
};

test("paste tiles a rectangle, fills disjoint anchors once and keeps neighbours intact", () => {
  const t = basic(),
    g = cellGrid(t);
  const merged = mergeCells(t, g.range(g.view(0, 1), g.view(0, 2)));
  const gm = cellGrid(merged);
  const picked = [gm.view(0, 2), gm.view(2, 0)];
  const p = pasteCells(merged, picked, "0");
  assert.deepEqual(p.ids, ["B1", "A3"]);
  assert.equal(content(p.mark), "1\t0\t\t4\n(가)\t(나)\t\t\n0\tB\tC\tD");
  assert.throws(() => pasteCells(merged, picked, "a\tb"), /연속/);
  const b = pasteCells(t, g.range(g.view(1, 0), g.view(2, 3)), "A\tB\n");
  assert.equal(content(b.mark), "1\t2\t3\t4\nA\tB\tA\tB\nA\tB\tA\tB");
  assert.equal(b.ids.length, 8);
  assert.throws(() => pasteCells(merged, [gm.view(0, 1)], "X\tY"), /병합/);
  const ex = pasteCells(t, [g.view(2, 3)], '가\t"두\n줄"\n다\t라');
  assert.deepEqual(ex.ids, ["D3", "E3", "D4", "E4"]);
  assert.equal(checked(ex.mark).view(2, 4).cell, "두\n줄");
});

test("fill series support exam labels, dates, symbols, units and signed fixed point", () => {
  for (const [a, b, c] of [
    ["(가)", "(나)", "(라)"],
    ["㉠", "㉡", "㉣"],
    ["①", "②", "④"],
    ["갑", "을", "정"],
    ["지역 A", "지역 B", "지역 D"],
    ["제 01회", "제 03회", "제 07회"],
    ["1.00%", "1.20%", "1.60%"],
    ["1,000원", "1,500원", "2,500원"],
    ["−1", "−3", "−7"],
    ["t+1년", "t+2년", "t+4년"],
    ["예", "아니요", "아니요"],
    ["17", "", "17"],
  ])
    assert.equal(seriesValue(a, b, 3), c);
  const t = basic(),
    g = cellGrid(t),
    row = g.map[1];
  assert.equal(autoDirection(row), "right");
  assert.equal(content(fillCells(t, row, "right", true)).split("\n")[1], "(가)\t(나)\t(다)\t(라)");
  assert.equal(content(fillCells(t, g.cells, "down")), "1\t2\t3\t4\n1\t2\t3\t4\n1\t2\t3\t4");
});

test("resize fixed or expanding tracks and distribute the selected space, including flexible columns", () => {
  const t = basic();
  const grow = sizeTracks(t, "col", [1, 3], {by: 10});
  assert.equal(grow.width, 340);
  assert.deepEqual(checked(grow).xs, [0, 80, 170, 250, 340]);
  const fixed = sizeTracks(grow, "col", [0, 1], {by: 5, fixed: true});
  assert.deepEqual(checked(fixed).xs, [0, 85, 180, 250, 340]);
  assert.throws(() => sizeTracks(grow, "col", [3], {by: 5, fixed: true}), /이웃/);
  const even = sizeTracks(fixed, "col", [1, 3], "equal");
  assert.deepEqual(checked(even).xs, [0, 85, 177.5, 247.5, 340]);
  const fit = sizeTracks(t, "row", [0, 2], "fit");
  const sizes = trackSizes(checked(fit), "row");
  assert.equal(sizes[0], sizes[2]);
  assert.equal(sizes[1], 32);
  const labels = basic();
  labels.rows![0].cells[0] = "다섯 지역의 연평균 강수량";
  const wider = sizeTracks(labels, "col", [0], "fit");
  assert(checked(wider).view(0, 0).w > 100);
});

test("divide a cell into a private 2 × 3 grid; surrounding text and the outer bounds do not move", () => {
  const t = basic();
  t.doubleRules = [{afterColumn: 2}, {afterRow: 2}];
  t.rows![1].cells[1] = {diagonal: {top: "시기", bottom: "지역"}, fill: "#eee"};
  const b = cellGrid(t);
  const {mark, ids} = divideCells(t, [b.view(1, 1)], 2, 3);
  const g = checked(mark);
  assert.equal(g.width, b.width);
  assert.equal(g.height, b.height);
  assert.deepEqual(g.view(1, 1).cell, t.rows![1].cells[1]);
  assert.deepEqual(ids, ["B2", "C2", "D2", "B3", "C3", "D3"]);
  assert.equal(g.view(2, 2).style.fill, "#eee");
  assert.equal(g.view(0, 1).colSpan, 3);
  assert.equal(g.view(2, 0).rowSpan, 2);
  assert.equal(g.view(2, 0).h, 32);
  assert.deepEqual(mark.doubleRules, [{afterColumn: 4}, {afterRow: 3}]);
  assert.deepEqual(trackIndices([g.view(0, 1)], "col"), [1, 2, 3]);
  assert.throws(() => divideCells(t, [b.cells[0]], 0, 5), /1~32/);
});

test("local seam movement reuses grid lines and does not accumulate invisible tracks", () => {
  for (const axis of ["row", "col"] as const) {
    let mark = basic();
    const g0 = cellGrid(mark);
    const style = styleCells(mark, [g0.view(0, 0)], {fill: "#eee"});
    mark = style;
    for (const delta of [3, 1, -2, -2]) {
      const g = cellGrid(mark);
      const changed = moveLocalEdge(mark, [g.view(0, 0)], axis, delta);
      assert.deepEqual(changed.ids, ["A1"]);
      mark = changed.mark;
      const after = checked(mark);
      assert.equal(after.width, g0.width);
      assert.equal(after.height, g0.height);
      assert.equal(after.cells.length, g0.cells.length);
      assert(after.columns.length <= 5 && after.rows.length <= 4);
      assert.equal(after.view(0, 0).style.fill, "#eee");
      assert.equal(after.view(0, 0)[axis === "row" ? "h" : "w"], g.view(0, 0)[axis === "row" ? "h" : "w"] + delta);
    }
    assert.deepEqual(cellGrid(mark).xs, g0.xs);
    assert.deepEqual(cellGrid(mark).ys, g0.ys);
    assert.equal(content(mark), content(style));
  }
  const t = basic(),
    g = cellGrid(t);
  const wide = mergeCells(t, g.range(g.view(0, 1), g.view(1, 1)));
  assert.throws(() => moveLocalEdge(wide, [cellGrid(wide).view(0, 0)], "col", 2), /병합/);
});

test("move and duplicate whole tracks, preserve span structure, refuse partial merges", () => {
  const t = basic(),
    g = cellGrid(t);
  const m = mergeCells(t, g.range(g.view(0, 1), g.view(0, 2)));
  assert.throws(() => moveTracks(m, "col", [1], 4), /병합/);
  assert.throws(() => duplicateTracks(m, "col", [2]), /병합/);
  const moved = moveTracks(m, "col", [1, 2], 4);
  assert.deepEqual(moved.indices, [2, 3]);
  assert.equal(checked(moved.mark).view(0, 2).colSpan, 2);
  const clone = duplicateTracks(m, "col", [1, 2]);
  const c = checked(clone.mark);
  assert.equal(c.width, 480);
  assert.equal(cellValue(c.view(0, 3).cell), "2\n3");
  const back = changeTracks(clone.mark, "col", [3, 4], "delete");
  assert.equal(content(back.mark), content(m));
  const extra = changeTracks(t, "row", [0], "after", 2);
  assert.equal(checked(extra.mark).rows.length, 5);
  assert.deepEqual(extra.indices, [1, 2]);
  assert.equal(content(moveTracks(t, "row", [2], 0).mark).split("\n")[0], "A\tB\tC\tD");
});

test("borders collapse at merged T junctions; top, inside, outside and reset are distinct", async () => {
  const t = basic(),
    g = cellGrid(t);
  const m = mergeCells(t, g.range(g.view(0, 0), g.view(0, 1)));
  const top = paintBorders(m, [cellGrid(m).view(0, 0)], "outside", {width: 1.7, color: "#1122aa", style: "dashed"});
  const grid = checked(top);
  assert.equal(bordersOf(grid.view(1, 0).cell)?.top?.style, "dashed");
  const deleted = paintBorders(top, [grid.view(1, 0)], "top", {style: "none"});
  const after = checked(deleted);
  assert.equal(bordersOf(after.view(1, 1).cell)?.top?.style, "dashed");
  assert.equal(bordersOf(after.view(1, 0).cell)?.top?.style, "none");
  const svg = await renderSVG(compileFigure({figureVersion: 1, marks: [deleted]}));
  assert.match(svg, /#1122aa/);
  assert.match(svg, /stroke-dasharray/);
  assert.match(svg, /M80,32H160/);
  assert.doesNotMatch(svg, /M0,32H80/);
  const outer = paintBorders(deleted, after.cells, "all", undefined);
  assert.equal(
    checked(outer).cells.some((c) => bordersOf(c.cell)),
    false,
  );
  const inner = paintBorders(m, cellGrid(m).cells, "inside", {style: "double"});
  assert.equal(bordersOf(checked(inner).view(0, 0).cell)?.top, undefined);
});
test("drag fill previews a rectangle in both directions, keeps formats, and repeats an explicit pattern", () => {
  const t = basic();
  t.rows = [
    {cells: ["2015년", "2020년", {text: "원래 값", fill: "#ddd"}, ""]},
    {cells: ["(가)", "(나)", "", ""]},
    {cells: ["1", "2", "8", ""]},
  ];
  let g = cellGrid(t);
  const group = g.range(g.view(0, 0), g.view(1, 1));
  const preview = extendSelection(g, group, "col", 3)!;
  assert.equal(preview.overwrite, 1);
  assert.equal(preview.end.id, "D2");
  assert.equal(preview.series, true);
  assert.equal(cellValue(g.view(0, 2).cell), "원래 값");
  const filled = applyExtension(t, preview);
  checked(filled);
  assert.deepEqual(filled.rows?.[0].cells, ["2015년", "2020년", {text: "2025년", fill: "#ddd"}, "2030년"]);
  assert.deepEqual(filled.rows?.[1].cells, ["(가)", "(나)", "(다)", "(라)"]);
  assert.equal(extendSelection(g, group, "col", 3, true)?.targets.at(-1)?.value, "(나)");
  assert.equal(extendSelection(g, g.map[2].slice(0, 3), "col", 3)?.targets[0].value, "1");
  g = cellGrid(filled);
  assert.equal(extendSelection(g, g.map[1].slice(-2), "col", 0)?.targets.at(-1)?.value, "(가)");
  assert.equal(extendSelection(g, g.map[0], "col", 0), undefined);
  const vert = extendSelection(g, [g.map[0][0]], "row", 2)!;
  assert.equal(vert.targets[1].value, "2015년");
  assert.equal(vert.overwrite, 2);
});
test("drag fill respects merged year groups and refuses to partially write a crossing header", () => {
  const t = basic();
  t.rows = [
    {
      cells: [
        {text: "2025", colSpan: 2},
        {text: "", colSpan: 2},
      ],
    },
    {cells: ["", "", "", ""]},
    {cells: [{text: "제도", colSpan: 4}]},
  ];
  const g = cellGrid(t);
  const copy = extendSelection(g, [g.view(0, 0)], "col", 2)!;
  assert.equal(copy.targets.length, 1);
  assert.deepEqual(applyExtension(t, copy).rows![0].cells[1], {text: "2025", colSpan: 2});
  assert.throws(() => extendSelection(g, [g.view(0, 0)], "row", 1), /병합/);
  assert.throws(() => extendSelection(g, [g.view(1, 0)], "row", 2), /병합/);
  assert.throws(() => extendSelection(g, [g.view(1, 0), g.view(1, 2)], "row", 2), /선택/);
});
