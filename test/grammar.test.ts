import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
import {changeset, parse, View} from "vega";
import {sceneRoot, namedItems} from "./scene.js";
import type {TestContext} from "node:test";
import type {SceneRect} from "vega";
import {compileFigure, renderSVG, type FigureSpec, assertFigureSchema} from "../src/index.js";

async function example(name: string) {
  const url = new URL("../examples/" + name + ".figure.json", import.meta.resolve("kice-figure/schema/figure-v1.schema.json"));
  return assertFigureSchema(JSON.parse(await readFile(url, "utf8")));
}

async function openView(t: TestContext, figure: FigureSpec) {
  const view = new View(parse(compileFigure(figure)), {renderer: "none"});
  t.after(() => view.finalize());
  return view.runAsync();
}

function rectangles(view: View, name: string) {
  return namedItems<SceneRect & {datum: Record<string, unknown>; x2: number; y2: number}>(sceneRoot(view).items[0], name);
}

test("nested bands reserve separate positions and stack only the household components", async t => {
  const figure = await example("mixed-farms");
  const view = await openView(t, figure);
  const bars = rectangles(view, "farmBars");
  assert.equal(bars.length, 12);
  const [area, full, part] = bars.filter(bar => bar.datum.year === "2020");
  assert.ok(area.x + area.width < full.x);
  assert.equal(full.x, part.x);
  assert.equal(part.y2, full.y);
  assert.equal(full.y2, area.y2);
  assert.equal(area.y, view.scale("amount")(15));
  assert.equal(part.y, view.scale("amount")(10));

  const edit = changeset().modify((row: {year: string; metric: string}) => row.year === "2020" && row.metric === "경지 면적", "amount", 19);
  await view.change("farmData", edit).runAsync();
  assert.equal(area.y, view.scale("amount")(19));
  assert.equal(full.y, view.scale("amount")(6));
  assert.equal(part.y, view.scale("amount")(10));
});

test("horizontal stacks use the supplied denominator even when only a subset is visible", async t => {
  const view = await openView(t, await example("partial-share"));
  const bars = rectangles(view, "shareBars");
  assert.equal(bars.length, 9);
  const ends = bars.filter(bar => bar.datum.country === "C국");
  const scale = view.scale("percent");
  assert.deepEqual(ends.map(bar => bar.datum.hi), [42, 36, 29]);
  assert.deepEqual(ends.map(bar => bar.x2), [42, 36, 29].map(scale));
  const iron = bars.filter(bar => bar.datum.resource === "철광석");
  assert.equal(iron[0].x, scale(0));
  assert.equal(iron[0].x2, iron[1].x);
  assert.equal(iron[1].x2, iron[2].x);
  assert.equal(iron[0].y, iron[2].y);
});

test("native group marks can use local scales alongside ordinary Vega marks", async () => {
  const {scales, axes, legends, ...original} = await example("partial-share");
  const interval = original.marks?.[0];
  assert.ok(interval?.type === "interval");
  const nativeRule = {type: "rule" as const, encode: {update: {x: {value: 0}, x2: {value: 100}}}};
  const figure: FigureSpec = {...original, marks: [{type: "group", scales, marks: [interval, nativeRule]}]};
  const spec = compileFigure(figure);
  const compiledGroup = spec.marks?.[0];
  assert.ok(compiledGroup?.type === "group" && compiledGroup.marks);
  assert.equal(compiledGroup.marks[0].type, "rect");
  assert.deepEqual(compiledGroup.marks[1], nativeRule);
  assert.equal(interval.type, "interval");
  assert.match(await renderSVG(spec), /mark-rect role-mark shareBars/);
});

test("a fixed zero baseline supports values on either side of the axis", async t => {
  const figure: FigureSpec = {
    figureVersion: 1, width: 100, height: 100,
    data: [{name: "observations", values: [{key: "A", value: -2}, {key: "B", value: 3}]}],
    scales: [
      {name: "keys", type: "band", domain: ["A", "B"], range: "width"},
      {name: "value", type: "linear", domain: [-5, 5], range: "height"}
    ],
    marks: [{
      name: "deviations", type: "interval", orient: "vertical", from: {data: "observations"},
      band: [{scale: "keys", field: "key"}],
      extent: {scale: "value", from: {value: 0}, to: {field: "value"}}
    }]
  };
  const view = await openView(t, figure);
  const [negative, positive] = rectangles(view, "deviations");
  assert.equal(negative.y, view.scale("value")(0));
  assert.equal(negative.y2, view.scale("value")(-2));
  assert.equal(positive.y, view.scale("value")(3));
  assert.equal(positive.y2, negative.y);
});

test("conflicting geometry and unresolved band references identify the mark", async () => {
  const figure = await example("mixed-farms");
  const mark = figure.marks?.[0];
  assert.ok(mark?.type === "interval" && mark.encode?.update);
  // @ts-expect-error Interval width is derived from its band in typed and JSON inputs.
  mark.encode.update.width = {value: 10};
  assert.throws(() => compileFigure(figure), /marks\[0\].encode.update.width/);
  delete mark.encode.update.width;
  mark.band[1].scale = "amount";
  assert.throws(() => compileFigure(figure), /marks\[0\].band\[1\].scale/);
});
