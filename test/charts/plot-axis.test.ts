import assert from "node:assert/strict";
import test from "node:test";
import {parse, View, type SceneGroup, type SceneLine, type SceneItem} from "vega";
import {assertFigureSchema, compileFigure, type FigureSpec} from "../../src/index.js";
import {namedItems, sceneRoot} from "../scene.js";

test("plot axes meet their arrowheads and follow signal-driven panel boundaries", async t => {
  const figure: FigureSpec = {
    figureVersion: 1, width: 100, height: 100,
    signals: [{name: "edge", value: 80}, {name: "ink", value: "purple"}],
    config: {axis: {domainWidth: 0.8, domainColor: "gray"}, axisY: {domainWidth: 1.4}, axisRight: {domainColor: {signal: "ink"}}},
    marks: [{type: "group", name: "panel", plot: {left: 5, right: {signal: "edge"}, top: 10, bottom: 90}, marks: [
      {type: "plotAxis", name: "x", orient: "bottom", extend: {start: 2, end: 12},
        arrow: {name: "xTip", shape: "straight", width: 8, length: 10}, stroke: "navy", strokeWidth: 2},
      {type: "plotAxis", name: "y", orient: "right", offset: 4, extend: {end: 3}, arrow: {name: "yTip"}},
      {type: "plotAxis", name: "left", orient: "left"},
      {type: "plotAxis", name: "top", orient: "top", extend: {end: -5}, arrow: false}
    ]}]
  };
  const view = new View(parse(compileFigure(figure)), {renderer: "none"});
  t.after(() => view.finalize());
  await view.runAsync();
  const [panel] = namedItems<SceneGroup>(sceneRoot(view).items[0], "panel");
  const rule = (name: string) => namedItems<SceneLine>(panel, name)[0];
  const tip = (name: string) => namedItems<SceneItem & {path: string; fill: string}>(panel, name)[0];
  assert.deepEqual([rule("x").x, rule("x").x2, rule("x").y, rule("x").strokeWidth], [3, 86, 90, 2]);
  assert.deepEqual([tip("xTip").x, tip("xTip").y, tip("xTip").fill], [92, 90, "navy"]);
  assert.doesNotMatch(tip("xTip").path, /Q/);
  assert.deepEqual([rule("y").x, rule("y").y, rule("y").y2], [84, 10, 90]);
  assert.deepEqual([tip("yTip").x, tip("yTip").y], [84, 7]);
  assert.deepEqual([rule("y").stroke, tip("yTip").fill, rule("y").strokeWidth], ["purple", "purple", 1.4]);
  assert.match(tip("yTip").path, /Q/);
  assert.deepEqual([rule("left").x, rule("left").y, rule("left").y2], [5, 10, 90]);
  assert.deepEqual([rule("top").x, rule("top").x2, rule("top").y], [5, 75, 10]);
  await view.signal("edge", 65).signal("ink", "teal").runAsync();
  assert.deepEqual([rule("y").stroke, tip("yTip").fill], ["teal", "teal"]);
  assert.deepEqual([rule("x").x2, tip("xTip").x, rule("y").x, tip("yTip").x], [71, 77, 69, 69]);
});

test("axis authoring rejects conflicting coordinates and malformed endpoints inside groups", () => {
  const spec = (options: object) => ({figureVersion: 1, marks: [{type: "group", marks: [
    {type: "plotAxis", orient: "left", ...options}
  ]}]});
  assertFigureSchema(spec({arrow: true}));
  assert.throws(() => assertFigureSchema(spec({x: 20})), /\.x /);
  assert.throws(() => assertFigureSchema(spec({orient: "vertical"})), /\.orient /);
  assert.throws(() => assertFigureSchema(spec({extend: {begin: 1}})), /\.extend\.begin /);
  assert.throws(() => assertFigureSchema(spec({arrow: {length: 0}})), /\.arrow\.length /);
});
