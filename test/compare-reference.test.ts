import assert from "node:assert/strict";
import test from "node:test";
import {PNG} from "pngjs";
import {compareImages} from "../scripts/compare-reference.js";

function dots(width: number, height: number, coords: [number, number][]) {
  const png = new PNG({width, height});
  png.data.fill(255);
  for (const [x, y] of coords) png.data.set([0, 0, 0, 255], 4 * (y * width + x));
  return png;
}

test("native coordinates preserve a one-pixel shift in IoU while tolerant edge metrics accept it", () => {
  const original = dots(4, 3, [[1, 1]]);
  const rendered = dots(4, 3, [[2, 1]]);
  const {metrics, overlay} = compareImages(original, rendered, {onlyOriginal: [0, 0, 2, 3]});
  assert.equal(metrics.global.inkIoU, 0);
  assert.equal(metrics.global.meanAbsoluteGrayError, 510 / 12);
  assert.equal(metrics.global.edge.recallAt1Px, 1);
  assert.equal(metrics.global.ink.precisionAt1Px, 1);
  assert.equal(metrics.regions.onlyOriginal.edge.recallAt1Px, 0);
  assert.equal(metrics.regions.onlyOriginal.edge.precisionAt1Px, null);
  assert.deepEqual([...overlay.data.subarray(20, 28)], [255, 0, 0, 255, 0, 255, 255, 255]);
});

test("transparency composites on paper and empty masks report undefined ratios", () => {
  const transparent = dots(2, 1, [[0, 0]]);
  transparent.data[3] = 0;
  const white = dots(2, 1, []);
  const {metrics} = compareImages(transparent, white);
  assert.equal(metrics.global.meanAbsoluteGrayError, 0);
  assert.equal(metrics.global.inkIoU, null);
  assert.equal(metrics.global.ink.referencePixels, 0);
});

test("dimensions and region bounds are checked before scoring", () => {
  const image = dots(3, 2, [[1, 1]]);
  assert.throws(() => compareImages(image, dots(2, 3, [])), /Native dimensions differ/);
  assert.throws(() => compareImages(image, image, {text: [1, 0, 3, 2]}), /outside/);
  assert.throws(() => compareImages(image, image, {text: [0.5, 0, 1, 1]}), /integer/);
  assert.equal(compareImages(image, image).metrics.global.inkIoU, 1);
});
