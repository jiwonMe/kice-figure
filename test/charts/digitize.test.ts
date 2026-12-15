import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {PNG} from "pngjs";
import {scienceInventory} from "../../scripts/science-references.js";
import {closestInk, findAxes, readInk} from "../../src/charts/digitize/ink.js";
import {followStroke} from "../../src/charts/digitize/stroke.js";
import {fitStroke, joinKnots} from "../../src/charts/digitize/fit.js";
import {calibrated, changeBox, tracedPlot} from "../../src/charts/digitize/chart.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {signalLayout} from "../../src/charts/signal-geometry.js";
import {cubicSegment} from "../../src/graphics/cubic.js";

const root = fileURLToPath(new URL("../", import.meta.resolve("kice-figure/schema/figure-v1.schema.json")));
const near = (n: number, m: number, e = 1e-4) => assert(Math.abs(n - m) < e, n + " != " + m);
const chart = {left: 10, right: 110, top: 20, bottom: 70};
test("real image clicks recover native energy and phase curves with few anchors, preserving steep segments", async () => {
  const entries = scienceInventory(root);
  for (const [id, l, b, from, to] of [
    ["2023-CSAT-chem2-Q03-F01", 42, 172, [48, 146], [236, 106]],
    ["2027-CSAT-chem2-Q04-F01", 121, 250, [124, 219], [397, 173]],
    ["2025-SEP-chem2-Q13-F02", 109, 195, [110, 194], [296, 24]],
    ["2023-CSAT-chem2-Q09-F01", 84, 234, [85, 233], [294, 19]],
  ] as const) {
    const file = entries.find((e) => e.id === id)!.reference;
    const ink = readInk(PNG.sync.read(readFileSync(file)));
    const {box, frame} = findAxes(ink)!;
    assert(!frame);
    near(box.left, l, 1);
    near(box.bottom, b, 1);
    const head = closestInk(ink, {x: from[0], y: from[1]}, 5, box)!,
      tail = closestInk(ink, {x: to[0], y: to[1]}, 5, box)!;
    const points = followStroke(ink, head, tail, box)!;
    assert(points.length > 120);
    const knots = fitStroke(points);
    assert(knots.length >= 2 && knots.length <= 12, id + " " + knots.length);
    const samples = knots.slice(1).flatMap((q, i) => {
      const segment = cubicSegment(knots[i], q);
      return Array.from({length: 150}, (_, j) => segment.at(j / 149));
    });
    for (const {x, y} of points)
      assert(
        samples.some((p) => Math.hypot(p.x - x, p.y - y) < 2.3),
        id + " " + x + " " + y,
      );
    const m = tracedPlot(ink, ink, box, [{id: "A", knots, method: "curve"}], "arrows");
    const t = signalLayout(m).traces[0].knots;
    for (const [i, p] of knots.entries()) {
      near(t[i].x + m.x, p.x);
      near(t[i].y + m.y, p.y);
      if (p.in) {
        near(t[i].in!.x, p.in.x);
        near(t[i].in!.y, p.in.y);
      }
    }
    const {width, height} = ink;
    const svg = await renderSVG(
      compileFigure(assertFigureSchema({figureVersion: 1, page: {width, height}, marks: [m]})),
    );
    assert(!/NaN|Infinity|<image/.test(svg));
  }
});
test("range calibration, fitting a reference into a different page and manual corner correction share one transform", () => {
  const source = {width: 120, height: 80},
    page = {width: 360, height: 200};
  const scale = {x: {min: -20, max: 20}, y: {min: 1, max: 2}};
  assert.deepEqual(calibrated({x: 60, y: 45}, chart, scale), {x: 0, y: 1.5});
  assert.deepEqual(changeBox(chart, "bl", {x: 119, y: 130}, source), {...chart, left: 105, bottom: 80});
  const mark = tracedPlot(source, page, chart, [{id: "P", method: "points", knots: [{x: 60, y: 45}]}], "frame", scale);
  const a = signalLayout(mark);
  near(a.rect.x + mark.x, 55);
  near(a.rect.y + mark.y, 50);
  near(a.traces[0].knots[0].x + mark.x, 180);
  near(a.traces[0].knots[0].y + mark.y, 112.5);
  assert.throws(() => tracedPlot(source, page, chart, [], "hidden", {x: {min: 0, max: 0}, y: scale.y}), /범위/);
});
test("axes in a frame, gaps, occlusion, reversed strokes, blank paper and transparent pixels", () => {
  const width = 120,
    height = 80,
    data = new Uint8ClampedArray(width * height * 4);
  const ink = readInk({width, height, data});
  assert.equal(findAxes(ink), undefined);
  assert.equal(closestInk(ink, {x: 14, y: 22}, 5), undefined);
  const line = (x: number, y: number) => (ink.pixels[y * width + x] = 255);
  for (let x = 10; x <= 110; x++) {
    line(x, 20);
    line(x, 70);
  }
  for (let y = 20; y <= 70; y++) {
    line(10, y);
    line(110, y);
  }
  assert.equal(findAxes(ink)?.frame, true);
  ink.pixels.fill(0);
  const a = {x: 100.5, y: 40.5},
    b = {x: 20.5, y: 40.5};
  for (let x = 20; x <= 100; x++) if (x !== 48) line(x, 40);
  const points = followStroke(ink, a, b, chart)!;
  assert.deepEqual(fitStroke(points), [a, b]);
  for (let x = 42; x < 72; x++) ink.pixels[40 * width + x] = 0;
  assert.equal(followStroke(ink, a, b, chart), undefined);
  assert.throws(() => readInk({width, height, data: []}), /크기/);
  assert.deepEqual(joinKnots([a, {...b, in: {x: 2, y: 0}}], [{...b, out: {x: 1, y: 2}}, a]), [
    a,
    {...b, in: {x: 2, y: 0}, out: {x: 1, y: 2}},
    a,
  ]);
});
