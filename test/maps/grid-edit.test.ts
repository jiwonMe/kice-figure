import assert from "node:assert/strict";
import test from "node:test";
import {gridLayout} from "../../src/maps/grid/layout.js";
import {makeGridMap} from "../../src/maps/grid/presets.js";
import {
  addPanel,
  panelEdit,
  resizeGrid,
  setRoad,
  gridPart,
  paintCells,
  pasteCells,
  reorderPanel,
  removeGridPart,
  gridHit,
  cellKey,
  gridRange,
  onGrid,
  addGridPoint,
  addGridLine,
} from "../../src/maps/grid/edit.js";

const empty = () => makeGridMap(320, 210, 1, true);
const center = (m: ReturnType<typeof empty>) => m.x + gridLayout(m).width / 2;
test("grids maintain their centre across insert and delete and keep manual scale placement on its panel", () => {
  const initial = panelEdit(empty(), 0, {title: "A", values: [["01"]]});
  initial.scale = {text: "100 m", panel: 0};
  const added = addPanel(initial, 0);
  assert.notEqual(added.panels[0].values, added.panels[1].values);
  assert.equal(center(initial), center(added));
  const moved = reorderPanel(added, 0, 1);
  assert.equal(moved.scale?.panel, 1);
  const removed = reorderPanel(moved, 0);
  assert.equal(removed.scale?.panel, 0);
  assert.equal(center(removed), center(initial));
  assert.deepEqual(removed, initial);
  assert.equal(reorderPanel(initial, 0), initial);
});
test("a fill gesture, typing and clearing a sparse cell keep other maps and unrelated contents untouched", () => {
  const initial = addPanel(empty());
  const a = {i: 1, c: 3, r: 3},
    b = {i: 1, c: 1, r: 1};
  const area = gridRange(a, b);
  assert.equal(area.length, 9);
  const shaded = paintCells(initial, area, {fill: "hatch"});
  const marked = paintCells(shaded, [a], {value: "03"});
  assert.deepEqual(marked.panels[1].values, [[], [], [], ["", "", "", "03"]]);
  assert.equal(marked.panels[0], initial.panels[0]);
  assert.equal(marked.panels[1].fills, shaded.panels[1].fills);
  assert.deepEqual(initial.panels, [{}, {}]);
  const erased = removeGridPart(marked, cellKey(a))!;
  assert.deepEqual(erased.panels[1].values, []);
  assert.deepEqual(erased.panels[1].fills?.[3], ["", "hatch", "hatch"]);
  assert.equal(gridPart(marked, "gCell:1:5:3"), undefined);
  assert.equal(gridPart(marked, "gCell:1:3:5"), undefined);
});
test("spreadsheet paste preserves empty and quoted fields and grows the entire shared grid once", () => {
  const m = addPanel(empty());
  const next = pasteCells(m, {i: 0, r: 4, c: 3}, '01\t\t21\r\n"1,000"\t02\t28\r\n');
  assert.deepEqual([next.rows, next.columns], [6, 6]);
  assert.deepEqual(next.panels[0].values?.[4], ["", "", "", "01", "", "21"]);
  assert.deepEqual(next.panels[0].values?.[5], ["", "", "", "1,000", "02", "28"]);
  assert.throws(() => pasteCells(next, {i: 0, r: 23, c: 1}, "1\n2"), /범위/);
  assert.equal(next.panels[1].values, undefined);
  const a = pasteCells(m, {i: 1, r: 0, c: 0}, '"1,200",35,"해발 고도"');
  assert.deepEqual(a.panels[1].values, [["1,200", "35", "해발 고도"]]);
});
test("shrink crops obsolete observations and roads without mangling contours that extend past a border", () => {
  const m = addGridPoint(setRoad(empty(), "x", 4), 0, {c: 3.6, r: 0.7}, true).next;
  const a = addGridPoint(m, 0, {c: 1.3, r: 1.8}, false).next;
  const line = addGridLine(
    a,
    0,
    [
      {c: 4, r: 4},
      {c: 2, r: 1},
    ],
    "100 m",
  );
  const b = resizeGrid(line.next, 2, 2);
  assert.equal(b.road, undefined);
  assert.deepEqual(b.targets, []);
  assert.deepEqual(b.panels[0].dots, [{c: 1.3, r: 1.8}]);
  assert.equal(gridPart(b, line.key)?.kind, "line");
  assert.equal(b.panels[0].contours?.[0].knots[0].x, 4);
  assert.ok(gridLayout(b).panels[0].field);
});
test("boundary hit tolerance works on either side of a frame at fractional zoom and locked strokes stay in one panel", () => {
  const m = {...addPanel(empty()), gap: 4};
  const g = gridLayout(m);
  assert.equal(gridHit(g, {x: -0.31, y: 1}), undefined);
  assert.equal(gridHit(g, {x: -0.31, y: 1}, undefined, 5)?.location.c, 0);
  const near = gridHit(g, {x: g.X.size + 3.2, y: 9}, undefined, 5)!;
  assert.equal(near.i, 1);
  assert.equal(near.location.c, 0);
  assert.deepEqual(gridHit(g, {x: g.X.size + 20, y: g.height + 3}, 0)?.location, {c: 5, r: 5});
  assert.deepEqual(onGrid(g, {c: 0.4625, r: 3.12}, 4), {c: 0.5, r: 3.12});
});
