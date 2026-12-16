import assert from "node:assert/strict";
import test from "node:test";
import {changeset, parse, View} from "vega";
import {sceneRoot, namedItems, sceneItems} from "../scene.js";
import type {SceneGroup, SceneRect, SceneText, SceneLine, SceneItem} from "vega";
import type {TestContext} from "node:test";
import {compileFigure, type FigureSpec, type PlotPosition} from "../../src/index.js";

async function open(t: TestContext, figure: FigureSpec) {
  const view = new View(parse(compileFigure(figure)), {renderer: "none"});
  t.after(() => view.finalize());
  return view.runAsync();
}

function items<T extends SceneItem = SceneItem>(view: View, name: string) {
  return namedItems<T>(sceneRoot(view).items[0], name);
}

test("a shared plot drives scales, frame, grids, native coordinates and data-domain changes", async t => {
  const figure: FigureSpec = {
    figureVersion: 1, page: {width: 200, height: 120},
    plot: {left: 15, top: 8, right: {signal: "width-10"}, bottom: 88},
    signals: [{name: "maximum", value: 2}],
    scales: [{name: "amount", type: "linear", domain: [{signal: "maximum"}, -2], range: "plotY", zero: false}],
    config: {style: {"kice:grid": {stroke: "navy"}, border: {stroke: "red"}}},
    marks: [
      {type: "plotGuide", name: "lines", part: "grid", orient: "left", scale: "amount", step: 1, interior: true},
      {type: "plotFrame", name: "edge", style: "border"},
      {type: "text", name: "note", encode: {update: {x: {plot: "right", offset: -2}, text: {value: "끝"}}}}
    ]
  };
  const view = await open(t, figure);
  assert.deepEqual(items<SceneLine & {datum: {value: number}}>(view, "lines").map(item => item.datum.value), [-1, 0, 1]);
  assert.deepEqual(view.scale("amount").range(), [88, 8]);
  assert.equal(items<SceneLine & {datum: {value: number}}>(view, "lines")[0].stroke, "navy");
  assert.equal(items<SceneRect & {x2: number}>(view, "edge")[0].stroke, "red");
  await view.width(250).signal("maximum", 4).runAsync();
  assert.deepEqual(items<SceneLine & {datum: {value: number}}>(view, "lines").map(item => item.datum.value), [-1, 0, 1, 2, 3]);
  assert.equal(items<SceneLine & {datum: {value: number}}>(view, "lines")[0].x2, 240);
  assert.equal(items<SceneRect & {x2: number}>(view, "edge")[0].x2, 240);
  assert.equal(items(view, "note")[0].x, 238);
});

test("stepped guides omit only the selected numeric endpoint on a reversed, changing domain", async t => {
  const guide = {type: "plotGuide", part: "labels", orient: "bottom", scale: "x", step: 0.1} as const;
  const view = await open(t, {
    figureVersion: 1, page: {width: 100, height: 50},
    signals: [{name: "maximum", value: 0.3}],
    scales: [{name: "x", type: "linear", zero: false, domain: [{signal: "maximum"}, 0], range: "plotX"}],
    marks: [
      {...guide, name: "omitMin", excludeEndpoint: "min"},
      {...guide, name: "omitMax", excludeEndpoint: "max"}
    ]
  });
  const labels = (name: string) => items<SceneText>(view, name).map(item => item.text);
  assert.deepEqual(labels("omitMin"), ["0.1", "0.2", "0.3"]);
  assert.deepEqual(labels("omitMax"), ["0", "0.1", "0.2"]);
  await view.signal("maximum", 0.35).runAsync();
  assert.deepEqual(labels("omitMin"), ["0.1", "0.2", "0.3"]);
  assert.deepEqual(labels("omitMax"), ["0", "0.1", "0.2", "0.3"]);
});

test("a legend follows a changing color domain and keeps a single swatch at its origin", async t => {
  const view = await open(t, {
    figureVersion: 1, page: {width: 250, height: 80},
    data: [{name: "obs", values: [{key: "B"}]}, {name: "__kice_entries_0", values: [{value: "untouched"}]}],
    scales: [{name: "ink", type: "ordinal", domain: {data: "obs", field: "key"}, range: ["#fff", "#777"]}],
    config: {style: {"kice:swatch": {strokeWidth: 2}}},
    marks: [{type: "swatchLegend", name: "keys", label: {name: "labels"}, fillScale: "ink",
      direction: "horizontal", x: 7, y: 23, step: 60}]
  });
  assert.equal(items<SceneRect>(view, "keys")[0].x, 7);
  assert.equal(items<SceneRect>(view, "keys")[0].strokeWidth, 2);
  await view.change("obs", changeset().insert({key: "A"})).runAsync();
  assert.deepEqual(items<SceneText>(view, "labels").map(t => t.text), ["B", "A"]);
  assert.deepEqual(items<SceneRect>(view, "keys").map(k => [k.x, k.fill]), [[7, "#fff"], [67, "#777"]]);
  assert.equal(view.data("__kice_entries_0")[0].value, "untouched");
});

test("vertical titles lay out graphemes, word gaps and a single horizontal unit", async t => {
  const view = await open(t, {
    figureVersion: 1, page: {width: 120, height: 150}, marks: [
      {type: "verticalText", name: "title", text: "안개 일수", x: 20, y: 15,
        lineHeight: 18, wordGap: 7, suffix: {text: "(일)", gap: 20}}
    ]
  });
  assert.deepEqual(items<SceneText>(view, "title").map(t => [t.text, t.y]), [
    ["안", 15], ["개", 33], ["일", 58], ["수", 76], ["(일)", 96]
  ]);
});

test("vertical parentheses follow the column position, word spacing and final suffix", async t => {
  const view = await open(t, {
    figureVersion: 1, width: 80, height: 120, signals: [{name: "top", value: 20}],
    marks: [{type: "verticalText", text: "두 값", x: 30, y: {signal: "top"}, fontSize: 16,
      lineHeight: 19, wordGap: 4, suffix: {text: "%", fontSize: 12, gap: 13}, parentheses: true}]
  });
  for (const top of [20, 35]) {
    await view.signal("top", top).runAsync();
    const rows = sceneRoot(view).items[0].items.flatMap(mark => sceneItems<SceneText>(mark));
    assert.deepEqual(rows.map(row => row.text), ["두", "값", "%", "(", ")"]);
    assert.deepEqual(rows.slice(0, 3).map(row => row.y), [top, top + 23, top + 36]);
    // Even after allowing for the rotated glyph's half-width, punctuation
    // must clear the first Hangul row and the last, smaller suffix.
    assert.ok(rows[3].y + 16 / 6 < top - 0.8 * 16);
    assert.ok(rows[4].y - 16 / 6 > top + 36 + 0.2 * 12);
    for (const bracket of rows.slice(-2)) assert.deepEqual([bracket.x, bracket.angle], [30, 90]);
  }
});

test("scale domains supply ordered guide labels and keyed legend entries after edits", async t => {
  const view = await open(t, {
    figureVersion: 1, page: {width: 120, height: 70},
    data: [{name: "obs", values: [{key: "B"}, {key: "A"}, {key: "A"}]}],
    scales: [
      {name: "slot", type: "band", range: "plotX", domain: {data: "obs", field: "key", sort: true}},
      {name: "ink", type: "ordinal", range: ["#ccc", "#444"], domain: {data: "obs", field: "key", sort: true}}
    ],
    marks: [
      {type: "plotGuide", name: "labels", part: "labels", scale: "slot", values: "domain", orient: "bottom"},
      {type: "swatchLegend", name: "keys", x: 0, y: 0, fillScale: "ink", field: "category"}
    ]
  });
  function verify(domain: string[]) {
    const labels = items<SceneText>(view, "labels");
    assert.deepEqual(labels.map(label => label.text), domain);
    assert.deepEqual(labels.map(label => label.x), domain.map(k => view.scale("slot")(k) + view.scale("slot").bandwidth() / 2));
    assert.deepEqual(items<SceneRect & {datum: {category: string}}>(view, "keys").map(item => item.datum.category), domain);
  }
  verify(["A", "B"]);
  await view.change("obs", changeset().remove((d: {key: string}) => d.key === "A").insert({key: "C"})).runAsync();
  verify(["B", "C"]);
});

test("a guide's generated domain table preserves the enclosing facet name", async t => {
  const view = await open(t, {
    figureVersion: 1, width: 100, height: 80,
    data: [{name: "rows", values: [{panel: "P", key: "A"}]}],
    marks: [{type: "group", name: "panels", from: {facet: {name: "__kice_ticks_0", data: "rows", groupby: "panel"}},
      scales: [{name: "slot", type: "band", domain: {data: "__kice_ticks_0", field: "key"}, range: "plotX"}],
      marks: [{type: "plotGuide", name: "labels", scale: "slot", values: "domain", orient: "bottom", part: "labels"}]
    }]
  });
  const [panel] = items<SceneGroup>(view, "panels");
  assert.deepEqual(namedItems<SceneText>(panel, "labels").map(label => label.text), ["A"]);
});

test("plot-edge offsets move native guide encodings and print marks with a resized plot", async t => {
  const right: PlotPosition = {plot: "right", offset: 4};
  const top: PlotPosition = {plot: "top", offset: 3};
  const view = await open(t, {
    figureVersion: 1, page: {width: 120, height: 80},
    plot: {top: 7, right: {signal: "width-30"}},
    scales: [{name: "ink", type: "ordinal", domain: ["A", "B"], range: ["#eee", "#333"]},
      {name: "value", type: "linear", domain: [0, 1], range: "plotX"}],
    axes: [{orient: "bottom", scale: "value", encode: {labels: {update: {y: top}}}}],
    marks: [
      {type: "verticalText", name: "title", text: "제목", x: right, y: top, lineHeight: 20},
      {type: "swatchLegend", name: "swatches", direction: "horizontal", step: 35,
        x: right, y: top, fillScale: "ink"},
      {type: "axisBreak", name: "wave", at: top, start: 10, end: right},
      {type: "fraction", name: "ratio", numerator: "합계", denominator: "수", x: right, y: top},
      {type: "arrowhead", name: "arrow", x: right, y: top}
    ]
  });
  await view.width(160).runAsync();
  for (const name of ["arrow", "ratio", "title"]) {
    assert.deepEqual([items(view, name)[0].x, items(view, name)[0].y], [134, 10]);
  }
  assert.equal(items<SceneText>(view, "title")[1].y, 30);
  assert.deepEqual([items(view, "swatches")[0].x, items(view, "swatches")[0].y], [134, 2]);
  assert.equal(items(view, "swatches")[1].x, 169);
  assert.equal(items<SceneGroup & {x2: number}>(view, "wave")[0].x2, 134);
  const axis = sceneRoot(view).items[0].items.find(mark => mark.role === "axis");
  assert.ok(axis);
  const labels = axis.items[0].items.find(mark => mark.role === "axis-label");
  assert.ok(labels);
  assert.equal(sceneItems<SceneText>(labels)[0].y, 10);
});
