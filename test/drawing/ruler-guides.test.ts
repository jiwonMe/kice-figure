import test from "node:test";
import assert from "node:assert/strict";
import {editRuler, readRulers, rulerTicks, rulerPosition, closestRuler, type RulerGuide} from "../../src/drawing/ruler-guides.js";
import {snapLayerMotion} from "../../src/workspace/layer-geometry.js";

const page = {x: 0, y: 0, w: 660, h: 353};
const frame = {x: 21, y: 30, w: 40, h: 60};
const boxes = new Map([["0", frame]]);
test("rulers follow the viewport at document coordinates from 5% through 1000%", () => {
  for (const z of [0.05, 0.3, 1, 1.3, 2.5, 10]) {
    const ticks = rulerTicks(248.2, 1080, z);
    const main = ticks.filter((t) => t.major);
    assert(main.length >= 5);
    assert(main.some((t) => t.at === 0 && t.screen === 248.5));
    assert(main[1].screen - main[0].screen > 50);
    assert(ticks[0].at < 0 && ticks.at(-1)!.at > 0);
  }
});
test("guide placement uses object edges and centres, page centre or precise input", () => {
  assert.equal(rulerPosition("x", 328, 1, page, boxes), 330);
  assert.equal(rulerPosition("y", 179, 1, page, boxes), 176.5);
  assert.equal(rulerPosition("x", 42, 1, page, boxes), 41);
  assert.equal(rulerPosition("x", 42, 1, page, boxes, true), 40);
  assert.equal(rulerPosition("x", 42.2351, 1, page, boxes, true, true), 42.235);
  assert.equal(rulerPosition("x", 42, 6, page, boxes), 42);
});
test("guide attraction shares screen-space tolerance, respects axis locks and bypass", () => {
  const rulers: RulerGuide[] = [
    {axis: "x", at: 140},
    {axis: "y", at: 171},
  ];
  assert.equal(closestRuler(rulers, "x", [137], 2), undefined);
  assert.equal(closestRuler(rulers, "x", [137], 0.5)?.delta, 3);
  assert.equal(closestRuler(rulers, "y", [137], 1), undefined);
  const move = (lock = false, free = false) => snapLayerMotion(frame, [], 81, 109, 1, lock, free, rulers);
  assert.equal(move().dx, 79);
  assert.equal(move().dy, 111);
  assert.equal(move().lines.length, 2);
  assert.equal(move(true).dx, 0);
  assert.deepEqual(move(false, true), {dx: 81, dy: 109, lines: []});
});
test("restoring ruler settings discards invalid entries and prevents duplicate coordinates", () => {
  const {lines} = readRulers({
    locked: true,
    visible: true,
    lines: [{axis: "x", at: 15}, {axis: "y", at: 15}, null, {axis: "w", at: 42}, {axis: "x", at: "1"}],
  });
  assert.equal(lines.length, 2);
  assert.deepEqual(editRuler(lines, -1, {axis: "y", at: 15}), lines);
  assert.deepEqual(editRuler(lines, 1, {axis: "x", at: 15}), [lines[0]]);
  assert.deepEqual(editRuler(lines, 0), [lines[1]]);
});
