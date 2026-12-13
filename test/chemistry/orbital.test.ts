import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG, type CloudSample, type PointCloudMark} from "../../src/index.js";
import {cloudFrame, cloudSamples} from "../../src/chemistry/cloud-geometry.js";
import {cloudSheet, makeCloud, removeCloudPart} from "../../src/chemistry/cloud-edit.js";
import {makeSpin, transferSpin, flipSpin, spinSheet, removeSpinPart} from "../../src/chemistry/spin-edit.js";
import {spinLayout} from "../../src/chemistry/spin-geometry.js";

test("the orbital diagram preserves deliberately incorrect choices and moves one arrow per drop", () => {
  const m = makeSpin(180, 110);
  const first = m.groups[0];
  assert.equal(flipSpin(m, 0, 0, 0), "↓↓");
  const next = transferSpin(m, 2, 1, 0, {i: 0, j: 0}, 1);
  assert.equal(next.groups[0].boxes[0], "↑↑↓");
  assert.deepEqual(next.groups[2].boxes, ["↑", "", ""]);
  assert.equal(first.boxes[0], "↑↓");
  const layout = spinLayout(next),
    slot = layout.cells[0];
  assert.deepEqual(layout.hit(slot.x, 0), slot);
  assert.equal(layout.hit(slot.x + layout.w * 0.6, 0), undefined);
  assert.equal(slot.spins.length, 3);
  assert.ok(slot.spins[0].x < slot.spins[1].x && slot.spins[1].x < slot.spins[2].x);
  assert.ok(slot.spins[2].b.y > 0);
  assert.deepEqual(removeSpinPart(next, "spin:0:0:1").groups[0], first);
  const sheet = spinSheet(m, []);
  const [[, groups]] = sheet.write({row: 2, col: 1}, [["+-", "↓", "++"]]);
  assert.deepEqual((groups as typeof m.groups)[2].boxes, ["↑↓", "↓", "↑↑"]);
  assert.throws(() => sheet.write({row: 1, col: 1}, [["1"]]), /B2/);
});
test("clouds retain their positions when resized or extended and local coordinates invert the projection", () => {
  const m = makeCloud(200, 180),
    q = {...m.layers[0], count: 30, angle: 37, rx: 45, ry: 84};
  for (const profile of ["normal", "central", "uniform", "ring", "pair"] as const) {
    const sample = cloudSamples({...q, profile});
    assert.deepEqual(cloudSamples({...q, profile, count: 40, rx: 58}).slice(0, 30), sample);
    assert.notDeepEqual(cloudSamples({...q, profile, seed: 3}), sample);
    for (const [x, y] of sample) assert.ok(Math.hypot(x, y) <= 1);
  }
  const g = cloudFrame(q);
  const v = g.at(0.47, -0.22),
    project = g.project(v.x - q.x, v.y - q.y);
  assert.ok(Math.abs(project.x / q.rx - 0.47) < 1e-8);
  assert.ok(Math.abs(project.y / q.ry + 0.22) < 1e-8);
  assert.equal(removeCloudPart(m, "layer:0"), m);
  assert.equal(removeCloudPart(m, "axis:0").axes!.length, 2);
  const grid = cloudSheet(m, [], 0, 250);
  const [[path, values]] = grid.write({row: 1, col: 1}, [[".21", "1.5"]]);
  assert.deepEqual(path, ["layers", 0, "samples"]);
  assert.deepEqual((values as CloudSample[])[251].slice(1), [0.21, 1.5]);
  assert.deepEqual((values as CloudSample[])[0], cloudSamples(m.layers[0])[0]);
  assert.throws(() => grid.write({row: 0, col: 2}, [["0"]]), /C251/);
});
test("a dense cloud has compact vector output and stable geometry", async () => {
  const m: PointCloudMark = makeCloud(180, 160);
  const spec = () => assertFigureSchema({figureVersion: 1, width: 360, height: 320, marks: [m]});
  const svg = await renderSVG(compileFigure(spec()));
  assert.equal(svg, await renderSVG(compileFigure(spec())));
  assert.ok((svg.match(/<path/g) ?? []).length < 30);
  assert.doesNotMatch(svg, /NaN|Infinity|<image/);
  m.layers[0].samples = [
    [1, 0, 0.65],
    [0, -1, 2],
  ];
  assert.doesNotMatch(await renderSVG(compileFigure(spec())), /NaN|Infinity|<image/);
  m.layers[0].samples = [[1, 1, -1]];
  assert.throws(spec);
});
