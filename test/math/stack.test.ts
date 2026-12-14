import assert from "node:assert/strict";
import test from "node:test";
import {cyclePoint, nearestPoint, pointStack} from "../../src/math/motion/stack.js";

test("a close underlying centre wins an overlapping hit area without exposing a hidden point", () => {
  const points = {top: {x: 12, y: 5}, below: {x: 7, y: 5}, guide: {x: 5, y: 5}};
  const p = points.guide;
  assert.equal(
    nearestPoint(points, p, 1, "top", ["top"], (id) => id !== "guide"),
    "below",
  );
  assert.equal(
    nearestPoint(points, p, 1, "top", ["top"], () => true),
    "guide",
  );
  assert.equal(
    nearestPoint(points, p, 1, "top", [], (id) => id === "top"),
    "top",
  );
  const coincident = {...points, below: p};
  assert.equal(
    nearestPoint(coincident, p, 1, "guide", ["below"], () => true),
    "below",
  );
});

test("a stack uses stable construction order, wraps both ways and separates at high zoom", () => {
  const points = {V: {x: 4, y: 3}, H: {x: 4, y: 3}, K: {x: 4, y: 11}};
  const stack = pointStack(points, points.V, 1);
  assert.deepEqual(stack, ["V", "H", "K"]);
  assert.equal(cyclePoint(stack, "V"), "H");
  assert.equal(cyclePoint(stack, "K"), "V");
  assert.equal(cyclePoint(stack, "V", -1), "K");
  assert.deepEqual(pointStack(points, points.V, 2), ["V", "H"]);
  assert.deepEqual(pointStack(points, points.K, 2), ["K"]);
});
