import assert from "node:assert/strict";
import test from "node:test";
import type {FigureSpec} from "../../src/types.js";
import {apply} from "../../src/workspace/apply.js";
import {node} from "../../src/workspace/figure-path.js";

const figure = (): FigureSpec => ({
  figureVersion: 1,
  page: {width: 600, height: 400},
  marks: [
    {
      type: "group",
      plot: {left: 15, right: 170, top: 20, bottom: 110},
      encode: {update: {width: {value: 200}, height: {value: 120}}},
      marks: [{type: "symbol"}, {type: "text"}],
    },
    {type: "image", encode: {update: {url: {value: "data:image/png;base64,AAAA"}}}},
  ],
});

test("editing a nested mark only copies its ancestors and preserves the rest of the frame", () => {
  const doc = figure();
  const before = structuredClone(doc);
  const next = apply(doc, [
    [["marks", 0, "marks", 0, "encode", "update", "x", "value"], 35],
    [["marks", 0, "marks", 0, "encode", "update", "y", "value"], 80],
  ]);
  assert.deepEqual(doc, before);
  assert.deepEqual(node(next, "0.0").encode.update, {x: {value: 35}, y: {value: 80}});
  assert.notEqual(doc.marks, next.marks);
  assert.notEqual(node(doc, "0").marks, node(next, "0").marks);
  assert.equal(doc.page, next.page);
  assert.equal(node(doc, "0").plot, node(next, "0").plot);
  assert.equal(node(doc, "0.1"), node(next, "0.1"));
  assert.equal(node(doc, "1"), node(next, "1"));
});

test("a later change can edit an inserted value without mutating the caller or an aliased sibling", () => {
  const doc = figure();
  const symbol = Object.freeze({type: "symbol", encode: {update: {x: {value: 70}}}});
  const next = apply(doc, [
    [["marks", 0, "marks"], [symbol, symbol]],
    [["marks", 0, "marks", 0, "encode", "update", "x", "value"], 90],
    [["marks", 0, "marks", 0, "encode", "update", "x", "value"], 100],
  ]);
  assert.equal(node(next, "0.0").encode.update.x.value, 100);
  assert.equal(node(next, "0.1"), symbol);
  assert.equal(symbol.encode.update.x.value, 70);
  assert.equal(node(doc, "0.1").type, "text");
});

test("resizing a group preserves both insets and clamps the plot without changing the undo frame", () => {
  const doc = figure();
  const next = apply(doc, [
    [["marks", 0, "encode", "update", "width", "value"], 247.1254],
    [["marks", 0, "encode", "update", "height", "value"], 5],
  ]);
  assert.deepEqual(node(doc, "0").plot, {left: 15, right: 170, top: 20, bottom: 110});
  assert.deepEqual(node(next, "0").plot, {left: 15, right: 217.125, top: 20, bottom: 21});
  assert.deepEqual(node(next, "0").encode.update, {width: {value: 247.125}, height: {value: 31}});
});

test("field names that shadow object properties remain ordinary own keys", () => {
  const doc = figure();
  const next = apply(doc, [
    [["__proto__", "x"], 42],
    [["marks", 0, "constructor", "__proto__"], 9],
  ]);
  assert.equal(Object.getPrototypeOf(next), Object.prototype);
  assert.equal(Object.hasOwn(next, "__proto__"), true);
  assert.equal(Object.hasOwn(doc, "__proto__"), false);
  assert.equal(Object.hasOwn(Object.prototype, "x"), false);
  assert.equal(Object.hasOwn(node(next, "0").constructor, "__proto__"), true);
});
