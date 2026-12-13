import assert from "node:assert/strict";
import {test} from "node:test";
import {inkBounds, nearbyInk, prepareInk} from "../../src/illustration/pixels.js";
function paper(w = 7, h = 7) {
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  const set = (x: number, y: number, r: number, g = r, b = r, a = 255) => data.set([r, g, b, a], (y * w + x) * 4);
  const read = (x: number, y: number) => [...data.slice((y * w + x) * 4, (y * w + x + 1) * 4)];
  return {width: w, height: h, data, set, read};
}
test("Exterior white, magenta and alpha meet at the edge while a closed white area stays opaque", () => {
  const p = paper();
  for (let i = 1; i <= 5; i++) {
    p.set(i, 1, 18);
    p.set(i, 5, 18);
    p.set(1, i, 18);
    p.set(5, i, 18);
  }
  p.set(0, 1, 255, 0, 255);
  p.set(0, 2, 0, 0, 0, 0);
  assert.equal(prepareInk(p, "cutout"), 24);
  assert.equal(p.read(0, 1)[3], 0);
  assert.equal(p.read(3, 3)[3], 255);
  assert.deepEqual(inkBounds(p, 0), {x: 1, y: 1, width: 5, height: 5});
  assert.deepEqual(inkBounds(p, 0.15), {x: 0, y: 0, width: 7, height: 7});
});
test("Snap to dark printed pixels within the visible radius, skipping transparent pixels", () => {
  const p = paper();
  assert.equal(inkBounds(p), undefined);
  p.set(2, 1, 0, 0, 0, 0);
  p.set(3, 1, 20);
  assert.deepEqual(nearbyInk(p, 2.5, 1.5, 2, 2), {x: 3.5, y: 1.5});
  assert.equal(nearbyInk(p, 2.5, 1.5, 0.9, 2), undefined);
  assert.equal(nearbyInk(p, -1, 1.5, 10, 10), undefined);
  assert.deepEqual(inkBounds(p, 0), {x: 3, y: 1, width: 1, height: 1});
});
test("Grayscale and contrast preserve opacity; inconsistent image dimensions are rejected", () => {
  const p = paper(2, 1);
  p.set(0, 0, 0, 255, 0, 120);
  p.set(1, 0, 31);
  assert.equal(prepareInk(p, "gray"), 1);
  assert.deepEqual(p.read(0, 0), [182, 182, 182, 120]);
  assert.equal(prepareInk(p, "ink"), 2);
  assert.deepEqual(p.read(1, 0), [0, 0, 0, 255]);
  assert.equal(p.read(0, 0)[3], 120);
  assert.throws(() => prepareInk({...p, width: 100}, "cutout"));
});
