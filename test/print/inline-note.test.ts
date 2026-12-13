import assert from "node:assert/strict";
import test from "node:test";
import {parse, View, type SceneGroup, type SceneText} from "vega";
import {assertFigureSchema, compileFigure, type FootnotesMark} from "../../src/index.js";
import {namedItems, sceneItems, sceneRoot} from "../scene.js";

test("footnote continuations share a marker and signaled words reflow within the current plot", async t => {
  const note: FootnotesMark = {
    type: "footnotes", name: "notes", x: {plot: "right", offset: -5}, y: 25,
    fontSize: 12, lineHeight: 16, marker: {gap: 7, step: 9, dy: 0},
    entries: [["첫 줄", {text: "둘째 줄", indent: 2}], {text: {signal: "phrase"}, wordGap: 4}]
  };
  const view = new View(parse(compileFigure({
    figureVersion: 1, width: 120, height: 80, signals: [{name: "phrase", value: "작은  달"}],
    marks: [{type: "group", name: "panel", plot: {right: {signal: "width-10"}}, marks: [note]}]
  })), {renderer: "none"});
  t.after(() => view.finalize());
  await view.runAsync();
  const panel = namedItems<SceneGroup>(sceneRoot(view).items[0], "panel")[0];
  const block = namedItems<SceneGroup>(panel, "notes")[0];
  assert.deepEqual([block.x, block.y], [105, 25]);
  const [first, second, wordRow, stars] = block.items;
  assert.deepEqual(sceneItems<SceneText>(first).map(i => [i.text, i.x, i.y]), [["첫 줄", 0, 0]]);
  assert.deepEqual(sceneItems<SceneText>(second).map(i => [i.text, i.x, i.y]), [["둘째 줄", 2, 16]]);
  assert.deepEqual(sceneItems<SceneText>(stars).map(i => [i.text, i.x, i.y]),
    [["*", -7, 0], ["*", -7, 32], ["*", -16, 32]]);
  const wordGroups = () => sceneItems<SceneGroup>(sceneItems<SceneGroup>(wordRow)[0].items[0]);
  const words = () => wordGroups().map(group => sceneItems<SceneText>(group.items[0])[0].text);
  assert.deepEqual(words(), ["작은", "달"]);
  const firstWidth = wordGroups()[1].x;
  await view.signal("phrase", "아주아주커다란   보름달 위").width(160).runAsync();
  assert.deepEqual(words(), ["아주아주커다란", "보름달", "위"]);
  assert.ok(wordGroups()[1].x > firstWidth);
  assert.equal(block.x, 145);
});

test("the editor schema rejects malformed footnote entries at both scope levels", () => {
  const note = {type: "footnotes", x: 20, y: 30};
  for (const invalid of [
    {entries: []}, {entries: [[]]}, {entries: [{text: "줄", wordGap: -1}]},
    {entries: [{text: {signal: " "}}]}, {entries: ["문장"], marker: {step: 0}},
    {entries: ["빈\n줄"]}
  ]) {
    for (const marks of [[{...note, ...invalid}], [{type: "group", marks: [{...note, ...invalid}]}]]) {
      assert.throws(() => assertFigureSchema({figureVersion: 1, marks}), /marks\[0\]/);
    }
  }
});
