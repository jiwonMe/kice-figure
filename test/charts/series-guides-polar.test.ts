import assert from "node:assert/strict";
import test, {type TestContext} from "node:test";
import {changeset, parse, View, type SceneItem, type SceneLine, type SceneText} from "vega";
import {assertFigureSchema, compileFigure, type FigureSpec} from "../../src/index.js";
import {namedItems, sceneRoot} from "../scene.js";

async function open(t: TestContext, figure: FigureSpec) {
  const view = new View(parse(compileFigure(figure)), {renderer: "none"});
  t.after(() => view.finalize());
  return view.runAsync();
}

function items<T extends SceneItem = SceneItem>(view: View, name: string) {
  return namedItems<T>(sceneRoot(view).items[0], name);
}

test("a series uses the same observations for its line, points, projections and labels after edits", async t => {
  const series = {type: "plotSeries", from: {data: "obs"},
    x: {scale: "time", field: "t"}, y: {scale: "amount", field: "n"}} as const;
  const text = {field: "label"};
  const view = await open(t, {
    figureVersion: 1, width: 100, height: 60, plot: {left: 10, top: 10, right: 90, bottom: 50},
    data: [{name: "obs", values: [{t: 1, n: 1, label: "A"}, {t: 2, n: 2, label: "B"}]}],
    scales: [
      {name: "time", type: "linear", domain: [0, 4], range: "plotX"},
      {name: "amount", type: "linear", domain: [0, 4], range: "plotY"}
    ],
    marks: [
      {...series, line: {name: "line"}, points: {name: "points"},
        projections: {left: {name: "horizontal"}, bottom: {name: "vertical"}},
        labels: {name: "labels", text}},
      {...series, labels: {name: "first", at: "first", text}},
      {...series, labels: {name: "last", at: "last", text}}
    ]
  });
  function verify(rows: [number, number, string][]) {
    const points = rows.map(([x, y]) => [x, y]);
    for (const name of ["line", "points", "labels"]) {
      assert.deepEqual(items(view, name).map(item => [item.x, item.y]), points);
    }
    assert.deepEqual(items<SceneLine>(view, "horizontal").map(item => [item.x, item.x2, item.y]),
      points.map(([x, y]) => [10, x, y]));
    assert.deepEqual(items<SceneLine>(view, "vertical").map(item => [item.x, item.y, item.y2]),
      points.map(([x, y]) => [x, 50, y]));
    const labels = (name: string) => items<SceneText>(view, name).map(item => [item.x, item.y, item.text]);
    assert.deepEqual(labels("labels"), rows);
    assert.deepEqual(labels("first"), rows.slice(0, 1));
    assert.deepEqual(labels("last"), rows.slice(-1));
  }
  verify([[30, 40, "A"], [50, 30, "B"]]);
  await view.change("obs", changeset().remove(view.data("obs")[0]).insert({t: 3, n: 3, label: "C"})).runAsync();
  verify([[50, 30, "B"], [70, 20, "C"]]);
  const last = view.data("obs")[1];
  await view.change("obs", changeset().modify(last, "n", 4).modify(last, "label", "D")).runAsync();
  verify([[50, 30, "B"], [70, 10, "D"]]);
  await view.change("obs", changeset().remove(() => true)).runAsync();
  verify([]);
  await view.change("obs", changeset().insert({t: 0, n: 0, label: "E"})).runAsync();
  verify([[10, 50, "E"]]);
});

test("grid, ticks and labels use the same distinct nonmissing values as their data field changes", async t => {
  const view = await open(t, {
    figureVersion: 1, width: 100, height: 80,
    data: [{name: "obs", values: [{t: 0}, {t: 1}, {t: 1}, {t: null}, {}]}],
    scales: [{name: "time", type: "linear", domain: [0, 4], range: "plotX"}],
    marks: [{type: "plotGuide", values: {data: "obs", field: "t"}, orient: "bottom", scale: "time",
      parts: {grid: {name: "grid"}, ticks: {name: "ticks", size: 3}, labels: {name: "labels", gap: 7}}}]
  });
  function verify(values: number[]) {
    const labels = items<SceneText>(view, "labels").toSorted((a, b) => a.x - b.x);
    const grid = items<SceneLine>(view, "grid").toSorted((a, b) => a.x - b.x);
    const ticks = items<SceneLine>(view, "ticks").toSorted((a, b) => a.x - b.x);
    assert.deepEqual(labels.map(item => [item.text, item.x, item.y]), values.map(v => [v, v * 25, 87]));
    assert.deepEqual(grid.map(item => [item.x, item.y, item.y2]), values.map(v => [v * 25, 80, 0]));
    assert.deepEqual(ticks.map(item => [item.x, item.y, item.y2]), values.map(v => [v * 25, 80, 77]));
    labels.forEach((item, i) => {
      assert.equal(item.datum, grid[i].datum);
      assert.equal(item.datum, ticks[i].datum);
    });
  }
  verify([0, 1]);
  const [zero, first, second, missing] = view.data("obs");
  await view.change("obs", changeset().modify(first, "t", 3).modify(missing, "t", 4)).runAsync();
  verify([0, 1, 3, 4]);
  await view.change("obs", changeset().remove(zero).modify(second, "t", null).insert({t: 4})).runAsync();
  verify([3, 4]);
});

test("pie labels and leader ends follow slice weights, center fields and radius signals", async t => {
  const view = await open(t, {
    figureVersion: 1, width: 150, height: 120,
    signals: [{name: "radius", value: 20}],
    data: [{name: "slices", values: [{name: "A", weight: 1, cx: 40}, {name: "B", weight: 1, cx: 60}],
      transform: [{type: "pie", field: "weight", as: ["start", "stop"],
        polar: {x: {field: "cx"}, y: 50, radius: {signal: "radius"}, angleAs: "middle",
          anchors: [{as: ["tipX", "tipY"]}, {at: 0.5, as: ["labelX", "labelY"]}]}}]}],
    marks: [
      {type: "symbol", name: "ends", from: {data: "slices"}, encode: {update: {x: {field: "tipX"}, y: {field: "tipY"}}}},
      {type: "text", name: "labels", from: {data: "slices"}, encode: {update: {
        x: {field: "labelX"}, y: {field: "labelY"}, text: {field: "name"}
      }}}
    ]
  });
  function near(a: number, b: number) {
    assert.ok(Math.abs(a - b) < 1e-9, `expected ${a} to equal ${b}`);
  }
  function verify(centers: number[], angles: number[], radius: number) {
    const ends = items<SceneItem & {datum: {middle: number}}>(view, "ends");
    const labels = items(view, "labels");
    assert.equal(ends.length, angles.length);
    assert.equal(labels.length, angles.length);
    angles.forEach((angle, i) => {
      near(ends[i].datum.middle, angle);
      near(ends[i].x, centers[i] + Math.sin(angle) * radius);
      near(ends[i].y, 50 - Math.cos(angle) * radius);
      near(labels[i].x, centers[i] + Math.sin(angle) * radius / 2);
      near(labels[i].y, 50 - Math.cos(angle) * radius / 2);
    });
  }
  verify([40, 60], [Math.PI / 2, 3 * Math.PI / 2], 20);
  const [first, second] = view.data("slices");
  await view.change("slices", changeset().modify(second, "weight", 3)).runAsync();
  verify([40, 60], [Math.PI / 4, 5 * Math.PI / 4], 20);
  await view.signal("radius", 28).change("slices", changeset().modify(first, "cx", 51)).runAsync();
  verify([51, 60], [Math.PI / 4, 5 * Math.PI / 4], 28);
  await view.change("slices", changeset().remove(second)).runAsync();
  verify([51], [Math.PI], 28);
});

test("the schema rejects incompatible series channels, guide selectors and polar outputs", () => {
  const mark = (input: unknown) => assertFigureSchema({figureVersion: 1, marks: [input]});
  const series = {type: "plotSeries", x: 3, y: 4, from: {data: "obs"}};
  for (const options of [{}, {projections: {}}, {labels: {at: "last"}}, {points: {encode: {x: {value: 4}}}},
    {line: {encode: {update: {stroke: {value: "black"}}}}},
    {labels: {text: {field: "label"}, encode: {text: {value: "override"}}}}]) {
    assert.throws(() => mark({...series, ...options}), TypeError);
  }
  const guide = {type: "plotGuide", orient: "bottom", scale: "x", values: {data: "obs", field: "value"},
    parts: {labels: true}};
  for (const options of [{part: "labels"}, {step: 1}, {name: "labels"}, {parts: {}}, {values: {data: "obs"}},
    {parts: {grid: {gap: 2}}}, {parts: {grid: {encode: {enter: {opacity: {value: 1}}}}}}]) {
    assert.throws(() => mark({...guide, ...options}), TypeError);
  }
  const polar = {x: 0, y: 0, radius: 5, anchors: [{as: ["x", "y"]}]};
  const dataset = (transform: unknown) => ({figureVersion: 1, data: [{name: "slices", transform: [transform]}]});
  for (const invalid of [{type: "pie", as: {signal: "names"}, polar}, {type: "formula", expr: "2", as: "n", polar},
    {type: "pie", polar: {...polar, radius: {field: "r", signal: "size"}}},
    {type: "pie", polar: {...polar, anchors: [{as: ["x", "x"]}]}}]) {
    assert.throws(() => assertFigureSchema(dataset(invalid)), TypeError);
  }
  assert.throws(() => compileFigure(assertFigureSchema(dataset({type: "pie", polar: {...polar, angleAs: "x"}}))),
    /distinct output field names/);
});
