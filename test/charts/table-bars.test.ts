import assert from "node:assert/strict";
import test, {type TestContext} from "node:test";
import {changeset, parse, View, type SceneGroup, type SceneRect, type SceneText} from "vega";
import {assertFigureSchema, renderSVG, compileFigure, type FigureSpec, type BarSeriesMark} from "../../src/index.js";
import {namedItems, sceneItems, sceneRoot} from "../scene.js";

async function draw(t: TestContext, figure: FigureSpec) {
  const view = new View(parse(compileFigure(figure)), {renderer: "none"});
  t.after(() => view.finalize());
  await view.runAsync();
  return view;
}

test("fitting empty cells and blank lines never prints the literal null or hides a numeric zero", async () => {
  const spec: FigureSpec = {
    figureVersion: 1,
    page: {width: 300, height: 180},
    marks: [
      {
        type: "table",
        x: 20,
        y: 30,
        width: 250,
        rowHeight: 54,
        fit: true,
        rows: [{cells: ["", 0, "양\n\n음"]}, {cells: [{fraction: [1, 2]}, {text: "", fit: false}, "가"]}],
      },
    ],
  };
  const svg = await renderSVG(compileFigure(assertFigureSchema(spec)));
  assert(!svg.includes(">null<"));
  assert(svg.includes(">0<"));
  assert(svg.includes(">양<") && svg.includes(">음<"));
});

test("a merged table header and fitted multiline cells keep their spans after numeric rows are edited", async (t) => {
  const data = [{name: "scores", values: [{city: "가", score: 42}]}];
  const marks: FigureSpec["marks"] = [
    {
      type: "table",
      name: "report",
      x: 5,
      y: 4,
      rowHeight: 20,
      columns: [
        {width: 45, field: "city"},
        {width: 60, field: "score", align: "right"}
      ],
      rows: [
        {
          cells: [
            {text: "점수", rowSpan: 2},
            {text: "가나다라마바사\n점", fit: true}
          ]
        },
        {cells: [{text: "기준", answerLine: true}]}
      ],
      from: {data: "scores"}
    }
  ];
  const view = await draw(t, {figureVersion: 1, data, marks});
  const group = namedItems<SceneGroup>(sceneRoot(view).items[0], "report")[0];
  const rects = () => sceneItems<SceneRect>(group.items[0]);
  const strings = () => sceneItems<SceneText>(group.items[1]);
  assert.deepEqual(
    rects()
      .slice(0, 3)
      .map((r) => [r.x, r.y, r.width, r.height]),
    [
      [0, 0, 45, 40],
      [45, 0, 60, 20],
      [45, 20, 60, 20]
    ]
  );
  const digits = () =>
    strings()
      .filter((r) => r.x > 90 && r.y >= 40)
      .map((r) => [r.text, r.y]);
  assert.deepEqual(digits(), [["42", 50]]);
  const fitted = group.items
    .filter((layer) => layer.marktype === "text")
    .flatMap((layer) => sceneItems<SceneText>(layer))
    .filter((r) => r.opacity !== 0);
  const long = fitted.find((r) => r.text === "가나다라마바사")!;
  assert.ok(long.fontSize < 18 && long.bounds.width() <= 53);
  assert.ok(fitted.find((r) => r.text === "점")!.fontSize === 18);
  await view
    .change("scores", changeset().modify(view.data("scores")[0], "score", 0).insert({city: "나", score: 96}))
    .runAsync();
  assert.deepEqual(digits(), [
    ["0", 50],
    ["96", 70]
  ]);
  await view.change("scores", changeset().remove(view.data("scores")[0]).insert({city: "다", score: 7})).runAsync();
  assert.deepEqual(
    digits().sort((a, b) => Number(a[1]) - Number(b[1])),
    [
      ["96", 50],
      ["7", 70]
    ]
  );
  assert.deepEqual(
    strings()
      .filter((r) => r.x < 90 && r.y >= 40)
      .map((r) => [r.text, r.y])
      .sort((a, b) => Number(a[1]) - Number(b[1])),
    [
      ["나", 50],
      ["다", 70]
    ]
  );
  assert.throws(
    () =>
      compileFigure({
        figureVersion: 1,
        marks: [{type: "table", x: 0, y: 0, columns: [{width: 20}], rows: [{cells: [{text: "X", colSpan: 2}]}]}]
      }),
    /span/
  );
});

test("nested band stacks share a legend and recompute values independently in each panel", async (t) => {
  const mark: BarSeriesMark = {
    type: "barSeries",
    name: "chart",
    from: {data: "classes"},
    category: [
      {field: "panel", scale: "panels"},
      {field: "grade", scale: "grades"}
    ],
    valueScale: "amount",
    series: [
      {field: "a\\.b", label: "A", fill: "#ccc"},
      {field: "a.b", label: "B", pattern: {type: "hatch", angle: 0, spacing: 5}}
    ],
    legend: {x: 0, y: 80, columns: 1, reverse: true, frame: true}
  };
  const view = await draw(t, {
    figureVersion: 1,
    width: 200,
    height: 100,
    data: [
      {
        name: "classes",
        values: [
          {panel: "I", grade: "가", "a.b": 2, a: {b: 1}},
          {panel: "II", grade: "가", "a.b": 5, a: {b: 2}}
        ]
      }
    ],
    scales: [
      {name: "panels", type: "band", domain: ["I", "II"], range: "plotX"},
      {name: "grades", type: "band", domain: ["가"], range: {band: "panels"}},
      {name: "amount", type: "linear", domain: [0, 10], range: "plotY"}
    ],
    marks: [mark]
  });
  const chart = namedItems<SceneGroup>(sceneRoot(view).items[0], "chart")[0];
  const layers = chart.items.filter((l) => l.marktype === "rect");
  const segment = (index: number) => sceneItems<SceneRect>(layers[1])[index];
  assert.deepEqual([segment(0).x, segment(0).y, segment(0).height], [0, 70, 10]);
  assert.deepEqual([segment(1).x, Math.round(segment(1).y), Math.round(segment(1).height)], [100, 30, 20]);
  await view
    .width(240)
    .change("classes", changeset().modify(view.data("classes")[1], "a.b", 1))
    .runAsync();
  assert.deepEqual([segment(1).x, Math.round(segment(1).y), Math.round(segment(1).height)], [120, 70, 20]);
  const outer = sceneItems<SceneGroup>(chart.items.at(-1)!)[0];
  const key = sceneItems<SceneGroup>(outer.items.at(-1)!)[0];
  assert.deepEqual(
    sceneItems<SceneText>(key.items.at(-1)!).map((x) => x.text),
    ["B", "A"]
  );
});

test("fitted cells measure in the inherited or selected print font and allow absent nested values", async (t) => {
  const view = await draw(t, {
    figureVersion: 1,
    page: {width: 180, height: 60},
    config: {text: {font: "Courier"}},
    data: [{name: "rows", values: [{"a.b": "42", a: {b: "7"}}, {"a.b": "3"}]}],
    marks: [
      {
        type: "table",
        name: "grid",
        x: 0,
        y: 0,
        from: {data: "rows"},
        columns: [
          {width: 90, field: "a\\.b", fit: true},
          {width: 90, field: "a.b", font: "kice:math", fit: true}
        ]
      }
    ]
  });
  const group = namedItems<SceneGroup>(sceneRoot(view).items[0], "grid")[0];
  const texts = group.items
    .filter((layer) => layer.marktype === "text")
    .flatMap((layer) => sceneItems<SceneText>(layer))
    .filter((cell) => cell.opacity !== 0);
  assert.equal(texts.find((cell) => cell.text === "42")?.font, "Courier");
  assert.match(texts.find((cell) => cell.text === "7")!.font, /Latin Modern/);
  assert.equal(texts.find((cell) => cell.text === "")?.x, 135);
  assert.throws(
    () =>
      assertFigureSchema({
        figureVersion: 1,
        marks: [{type: "table", x: 0, y: 0, columns: [{width: 20}], from: {data: "rows"}}]
      }),
    /field/
  );
});

test("horizontal bars separate positive and negative stacks and keep grouped slots for missing values", async (t) => {
  const spec: FigureSpec = {
    figureVersion: 1,
    width: 100,
    height: 60,
    data: [{name: "rows", values: [{id: "x", debit: -2, more: -1, credit: 3, unreported: null}]}],
    scales: [
      {name: "row", type: "band", domain: ["x"], range: [0, 60]},
      {name: "value", type: "linear", domain: [-5, 5], range: [0, 100]}
    ],
    marks: []
  };
  const series: BarSeriesMark = {
    type: "barSeries",
    name: "bars",
    orient: "horizontal",
    category: {field: "id", scale: "row"},
    valueScale: "value",
    series: ["debit", "more", "credit", "unreported"].map((field) => ({field})),
    from: {data: "rows"}
  };
  const bars = (view: View) =>
    namedItems<SceneGroup>(sceneRoot(view).items[0], "bars")[0]
      .items.flatMap((layer) => sceneItems<SceneRect>(layer))
      .map((item) => [Math.round(item.x), item.y, Math.round(item.width), item.height]);
  assert.deepEqual(bars(await draw(t, {...spec, marks: [series]})), [
    [30, 0, 20, 60],
    [20, 0, 10, 60],
    [50, 0, 30, 60]
  ]);
  assert.deepEqual(bars(await draw(t, {...spec, marks: [{...series, layout: "group", groupGap: 4}]})), [
    [30, 0, 20, 12],
    [40, 16, 10, 12],
    [50, 32, 30, 12]
  ]);
});
