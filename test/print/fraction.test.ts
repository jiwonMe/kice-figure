import assert from "node:assert/strict";
import test from "node:test";
import {changeset, parse, View} from "vega";
import {sceneRoot, sceneItems} from "../scene.js";
import type {SceneText, SceneLine} from "vega";
import {compileFigure, renderSVG, type FigureSpec} from "../../src/index.js";

test("a fraction centers both operands on one rule as the wider operand changes", async t => {
  const source = {figureVersion: 1, page: {width: 350, height: 130},
    data: [{name: "rows", values: [{n: "X", d: "abc", at: 40}, {n: "test", d: "B", at: 90}]}],
    marks: [{type: "fraction", from: {data: "rows"}, x: 20, y: {field: "at"}, fontSize: 16, padding: 2,
      numerator: {field: "n"}, denominator: {field: "d"}}]} satisfies FigureSpec;
  const spec = compileFigure(source);
  const view = new View(parse(spec), {renderer: "none"});
  t.after(() => view.finalize());
  await view.runAsync();
  function readRow(index: number) {
    const row = sceneRoot(view).items[0].items[0].items[index];
    const column = row.items[0].items[0], rule = sceneItems<SceneLine>(row.items[1])[0];
    const cells = column.items.map(mark => mark.items[0]);
    const labels = cells.map(cell => sceneItems<SceneText>(cell.items[0])[0]);
    for (const [i, label] of labels.entries()) {
      assert.ok(Math.abs(column.x + cells[i].x + label.bounds.width() / 2 - rule.x2 / 2) < 1);
      assert.ok(rule.x2 >= label.bounds.width() + 4);
    }
    return {width: rule.x2, text: labels.map(label => label.text)};
  }
  const first = readRow(0), second = readRow(1);
  assert.deepEqual(first.text, ["X", "abc"]);
  const row = view.data("rows")[0];
  await view.change("rows", changeset().modify((item: unknown) => item === row, "n", "changed numerator")).runAsync();
  const changed = readRow(0);
  assert.ok(changed.width > first.width);
  assert.deepEqual(changed.text, ["changed numerator", "abc"]);
  assert.deepEqual(readRow(1), second);
  const svg = await renderSVG(compileFigure({figureVersion: 1, marks: [
    {type: "fraction", x: 0, y: 15, numerator: "A", denominator: "B"}
  ]}));
  assert.equal([...svg.matchAll(/<text\b/gu)].length, 2);
});

test("a centered fraction keeps the bar midpoint at the data anchor when either operand grows", async t => {
  const spec = compileFigure({figureVersion: 1, page: {width: 240, height: 100},
    data: [{name: "rows", values: [{at: 83.5, n: "1", d: "11"}]}],
    marks: [{type: "fraction", align: "center", from: {data: "rows"}, x: {field: "at"}, y: 50,
      numerator: {field: "n"}, denominator: {field: "d"}, denominatorSize: 20, padding: 3.5}]});
  const view = new View(parse(spec), {renderer: "none"});
  t.after(() => view.finalize());
  await view.runAsync();
  function widthAt(x: number) {
    const fraction = sceneRoot(view).items[0].items[0].items[0];
    const column = fraction.items[0].items[0], rule = sceneItems<SceneLine>(fraction.items[1])[0];
    assert.equal(fraction.x + (rule.x + rule.x2) / 2, x);
    const widths = column.items.map(mark => {
      const cell = mark.items[0], label = sceneItems<SceneText>(cell.items[0])[0];
      assert.equal((label.bounds.x1 + label.bounds.x2) / 2, 0);
      return label.bounds.width();
    });
    const width = rule.x2 - rule.x;
    assert.equal(width, Math.max(...widths) + 7);
    return width;
  }
  const first = widthAt(83.5);
  await view.change("rows", changeset().modify(() => true, "n", "width grows")).runAsync();
  const second = widthAt(83.5);
  assert.ok(second > first);
  await view.change("rows", changeset().modify(() => true, "d", "a still wider denominator")
    .modify(() => true, "at", 117.25)).runAsync();
  assert.ok(widthAt(117.25) > second);
});
