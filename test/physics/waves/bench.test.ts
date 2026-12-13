import test from "node:test";
import assert from "node:assert/strict";
import {compileFigure, renderSVG} from "../../../src/index.js";
import type {OpticalBenchMark} from "../../../src/physics/waves/bench-types.js";
import {benchLayout} from "../../../src/physics/waves/bench-geometry.js";
import {addBenchPart, benchSheet, removeBenchPart} from "../../../src/physics/waves/bench-edit.js";

const mark: OpticalBenchMark = {
  type: "opticalBench",
  x: 12,
  y: 128,
  length: 500,
  parts: [
    {id: "O", kind: "object", at: 100, height: 35},
    {id: "L", kind: "lens", at: 260, width: 15, height: 160},
  ],
  guides: [
    {kind: "dimension", from: {part: "O", end: "tip"}, to: {part: "L", end: "top"}, baseline: -100, label: "*a*"},
  ],
  construction: {object: "O", lens: "L", focalLength: 80},
};
const svg = (m: OpticalBenchMark) => renderSVG(compileFigure({figureVersion: 1, marks: [m]}));
test("thin lens construction handles both sides, virtual images, parallel rays and coincident positions", async () => {
  const a = benchLayout(mark).construction!;
  assert.equal(a.status, "real");
  assert.equal(a.magnification, -1);
  assert.equal(a.image!.height, -35);
  assert.equal(a.image!.x, 420);
  const reverse = structuredClone(mark);
  reverse.parts[0].at = 420;
  assert.equal(benchLayout(reverse).construction!.image!.x, 100);
  reverse.parts[0].at = 300;
  const virtual = benchLayout(reverse).construction!;
  assert.equal(virtual.status, "virtual");
  assert.equal(virtual.image!.height, 70);
  assert.equal(virtual.image!.x, 340);
  assert.equal(virtual.lines.filter((l) => l.extension).length, 2);
  reverse.parts[1].profile = "concave";
  const concave = benchLayout(reverse).construction!;
  assert.ok(concave.magnification! > 0 && concave.magnification! < 1);
  assert.equal(concave.status, "virtual");
  delete reverse.parts[1].profile;
  reverse.parts[0].at = 180;
  const parallel = benchLayout(reverse).construction!;
  assert.equal(parallel.status, "infinity");
  assert.equal(parallel.image, undefined);
  assert.doesNotMatch(await svg(reverse), /NaN|Infinity/);
  reverse.parts[0].at = 260;
  assert.equal(benchLayout(reverse).construction!.status, "coincident");
  assert.doesNotMatch(await svg(reverse), /NaN|Infinity/);
});
test("optical bench anchors follow the moving element and freeze on deletion", async () => {
  const s = benchSheet(mark, []);
  const parts = s.write({row: 0, col: 2}, [["123", "-24"]])[0][1] as OpticalBenchMark["parts"];
  const moved = {...mark, parts};
  assert.deepEqual(benchLayout(moved).guides[0].a, {x: 123, y: 24});
  assert.throws(
    () =>
      s.write({row: 0, col: 2}, [
        ["123", "-24"],
        ["250", "-10"],
      ]),
    /높이/,
  );
  assert.equal(mark.parts[0].at, 100);
  const deleted = removeBenchPart(moved, "parts:L");
  assert.equal(deleted.construction, undefined);
  assert.deepEqual(benchLayout(deleted).guides[0].b, {x: 260, y: -80});
  assert.throws(() => benchLayout({...deleted, construction: mark.construction}), /Unknown optical/);
  await svg(deleted);
});
test("rail parts, signed arrows and distances can be added and removed", async () => {
  for (const k of [
    "lamp",
    "lens",
    "target",
    "screen",
    "point",
    "copy",
    "eye",
    "image",
    "magnifier",
    "distance",
    "light",
  ] as const) {
    const {key, next} = addBenchPart(mark, k);
    const print = await svg({...next, rail: {top: 90, depth: 25, skew: -15, thickness: 12}});
    assert.doesNotMatch(print, /NaN|Infinity|<image/);
    assert.deepEqual(removeBenchPart(next, key), mark);
  }
});
