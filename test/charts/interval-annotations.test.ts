import test from "node:test";
import assert from "node:assert/strict";
import {changeset, parse, View} from "vega";
import type {SceneText, SceneRect, Config} from "vega";
import {sceneRoot, namedItems} from "../scene.js";
import {compileFigure, type FigureMark, type FigureSpec} from "../../src/index.js";

const source = {
  figureVersion: 1, width: 140, height: 100,
  data: [{name: "rows", values: [{key: "A", metric: "p", lo: 1, hi: 5}]}],
  scales: [
    {name: "keys", type: "band", domain: ["A", "B"], range: [0, 100], padding: 0.1},
    {name: "slots", type: "band", domain: ["p", "q"], range: [0, {signal: "bandwidth('keys')"}]},
    {name: "amount", type: "sqrt", domain: [0, 9], range: [90, 0]}
  ],
  marks: [
    {name: "bars", type: "interval", orient: "vertical", from: {data: "rows"},
      band: [{scale: "keys", field: "key"}, {scale: "slots", field: "metric"}],
      extent: {scale: "amount", from: {field: "lo"}, to: {field: "hi"}}},
    {name: "tip", type: "text", anchor: {mark: "bars", at: "end", gap: 3},
      encode: {update: {text: {field: "hi"}}}},
    {name: "mid", type: "text", anchor: {mark: "bars", at: "center"}},
    {name: "category", type: "text", anchor: {mark: "bars", bandLevel: 0},
      encode: {update: {y: {value: 105}}}}
  ]
} satisfies FigureSpec;
const text = (view: View, name: string) => namedItems<SceneText>(sceneRoot(view).items[0], name)[0];
const rect = (view: View, name: string) => namedItems<SceneRect>(sceneRoot(view).items[0], name)[0];
const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} ≠ ${expected}`);

test("anchors track nested band centers and both scaled interval endpoints on data edits", async t => {
  const view = new View(parse(compileFigure(source)), {renderer: "none"});
  t.after(() => view.finalize());
  await view.runAsync();
  const bars = rect(view, "bars"), tip = text(view, "tip"), mid = text(view, "mid"), category = text(view, "category");
  close(tip.x, bars.x + bars.width / 2);
  close(tip.y, view.scale("amount")(5) - 3);
  close(mid.y, (view.scale("amount")(5) + view.scale("amount")(1)) / 2);
  close(category.x, view.scale("keys")("A") + view.scale("keys").bandwidth() / 2);
  assert.equal(category.y, 105);
  // Crossing the initial endpoint reverses the outside gap.
  await view.change("rows", changeset().modify(() => true, "hi", 0)).runAsync();
  close(tip.y, view.scale("amount")(0) + 3);
  close(mid.y, (view.scale("amount")(0) + view.scale("amount")(1)) / 2);
});

test("mixed-font suffix and label paper follow measured glyph bounds as number of digits changes", async t => {
  const bar = source.marks[0];
  assert.ok(bar.type === "interval");
  const figure: FigureSpec = {...source, marks: [
    {...bar, orient: "horizontal"},
    {type: "text", name: "digits", anchor: {mark: "bars", at: "end"},
      encode: {update: {text: {field: "hi"}, dy: {value: 3}, fontSize: {value: 17}}}},
    {type: "rect", name: "paper", anchor: {mark: "digits", at: "bounds", padding: {left: 2, right: 4}}},
    {type: "text", name: "unit", anchor: {mark: "digits", gap: 2}, encode: {update: {text: {value: "%"}}}}
  ]};
  const spec = compileFigure(figure);
  const paperLayer = spec.marks?.[2].zindex, digitsLayer = spec.marks?.[1].zindex;
  assert.ok(paperLayer !== undefined && digitsLayer !== undefined && paperLayer < digitsLayer);
  const view = new View(parse(spec), {renderer: "none"}); t.after(() => view.finalize());
  await view.runAsync();
  const digits = text(view, "digits"), unit = text(view, "unit"), paper = rect(view, "paper");
  const width = digits.bounds.width();
  for (const hi of [5, 100]) {
    await view.change("rows", changeset().modify(() => true, "hi", hi)).runAsync();
    close(unit.x, digits.bounds.x2 + 2);
    close(unit.y, digits.y + digits.dy);
    close(paper.x, digits.bounds.x1 - 2);
    close(paper.width, digits.bounds.width() + 6);
  }
  assert.ok(digits.bounds.width() > width);
});

test("rect centers compose explicit position channels, while invalid anchors identify their mark", async t => {
  const rectangle: FigureMark = {type: "rect", name: "cell", from: {data: "rows"}, encode: {update: {
    x: {signal: "datum.lo + 1"}, x2: {field: "hi"}, y: {value: 2}, y2: {value: 12}
  }}};
  const figure: FigureSpec = {...source, marks: [rectangle, {type: "text", name: "label", anchor: {mark: "cell", at: "center"}}]};
  const view = new View(parse(compileFigure(figure)), {renderer: "none"}); t.after(() => view.finalize());
  await view.runAsync();
  close(text(view, "label").x, 3.5);
  close(text(view, "label").y, 7);
  const noBar = structuredClone(source);
  const label = noBar.marks[1];
  assert.ok(label.type === "text" && label.anchor);
  label.anchor.mark = "missing";
  assert.throws(() => compileFigure(noBar), /marks\[1\].anchor.mark/);
  const outOfRange: FigureSpec = {...noBar, marks: [noBar.marks[0], {...label, anchor: {mark: "bars", bandLevel: 2}}]};
  assert.throws(() => compileFigure(outOfRange), /marks\[1\].anchor.bandLevel/);
});

test("text backgrounds keep the paint order of native guides and inherit the paper color", async t => {
  const label: FigureMark = {type: "text", name: "digits", encode: {update: {text: {value: "12"}}}};
  const paper: FigureMark = {type: "rect", name: "paper", anchor: {mark: "digits", at: "bounds"}};
  const figure: FigureSpec = {
    ...source, background: "#fefeee", title: "Title", marks: [label, paper],
    scales: [...source.scales, {name: "color", type: "ordinal", domain: ["a", "b"], range: ["red", "blue"]}],
    axes: [{scale: "keys", orient: "bottom"}], legends: [{fill: "color"}]
  };
  async function rendered(config: Config, layer: FigureMark = paper) {
    const view = new View(parse(compileFigure({...figure, config, marks: [label, layer]})), {renderer: "none"});
    t.after(() => view.finalize());
    const svg = await view.toSVG();
    const order = [...svg.matchAll(/class="mark-(?:group|rect|text) role-(axis|title|legend|mark)(?: (\w+))?"/g)]
      .map(match => match[2] ?? match[1]);
    return {order, fill: rect(view, "paper").fill};
  }
  assert.deepEqual(await rendered({}), {order: ["axis", "paper", "digits", "legend", "title"], fill: "#fefeee"});
  const config = {axisBand: {zindex: 3}, legend: {zindex: 2}, title: {zindex: 1}, style: {customPaper: {fill: "red"}}};
  assert.deepEqual(await rendered(config, {...paper, style: "customPaper"}), {
    order: ["paper", "digits", "title", "legend", "axis"], fill: "red"
  });
  assert.equal((await rendered({}, {...paper, encode: {enter: {fill: {value: "blue"}}}})).fill, "blue");
});
