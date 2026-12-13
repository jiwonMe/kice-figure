import test from "node:test";
import assert from "node:assert/strict";
import {shapeDraft, resizeBounds} from "../../src/drawing/shape-transform.js";

test("sides, centred resizing and aspect constraints keep the intended anchor point", () => {
  const b = {x: 30, y: 40, w: 100, h: 60};
  assert.deepEqual(resizeBounds(b, -1, 0, 30, 10), {x: 60, y: 40, w: 70, h: 60});
  assert.deepEqual(resizeBounds(b, 1, 1, 20, 40, false, true), {x: 10, y: 0, w: 140, h: 140});
  assert.deepEqual(resizeBounds(b, -1, 1, -50, 10, true), {x: -20, y: 40, w: 150, h: 90});
  assert.deepEqual(resizeBounds(b, 1, 0, -200, 80), {x: 30, y: 40, w: 1, h: 60});
  assert.deepEqual(resizeBounds(b, 1, 0, 50, 2, true), {x: 30, y: 25, w: 150, h: 90});
});
test("the drawn preview and committed shape share angle, axis and centre constraints", () => {
  assert.deepEqual(shapeDraft("rect", 30, 90, -10, 22, true, true), [52, 68, -44, 44]);
  assert.deepEqual(shapeDraft("rule", 20, 35, 37, 36, true, false), [20, 35, 36.503, 36.503]);
  assert.deepEqual(shapeDraft("circle", 4, 9, 2, 10, true, true), [4, 9, 2, 10]);
});
