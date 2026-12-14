import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {blockGeometry, foresets, repeatAt, rippleTraces, xy} from "../../src/earth/sediment-block-geometry.js";
import {surfaceCells} from "../../src/graphics/surface-cells.js";
import {crackPattern, gradedClasts} from "../../src/earth/sediment-textures.js";
import {
  makeSedimentBlock,
  insertBed,
  removeSedimentBlockPart,
  formatBeds,
  moveSeams,
  sedimentSheet,
  setProjection,
  shiftProjection,
  swapBed,
} from "../../src/earth/sediment-block-edit.js";
import type {SedimentBlockMark as Block} from "../../src/earth/sediment-block-types.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";
import {layerResize} from "../../src/workspace/layer-resize.js";
const doc = (m: Block) => ({figureVersion: 1, page: {width: 560, height: 340}, marks: [m]});
const example = () => makeSedimentBlock(265, 156);
const render = (m: Block) => renderSVG(compileFigure(assertFigureSchema(doc(m))));
test("Bed seams are shared, a selected interval translates and the outside edge resizes", () => {
  const m = example();
  m.beds.forEach((b) => (b.height = 50));
  const heights = (d: number, ids = [0], alt = false) => moveSeams(m, ids, d, alt).map((b) => b.height);
  assert.deepEqual(heights(8), [58, 42, 50]);
  assert.deepEqual(heights(8, [0, 1]), [58, 50, 42]);
  assert.deepEqual(heights(8, [0, 1], true), [58, 58, 50]);
  assert.deepEqual(heights(-125, [1, 2]), [50, 4, 50]);
  assert.deepEqual(heights(110), [96, 4, 50]);
  const {key, next} = insertBed(m, 1, "split");
  assert.equal(next.beds[2].height, 25);
  assert.equal(next.beds[1].height, 25);
  assert.equal(next.beds[2].kind, "cross");
  assert.equal(new Set(next.beds.map((b) => b.id)).size, 4);
  assert.deepEqual(
    removeSedimentBlockPart(next, "seam:" + next.beds[1].id).beds.map((b) => b.height),
    [50, 50, 50],
  );
  assert.equal(swapBed(next, 2, -1).beds[1].id, key.slice(4));
  assert.deepEqual(
    formatBeds(next, [0, 1], "equal").beds.map((b) => b.height),
    [37.5, 37.5, 25, 50],
  );
  assert.equal(m.beds.length, 3);
});
test("Foresets continue across the cap and the wall; the opposite dip mirrors anchors and limits", () => {
  const m = example();
  Object.assign(m.beds[0], {kind: "cross", run: 50, starts: [12, 100, 200], height: 50, curvature: 0});
  const g = blockGeometry(m);
  const f = foresets(g, g.layers[0]);
  assert.equal(f[2].wall, "M218,18L267,-26");
  assert.equal(f[0].cap, "M12,0L61,-44");
  const n = formatBeds(m, [0], "reverse");
  assert.deepEqual(n.beds[0].starts, [18, 118, 206]);
  assert.equal(n.beds[0].run, -50);
  assert.deepEqual(formatBeds(n, [0], "reverse").beds[0].starts, m.beds[0].starts);
  const pos = shiftProjection(m, 49, -44, true);
  assert.deepEqual(pos, {depth: 98, rise: 88});
  assert.equal(blockGeometry(setProjection(m, false)).span, 0);
  assert.ok(drawingAnchors(m).some((a) => a.key === "cap:right" && a.x === 267 && a.y === -44));
  const plan = layerResize(doc(m), ["0"], new Map([["0", {x: m.x, y: m.y, w: 267, h: 196}]]))!;
  const result = plan.apply({x: 0, y: 0, w: 534, h: 392})[0][1] as Block;
  assert.deepEqual(result.beds[0].starts, [24, 200, 400]);
  assert.equal(result.beds[0].run, 100);
  assert.equal(result.rise, 88);
});
test("Crack mouths match the projected cells; parallel ripples stay continuous on the side wall", () => {
  const m = makeSedimentBlock(270, 160, 1, "cracks");
  const g = blockGeometry(m),
    l = g.layers[0];
  const cracks = crackPattern(g, l);
  assert.ok(cracks.mouths.length > 2 && cracks.sideMouths.length);
  for (const x of cracks.mouths) assert.ok(cracks.cap.includes(xy(g.top(x, 0))));
  for (const v of cracks.sideMouths) assert.ok(cracks.cap.includes(xy(g.top(g.width, v))));
  assert.deepEqual(cracks, crackPattern(g, l));
  const r = example();
  r.beds[0].sideRate = 0;
  const q = blockGeometry(r);
  const lines = rippleTraces(q, q.layers[0]);
  assert.equal(lines.wall.split("M").length - 1, 2);
  assert.ok(!lines.wall.includes("NaN"));
  assert.throws(() => surfaceCells(500, 100, 0.3, 0, 0.5, 1), /간격/);
  assert.throws(() => repeatAt(0, 300, 1e-12, 0), /간격/);
});
test("Pasted bed lists keep existing IDs and labels; invalid names and sizes are atomic", () => {
  const m = example(),
    s = sedimentSheet(m, ["marks", 0]);
  const [[, data]] = s.write({row: 0, col: 0}, [
    ["A", "건열", "60", "27"],
    ["B", "사층리", "85"],
    ["C", "점이층리", "52"],
    ["D", "평행 층리", "22"],
  ]);
  const q = data as Block;
  assert.deepEqual(
    q.beds.map((b) => b.kind),
    ["cracks", "cross", "graded", "lamination"],
  );
  assert.equal(q.beds[0].spacing, 27);
  assert.equal(q.beds[1].id, m.beds[1].id);
  assert.throws(() => s.write({row: 0, col: 0}, [["가", "미상"]]), /B1/);
  assert.throws(() => s.write({row: 0, col: 2}, [["0"]]), /C1/);
  assert.equal(m.beds[0].kind, "ripples");
  assert.equal(m.beds[0].label, undefined);
});
test("Printed sediment uses repeatable vector marks and editable cell labels", async () => {
  const m = example();
  m.beds[0].label = {text: "A"};
  m.caption = {text: "(가)"};
  const g = blockGeometry(m);
  const clasts = (seed: number) => gradedClasts(g.width, g.layers[2], g.front, seed);
  assert.deepEqual(clasts(7), clasts(7));
  assert.notDeepEqual(clasts(7), clasts(9));
  const svg = await render(m);
  assert.match(svg, /\(가\)/);
  assert.doesNotMatch(svg, /NaN|Infinity|<image/);
  assert.match(svg, /clipPath/);
  assert.throws(() => blockGeometry({...m, beds: [m.beds[0], m.beds[0]]}), /겹칩니다/);
});
