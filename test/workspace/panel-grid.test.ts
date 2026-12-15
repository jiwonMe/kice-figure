import test from "node:test";
import assert from "node:assert/strict";
import {compileFigure, renderSVG, assertFigureSchema, type FigureSpec} from "../../src/index.js";
import {makeWaterDensity} from "../../src/charts/chemistry.js";
import {panelGrid, panelSource} from "../../src/workspace/panel-grid.js";
import {node} from "../../src/workspace/figure-path.js";
import type {LayerBounds} from "../../src/workspace/layer-geometry.js";
const page = {width: 660, height: 353};
const input = (): FigureSpec => ({
  figureVersion: 1,
  typography: "kice-print",
  page,
  marks: [makeWaterDensity(330, 177)],
});
const bounds: LayerBounds = new Map([["0", {x: 128, y: 57, w: 404, h: 264}]]);
test("a labeled 3 + 2 sheet is made in a single edit with independent charts and intact data coordinates", async () => {
  const doc = input(),
    before = structuredClone(doc);
  const source = panelSource(doc, ["0"], new Set(), bounds)!;
  const result = panelGrid(source, {...source.initial, count: 5, columns: 3, label: "numbers"});
  assert.deepEqual(result.ids, ["0", "1", "2", "3", "4"]);
  assert.deepEqual(
    result.doc.marks?.map((m) => m.name),
    ["①", "②", "③", "④", "⑤"],
  );
  const svg = await renderSVG(compileFigure(assertFigureSchema(result.doc)));
  assert(!svg.includes("NaN"));
  const first = node(result.doc, "0.0"),
    last = node(result.doc, "4.0");
  assert.equal(first.x, node(result.doc, "3.0").x);
  assert.equal(first.y, node(result.doc, "1.0").y);
  assert(last.x > first.x && last.y > first.y);
  assert(first.xAxis.unit < node(doc, "0").xAxis.unit);
  assert.equal(first.yAxis.breakWaves, 7);
  assert(first.yAxis.breakSize < 13);
  assert.deepEqual(
    first.series[1].knots.map((k: any) => [k.x, k.y, k.out]),
    node(doc, "0").series[1].knots.map((k: any) => [k.x, k.y, k.out]),
  );
  last.series[0].knots[0].x = 999;
  assert.equal(first.series[0].knots[0].x, -4);
  assert.deepEqual(doc, before);
  const paired = panelGrid(source, source.initial);
  assert.deepEqual(
    paired.doc.marks?.map((m) => m.name),
    ["물과 얼음의 밀도", "물과 얼음의 밀도_2"],
  );
  assert.equal(node(paired.doc, "0").y, node(paired.doc, "1").y);
});
test("translated groups keep their coordinate space, hidden children and unselected neighbors", () => {
  const group = {
    type: "group",
    encode: {update: {x: {value: 25}, y: {value: 15}}},
    marks: [makeWaterDensity(120, 152), makeWaterDensity(400, 172)],
  } as const;
  const doc: FigureSpec = {
    ...input(),
    marks: [
      {
        type: "group",
        marks: [{...group, marks: [...group.marks]}, makeWaterDensity(50, 52)],
        encode: {update: {x: {value: 30}, y: {value: 10}}},
      },
    ],
  };
  const hidden = new Set(["0.0.1"]);
  const s = panelSource(doc, ["0.0"], hidden, new Map([["0.0", {x: 30, y: 10, w: 540, h: 312}]]))!;
  assert.equal(s.initial.area, "selection");
  const result = panelGrid(s, {...s.initial, label: "hangul"});
  assert.deepEqual(result.ids, ["0.0", "0.2"]);
  assert.deepEqual([...result.hidden], ["0.0.0.1", "0.2.0.1"]);
  assert.deepEqual(node(result.doc, "0.1"), node(doc, "0.1"));
  assert.equal(node(result.doc, "0.2.1").encode.update.text.value, "(나)");
  assert.deepEqual([...hidden], ["0.0.1"]);
});
test("several source layers follow the chosen order without changing the layer stack", () => {
  const doc = input();
  doc.marks?.push({...makeWaterDensity(100, 100), name: "다른 그림"});
  const b = new Map(bounds);
  b.set("1", {x: 4, y: 60, w: 210, h: 120});
  const s = panelSource(doc, ["1", "0"], new Set(), b)!;
  const result = panelGrid(s, s.initial);
  assert.deepEqual(result.ids, ["1", "0"]);
  assert.equal(node(result.doc, "0").name, "물과 얼음의 밀도");
  assert.equal(node(result.doc, "1").name, "다른 그림");
  assert(node(result.doc, "1").x < node(result.doc, "0").x);
  assert.throws(() => panelGrid(s, {...s.initial, gap: 888}));
  assert.throws(() => panelGrid(s, {...s.initial, count: 3}));
  assert(!panelSource(doc, ["1", "0"], new Set(["0"]), b));
  assert(!panelSource(doc, ["1"], new Set(), bounds));
  node(doc, "0").locked = true;
  assert(!panelSource(doc, ["0"], new Set(), b));
});
