import test from "node:test";
import assert from "node:assert/strict";
import {compileFigureInput, type MarkSources} from "../src/compile.js";

test("editor source indices follow one-to-many lowering in each authored scope", () => {
  const source = {
    figureVersion: 1, page: {width: 200, height: 120},
    marks: [
      {type: "group", plot: {left: 20, top: 10, right: 180, bottom: 100}, marks: [
        {type: "plotAxis", orient: "left", arrow: {width: 6, length: 8}},
        {type: "plotFrame"}
      ]},
      {type: "text", encode: {update: {text: {value: "A"}}}}
    ]
  };
  const sources: MarkSources = new Map();
  const spec = compileFigureInput(source, sources);
  assert.deepEqual(spec, compileFigureInput(source));
  assert.deepEqual(sources.get("marks"), [0, 1]);
  const group = spec.marks![0];
  assert.ok(group.type === "group" && group.marks && group.marks.length > 2);
  assert.deepEqual(sources.get("marks[0].marks"), [...Array(group.marks.length - 1).fill(0), 1]);
});
