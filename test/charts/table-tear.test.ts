import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {cellGrid, editTableLine} from "../../src/charts/table-compose.js";
import {divideCells} from "../../src/charts/table/subdivide.js";
import {duplicateTracks} from "../../src/charts/table/structure.js";
import {tearLayout} from "../../src/charts/table/tear.js";
import type {TableMark, TableTear} from "../../src/charts/table-types.js";

const example = (tear: TableTear): TableMark => ({
  type: "table",
  x: 6,
  y: 48,
  caption: {text: "Visible heading"},
  columns: [80, 100, 90, 100].map((width) => ({width})),
  rowHeight: 48,
  rows: [
    {cells: ["Item", "Before", "After", "Total"]},
    {cells: ["Alpha", "12", "15", "hidden-secret"]},
    {
      cells: [
        "Beta",
        "23",
        {fraction: ["hidden-n", "hidden-d"]},
        {diagonal: {top: "hidden-title", bottom: "hidden-sub"}},
      ],
    },
  ],
  tear,
});

test("A stepped tear preserves visible headings and text but emits no covered glyphs", async () => {
  const m = example({start: "D2", steps: ["C3"], shadow: 2, slope: 0.1});
  const doc = {figureVersion: 1 as const, marks: [m]};
  assertFigureSchema(doc);
  const svg = await renderSVG(compileFigure(doc));
  assert.match(svg, /clipPath/);
  assert.match(svg, /Visible heading/);
  assert.match(svg, /Alpha/);
  assert.doesNotMatch(svg, /hidden-(?:secret|title|sub|n|d)/);
  assert.equal(m.rows![1].cells[3], "hidden-secret");
});
test("A clipped edge is stable, reversible and ignores redundant anchors", () => {
  const m = example({start: "D2", steps: ["C3", "D3"], side: "right"});
  const {xs, ys} = cellGrid(m);
  const outline = tearLayout(m.tear!, xs, ys);
  assert.equal(outline.handles.length, 2);
  assert(outline.covered(1, 3) && outline.covered(2, 2) && !outline.covered(1, 2));
  assert.equal(outline.edge, tearLayout({start: "C3", steps: ["D2"]}, xs, ys).edge);
  assert.notEqual(outline.edge, tearLayout({...m.tear!, seed: 97}, xs, ys).edge);
  const rem = tearLayout({start: "B3", side: "left"}, xs, ys);
  assert(rem.covered(2, 0) && !rem.covered(2, 2) && !rem.covered(2, 1, 2));
  assert.throws(() => tearLayout({start: "Z13"}, xs, ys), /Z13/);
});
test("Inserting, duplicating and splitting before a tear keep its starting cells aligned", () => {
  const m = example({start: "D2", steps: ["C3"]});
  const more = editTableLine(m, "col", 1);
  assert.deepEqual(more.tear, {start: "E2", steps: ["D3"]});
  assert.deepEqual(duplicateTracks(m, "row", [0]).mark.tear, {start: "D3", steps: ["C4"]});
  const split = divideCells(m, [cellGrid(m).view(0, 0)], 2, 2);
  assert.deepEqual(split.mark.tear, {start: "E3", steps: ["D4"]});
  const shrunk = editTableLine(m, "row", 2, true);
  assert.deepEqual(shrunk.tear, {start: "D2"});
  assert.equal(editTableLine(shrunk, "col", 3, true).tear, undefined);
});
test("Dynamic grids and malformed addresses cannot carry a torn mask", () => {
  const m = example({start: "0"});
  const check = (table: unknown) => assertFigureSchema({figureVersion: 1, marks: [table]});
  assert.throws(() => check(m));
  assert.throws(() => check({...example({start: "D2"}), choices: {}}));
  assert.throws(() =>
    check({type: "table", x: 0, y: 0, from: {data: "data"}, columns: [{width: 48, field: "n"}], tear: {start: "A1"}}),
  );
});
