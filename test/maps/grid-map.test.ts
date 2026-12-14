import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {makeGridMap} from "../../src/maps/grid/presets.js";
import {gridLayout} from "../../src/maps/grid/layout.js";
import type {GridMapMark as Grid} from "../../src/maps/grid/types.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";
import {layerResize} from "../../src/workspace/layer-resize.js";

const doc = (m: Grid) => ({figureVersion: 1 as const, page: {width: 700, height: 410}, marks: [m]});
const example = (id: string) =>
  JSON.parse(readFileSync("examples/reference/" + id + "-F01.figure.json", "utf8")).marks[0] as Grid;
const first = () => example("2023-JUN-hangukji-Q01");
const second = () => example("2027-SEP-hangukji-Q04");
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, a + " ≠ " + b);
test("GIS layouts reserve a road between cells without adding to the data grid", () => {
  for (const axis of ["x", "y"] as const) {
    const m = makeGridMap(350, 205);
    m.cellHeight = 42;
    m.road = {axis, at: 2, width: 8};
    m.panels[1].gap = 7;
    const g = gridLayout(m);
    near(g.panels[1].x, g.X.size + 7);
    near(g.width, g.panels[2].x + g.X.size);
    near(g.at({c: 2, r: 2})[axis], (axis === "x" ? 36 : 42) * 2 + 4);
    near(g.cell(2, 2)[axis], (axis === "x" ? 36 : 42) * 2.5 + 8);
    for (const p of [
      {c: 0, r: 0},
      {c: 1.5, r: 2},
      {c: 2, r: 2.5},
      {c: 4, r: 4},
    ]) {
      const q = g.read(g.at(p));
      near(q.c, p.c);
      near(q.r, p.r);
    }
    const at = g.at({c: 2, r: 2});
    at[axis] += 3.7;
    assert.deepEqual(g.read(at), {c: 2, r: 2});
  }
});
test("bad matrices, roads and out-of-sheet positions fail before emitting a clipped plate", () => {
  const m = first();
  assert.throws(() => gridLayout({...m, columns: 4}), /도로/);
  assert.throws(() => gridLayout({...m, rows: 2}), /자료/);
  assert.throws(() => gridLayout({...m, targets: [{c: 6, r: 1}]}), /공통 기준점/);
  assert.throws(() => gridLayout({...m, scale: {text: "1 km", panel: 4}}), /축척/);
  assert.throws(() => assertFigureSchema(doc({...m, panels: [{fills: [["red" as "gray"]]}]})));
  assert.throws(() => assertFigureSchema(doc({...m, columns: 25})));
});
test("the two Korean geography originals remain editable down to the source values and elevation curves", async () => {
  const a = first(),
    m = second();
  assert.deepEqual(a.panels[0].values?.[2], [37, 43, 45, 43, 40]);
  assert.equal(a.panels[3].values?.[4][1], "E");
  assert.equal(m.panels[0].dots?.length, 16);
  assert.equal(m.panels[2].contours?.length, 5);
  assert.equal(drawingAnchors(m).filter((p) => p.name === "공통 기준점").length, 3);
  for (const plate of [a, m, makeGridMap(350, 205), makeGridMap(350, 205, 1, true)]) {
    const svg = await renderSVG(compileFigure(assertFigureSchema(doc(plate))));
    assert.doesNotMatch(svg, /NaN|Infinity|data-gizmo|<image/);
    if (plate === m) assert.match(svg, /clipPath/);
  }
});
test("uniform resize scales type, legend, and line weights but keeps observation and contour coordinates", () => {
  const m = second(),
    g = gridLayout(m);
  const plan = layerResize(doc(m), ["0"], new Map([["0", {x: m.x, y: m.y, w: g.width, h: g.height}]]))!;
  const next = plan.apply({x: 0, y: 0, w: g.width * 2, h: g.height * 2})[0][1] as Grid;
  const layout = gridLayout(next);
  for (const k of ["width", "height", "fs", "dot", "target", "gap", "spacing"] as const) near(layout[k], g[k] * 2);
  assert.deepEqual(next.targets, m.targets);
  assert.deepEqual(next.panels[0].dots, m.panels[0].dots);
  assert.deepEqual(next.panels[2].contours![0].knots, m.panels[2].contours![0].knots);
  near(layout.panels[2].field!.lines[0].knots[0].y, 2 * g.panels[2].field!.lines[0].knots[0].y);
});
test("the assistant can start an explicitly empty grid without filling it with sample data", () => {
  for (const [task, preset] of [
    ["빈 격자 지도", "emptyGridMap"],
    ["한국지리 입지 후보지를 격자 지도로 비교", "gridMap"],
  ] as const) {
    assert.equal(relatedPresets(task)[0], preset);
    const m = makeGridMap(350, 205, 1, preset === "emptyGridMap");
    const guide = operationGuide({
      doc: {...doc(m), marks: []},
      task,
      presets: [preset],
      scope: {},
      create: (k) => (k === preset ? m : undefined),
    });
    assert.match(guide, /gridMap/);
    assert.match(guide, /targets/);
    if (preset === "emptyGridMap") assert.deepEqual(m.panels, [{}]);
  }
});
