import assert from "node:assert/strict";
import test from "node:test";
import {stretchPage, contentBox, fitPage, pageChanges, pageMotion} from "../../src/workspace/artboard.js";
import type {FigureSpec} from "../../src/types.js";

const page = {width: 200, height: 100};
test("paper edges offset the inner origin, preserve aspect and respect fine sizing", () => {
  assert.deepEqual(stretchPage(page, "s", 4, 10.75), {x: 0, y: 0, w: 200, h: 111});
  assert.deepEqual(stretchPage(page, "w", 4.375, 21, false, false, true), {x: 4.375, y: 0, w: 195.625, h: 100});
  assert.deepEqual(stretchPage(page, "n", 4, -10, true), {x: -10, y: -10, w: 220, h: 110});
  assert.deepEqual(stretchPage(page, "sw", -12, 2, true, true), {x: -12, y: -6, w: 224, h: 112});
  assert.deepEqual(stretchPage(page, "ne", -800, 600, true), {x: 0, y: 99, w: 2, h: 1});
  assert.deepEqual(stretchPage(page, "se", -800, -800), {x: 0, y: 0, w: 1, h: 1});
  assert.deepEqual(pageChanges(page, {x: 0, y: 0, w: 200, h: 100}), []);
});
const doc: FigureSpec = {
  figureVersion: 1,
  page,
  marks: [
    {type: "group", marks: []},
    {type: "rule", encode: {update: {x: {value: -1}, x2: {value: 104}, y: {value: 7}, y2: {value: 80}}}},
  ],
};
const bounds = new Map([
  ["0", {x: -10.6, y: 11.234, w: 20, h: 22}],
  ["1", {x: -1, y: 7, w: 105, h: 73}],
  ["0.0", {x: -200, y: -200, w: 500, h: 500}],
]);
test("fit measures only root layers with outward rounding and translates groups and both endpoints", () => {
  assert.deepEqual(contentBox(bounds, 8), {x: -19, y: -1, w: 131, h: 89});
  const fit = fitPage(doc, bounds, 8);
  assert.deepEqual(
    fit.map(([p, v]) => [p.join("."), v]),
    [
      ["marks.0.encode.update.x.value", 19],
      ["marks.0.encode.update.y.value", 1],
      ["marks.1.encode.update.x.value", 18],
      ["marks.1.encode.update.y.value", 8],
      ["marks.1.encode.update.x2.value", 123],
      ["marks.1.encode.update.y2.value", 81],
      ["page.width", 131],
      ["page.height", 89],
    ],
  );
  assert.deepEqual(fitPage(doc, bounds, 8, true).slice(-2), [
    [["page", "width"], 219],
    [["page", "height"], 101],
  ]);
  assert.equal(doc.page?.width, 200);
  assert.equal(contentBox(new Map()), undefined);
});
test("refuse a partial translation of connected or computed coordinates, while preserving bottom and right resize", () => {
  const dependent: FigureSpec = {
    ...doc,
    marks: [...doc.marks!, {type: "symbol", encode: {update: {x: {field: "u"}, y: {value: 22}}}}],
  };
  assert.equal(pageMotion(dependent), undefined);
  assert.throws(() => fitPage(dependent, bounds, 0), /좌표/);
  assert.deepEqual(pageChanges(page, stretchPage(page, "e", 90, 0), pageMotion(dependent)), [[["page", "width"], 290]]);
});
