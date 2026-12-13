import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {TextSources} from "../../src/print/text-source.js";
import type {TableDiagonal, TableMark} from "../../src/charts/table-types.js";
import {diagonalLayout, diagonalOf, diagonalHalf, diagonalText, readDiagonal} from "../../src/charts/table-diagonal.js";
import {
  cellGrid,
  clearCells,
  copyTableRange,
  diagonalCells,
  editTableLine,
  fractionCells,
  mergeCells,
  pasteTableRange,
  splitCells,
} from "../../src/charts/table-compose.js";
import {tableSheet} from "../../src/workspace/sheet.js";

const diagonal: TableDiagonal = {top: "교육 기관", bottom: "지역"};
const header = (): TableMark => ({
  type: "table",
  x: 8,
  y: 12,
  columns: [{width: 100}, {width: 76}, {width: 90}],
  fontSize: 21,
  rowHeight: 48,
  rows: [{cells: [{colSpan: 2, fill: "#ddd", diagonal}, "A"]}, {cells: [0, 1, 2]}],
});
const doc = (m: TableMark) => ({figureVersion: 1 as const, marks: [m]});
const corner = (m: TableMark) => cellGrid(m).view(0, 0);

test("two independently bound diagonal titles and their shared rule follow merged cell size", async () => {
  const m = header();
  const labels: TextSources = new Map();
  const svg = await renderSVG(compileFigureInput(doc(m), undefined, labels));
  assert.match(svg, /교육 기관/);
  assert.match(svg, /지역/);
  const sources = [...labels.values()].map((path) => path.join("."));
  for (const side of ["top", "bottom"]) assert(sources.includes("marks.0.rows.0.cells.0.diagonal." + side));
  assert.equal(corner(m).w, 176);
  const grown = editTableLine(m, "col", 1);
  assert.ok(corner(grown).w > 176);
  const flipped = diagonalCells(grown, [corner(grown)], "up");
  assert.deepEqual(diagonalOf(corner(flipped).cell), {...diagonal, direction: "up"});
  const json = doc(flipped);
  assertFigureSchema(json);
  compileFigure(json);
  assert.equal(diagonalOf(corner(m).cell)?.direction, undefined);
  assert.equal(diagonalHalf(diagonal, 0.8, 0.6), 0);
  assert.equal(diagonalHalf({...diagonal, direction: "up"}, 0.8, 0.6), 1);
  const a = diagonalLayout({w: 176, h: 48, fontSize: 21}, diagonal);
  const b = diagonalLayout({w: 62, h: 34, fontSize: 21}, {...diagonal, direction: "up"});
  assert.ok(a.size > b.size && b.size > 0);
  assert.deepEqual(
    a.labels.map((l) => l.align),
    ["right", "left"],
  );
  assert.deepEqual(
    b.labels.map((l) => l.align),
    ["left", "right"],
  );
});

test("table and sheet paste retain both triangular cells, merged spans, numbers and fills", () => {
  const m = header(),
    g = cellGrid(m);
  const text = copyTableRange(g, [corner(m)]);
  assert.equal(text, "교육 기관 \\ 지역\t");
  const source = {top: "시·군 \\ 1", bottom: "A\\B"};
  assert.deepEqual(readDiagonal(diagonalText(source), diagonal), source);
  const pasted = pasteTableRange(m, corner(m), "연도 \\ 국가");
  assert.deepEqual(diagonalOf(corner(pasted).cell), {top: "연도", bottom: "국가"});
  const sheet = tableSheet(doc(pasted), ["marks", 0])!;
  assert.equal(sheet.rows[0][0]?.value, "연도 \\ 국가");
  assert.deepEqual(sheet.write({row: 0, col: 0}, [["2025 \\ 조사 지역"]])[0][1], [
    {cells: [{diagonal: {top: "2025", bottom: "조사 지역"}, fill: "#ddd", colSpan: 2}, "A"]},
    {cells: [0, 1, 2]},
  ]);
  const clear = clearCells(m, [corner(m)]);
  assert.deepEqual(diagonalOf(corner(clear).cell), {top: "", bottom: ""});
  const plain = diagonalCells(m, [corner(m)], undefined);
  assert.deepEqual(corner(plain).cell, {text: "교육 기관\n지역", colSpan: 2, fill: "#ddd"});
  const frac = fractionCells(m, [corner(m)], true);
  assert.deepEqual(corner(frac).cell, {fraction: ["교육 기관", "지역"], colSpan: 2, fill: "#ddd"});
  const restored = diagonalCells(frac, [corner(frac)], "down");
  assert.deepEqual(diagonalOf(corner(restored).cell), {...diagonal, direction: "down"});
  const split = splitCells(m, [corner(m)]);
  assert.equal(diagonalOf(cellGrid(split).view(0, 1).cell), undefined);
  const numeric = header();
  numeric.rows![1].cells = ["", 12, ""];
  const merged = mergeCells(
    numeric,
    cellGrid(numeric).cells.filter((q) => q.row === 1),
  );
  assert.deepEqual(cellGrid(merged).view(1, 0).cell, {text: 12, colSpan: 3});
  assertFigureSchema(doc(mergeCells(split, cellGrid(split).cells.slice(0, 3))));
});
