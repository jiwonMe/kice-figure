import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {cellGrid, copyTableRange, mergeCells, editTableLine, styleCells} from "../../src/charts/table-compose.js";
import {pairMatrix, readPairMatrix, applyPairMatrix} from "../../src/charts/table/pair-matrix.js";
import {pairGrid, mirrorPairs} from "../../src/charts/table/pair-edit.js";
import {changeTracks, moveTracks, duplicateTracks} from "../../src/charts/table/structure.js";
import {paintBorders} from "../../src/charts/table/borders.js";
import {extendSelection} from "../../src/charts/table/extend.js";
import {divideCells} from "../../src/charts/table/subdivide.js";
import {pasteCells} from "../../src/charts/table/fill.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {tableSheet} from "../../src/workspace/sheet.js";
import type {TableMark} from "../../src/charts/table-types.js";
const sample = () => pairGrid(200, 100);
const rows = (m: TableMark) => m.rows!.map((q) => q.cells);
const doc = (m: TableMark) => ({figureVersion: 1 as const, marks: [m]});

for (const right of [false, true]) {
  const m = right ? mirrorPairs(sample()) : sample();
  const name = right ? "right" : "left";
  test(name + " staircase retains its natural width, gaps, text, and sparse data slots", async () => {
    const g = cellGrid(m);
    assert.equal(g.columns.length, 4);
    assert.equal(g.cells.length, 10);
    assert.equal(g.cells[0].id, right ? "D1" : "A1");
    assert.equal(g.view(0, 2).id, g.cells[0].id);
    assert.equal(g.view(1, 2).id, right ? "C2" : "B2");
    assert.equal(g.cells.filter((q) => q.style.fill === "#e6e6e6").length, 4);
    assert.equal(g.map[3][0].x, 0);
    assert.equal(g.map[3][3].x + g.map[3][3].w, g.width);
    assert.equal(g.map[3][1].x - g.map[3][0].w, 4);
    assert.equal(g.map[3][1].y - g.map[2][1].y - g.map[2][1].h, 4);
    assert.equal(g.range(g.cells[0], g.map[3][right ? 0 : 3]).length, 10);
    const svg = await renderSVG(compileFigure(assertFigureSchema(doc(m))));
    assert.doesNotMatch(svg, /undefined|NaN|<image/);
    for (const v of rows(m).flat()) assert.equal(svg.split(String(">" + v + "<")).length, 2);
    assert.equal((svg.match(/#e6e6e6/g) ?? []).length, 4);
    const sheet = tableSheet(doc(m), ["marks", 0])!;
    assert.equal(sheet.rows[0][right ? 3 : 0]?.value, "(가)");
    assert.equal(sheet.rows[0][right ? 0 : 3], undefined);
    const changed = sheet.write({row: 2, col: 1}, [["33"]]);
    assert.equal((changed[0][1] as Array<{cells: string[]}>)[2].cells[right ? 0 : 1], "33");
  });
  test(name + " changes both axes together, retaining data by item instead of by position", () => {
    const moved = moveTracks(m, "row", [0], 3).mark;
    const byColumn = moveTracks(m, "col", [right ? 3 : 0], right ? 1 : 3).mark;
    const order = [["(나)"], ["180", "(다)"], ["120", "260", "(가)"], ["240", "110", "350", "(라)"]];
    assert.deepEqual(rows(moved), right ? order.map((r) => r.reverse()) : order);
    assert.deepEqual(rows(moved), rows(byColumn));
    const remove = changeTracks(m, "row", [1], "delete").mark;
    assert.deepEqual(
      rows(remove),
      right ? [["(가)"], ["(다)", "260"], ["(라)", "110", "350"]] : [["(가)"], ["260", "(다)"], ["350", "110", "(라)"]],
    );
    const add = changeTracks(remove, "row", [0], "after").mark;
    assert.equal(cellGrid(add).cells.length, 10);
    assert.deepEqual(rows(add)[1], right ? ["(나)", ""] : ["", "(나)"]);
    assert.deepEqual(rows(editTableLine(add, "col", right ? 2 : 1, true)), rows(remove));
    const dup = duplicateTracks(m, "col", [right ? 3 : 0]).mark;
    assert.equal(cellGrid(dup).cells.length, 15);
    assert.deepEqual(rows(dup)[1], right ? ["(가)", ""] : ["", "(가)"]);
    assert.equal(cellGrid(dup).cells.filter((c) => c.cell === "120").length, 2);
    assert.throws(() => changeTracks(m, "col", [0, 1, 2], "delete"), /2~256/);
  });
  test(name + " sparse blocks survive TSV round trips, empty areas cannot swallow input", () => {
    const g = cellGrid(m);
    const tsv = copyTableRange(g, g.cells);
    const pasted = pasteCells(m, g.cells, tsv.replace("260", "661"));
    assert.equal(pasted.ids.length, 10);
    assert.deepEqual(
      rows(pasted.mark),
      rows(m).map((row) => row.map((c) => (c === "260" ? "661" : c))),
    );
    assert.throws(() => pasteCells(m, g.cells, "1\t2\t3\t4"), /빈 영역/);
    assert.throws(() => pasteCells(m, [g.cells.at(-1)!], "a\tb"), /추가/);
    const last = g.map[3][right ? 0 : 3];
    assert.throws(() => extendSelection(g, [last], "row", 0), /빈 영역/);
    assert.throws(() => mergeCells(m, g.cells.slice(-2)), /합칠/);
    assert.throws(() => divideCells(m, [last], 2, 1), /항목/);
  });
}
test("mirror reverses explicit widths, matched values and label styling twice without mutating the source", async () => {
  const m: TableMark = {...sample(), columns: [{width: 60}, {width: 70}, {width: 80}, {width: 126}]};
  const g = cellGrid(m);
  const styled = styleCells(m, [g.map[2][2]], {fill: "#abcabc"});
  const ink = paintBorders(styled, cellGrid(styled).cells, "all", {style: "dashed", color: "#988877"});
  const mirrored = mirrorPairs(ink);
  assert.deepEqual(mirrorPairs(mirrored), ink);
  assert.deepEqual(
    cellGrid(mirrored).columns.map((q) => q.width),
    [126, 80, 70, 60],
  );
  assert.equal(cellGrid(mirrored).map[2][1].style.fill, "#abcabc");
  assert.deepEqual(rows(m), rows(sample()));
  const svg = await renderSVG(compileFigure(assertFigureSchema(doc(mirrored))));
  assert.match(svg, /#abcabc/);
  assert.match(svg, /#988877/);
});
test("pair layout rejects malformed steps, spans and incompatible treatments", () => {
  const m = sample();
  assert.throws(() => cellGrid({...m, rows: [{cells: ["head", "bad"]}, ...m.rows!.slice(1)]}), /1행/);
  assert.throws(() => cellGrid({...m, rows: [{cells: [{text: "bad", rowSpan: 2}]}, ...m.rows!.slice(1)]}), /합칠/);
  for (const bad of [
    {from: {data: "a"}},
    {tear: {start: "A1"}},
    {choices: {}},
    {pairs: {gapX: -1}},
    {columns: [], rows: [{cells: ["A"]}]},
  ])
    assert.throws(() => assertFigureSchema(doc({...m, ...bad} as TableMark)));
});
test("Korean pair queries prefer the dedicated editable preset", () => {
  for (const text of ["도시 간 최단 거리표", "도시 간 항공 운항 편수 비교", "거리 행렬을 계단식 표로 나타내 줘"])
    assert.ok(relatedPresets(text).includes("pairGrid"));
  assert.ok(!relatedPresets("한국 지도에 세 도시를 표시").includes("pairGrid"));
});
test("Named symmetric matrices round trip across orientations and reordered source rows", () => {
  const m = sample(),
    mirror = mirrorPairs(m);
  const text = pairMatrix(m);
  assert.equal(pairMatrix(mirror), text);
  assert.deepEqual(rows(applyPairMatrix(mirror, readPairMatrix(text))), rows(mirror));
  const example = "\t서울\t부산\t전주\n부산\t440\t0\t250\n전주\t190\t\t—\n서울\t0\t440\t";
  const imported = applyPairMatrix(mirror, readPairMatrix(example));
  assert.deepEqual(rows(imported), [["서울"], ["부산", "440"], ["전주", "250", "190"]]);
  assert.equal(cellGrid(imported).columns.length, 3);
  assert.throws(() => readPairMatrix(example.replace("440\t0", "12\t0")), /서울.*부산.*440.*12/);
  assert.throws(() => readPairMatrix(example.replace("190\t\t—", "190\t\t8")), /전주/);
  assert.throws(() => readPairMatrix(example.replace("서울", "부산")), /다른 항목/);
  assert.throws(() => readPairMatrix(example.replace("서울", "평양")), /첫 열/);
});
