import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {TextSources} from "../../src/print/text-source.js";
import {comboCurve, comboLayout} from "../../src/charts/combo-geometry.js";
import {comboSheet, readComboTable, removeComboPart} from "../../src/charts/combo-edit.js";
import {makeAnnual, makeGrouped} from "../../src/charts/combo-presets.js";
import {categoryNumbers, groupCategories, nextCategory} from "../../src/charts/category-axis.js";
import type {ComboChartMark} from "../../src/charts/combo-types.js";

const doc = (m: ComboChartMark) => ({figureVersion: 1 as const, page: {width: 625, height: 369}, marks: [m]});
test("numeric categories preserve irregular years and pick the nearest observation using the drawn centers", () => {
  const m = makeAnnual(310, 184);
  m.width = 330;
  const l = comboLayout(m);
  assert.deepEqual(
    l.spots.map((s) => Math.round(s.x)),
    [0, 50, 100, 150, 200, 250, 300, 330],
  );
  assert.deepEqual(l.show, [true, false, true, false, true, false, false, true]);
  assert.deepEqual(l.grid.map(Math.round), [100, 200]);
  assert.equal(l.nearest(315.01), 7);
  assert.equal(l.nearest(314.99), 6);
  assert.equal(l.nearest(-1000), 0);
  assert.equal(l.nearest(900), 7);
  assert.equal(l.traces[0].samples[6]?.value, 185);
  assert.equal(nextCategory(m), "2026");
  const added = comboSheet(m, []).append!()[0][1] as ComboChartMark;
  assert.equal(added.categories.at(-1), "2026");
  assert.equal(added.series[0].values.at(-1), null);
  assert.equal(comboLayout(added).numeric!.values.at(-1), 2026);
  assert.deepEqual(categoryNumbers(["−3년", "0년", "3년", "4년"])?.values, [-3, 0, 3, 4]);
  assert.deepEqual(categoryNumbers(["11", "10", "2.5", "0"])?.values, [11, 10, 2.5, 0]);
  for (const a of [
    ["1년", "2월"],
    ["1990", "2010", "1999"],
    ["가", "나"],
    ["2000", "2000"],
    ["1990", ""],
  ])
    assert.equal(categoryNumbers(a), undefined);
  const even = readComboTable(m, "연도,가,나\n상,50,49\n중,40,55\n하,20,35");
  assert.equal(comboLayout(even).numeric, undefined);
  assert.equal(comboLayout(even).center(1), 165);
  assert.equal(even.series[0].label?.text, "가");
});
test("grouped stacks keep a real data column for each category, with editable shared headings and partial last groups", async () => {
  const m = makeGrouped(310, 184);
  const l = comboLayout(m);
  assert.equal(l.headers.length, 3);
  assert(Math.abs(l.center(0) + l.center(1) - l.headers[0].x * 2) < 1e-7);
  assert(l.center(2) - l.center(1) > l.center(1) - l.center(0));
  assert(Math.abs(l.headers[1].left - m.width / 3) < 1e-7);
  const two = groupCategories(m, 3);
  assert.equal(comboLayout(two).headers.length, 2);
  assert.deepEqual(two.series, m.series);
  const less = removeComboPart(m, "group:5");
  assert.equal(comboLayout(less).headers.length, 3);
  assert.equal(less.categories.length, 5);
  assert.equal(removeComboPart(less, "group:4").categoryAxis!.groups!.labels.length, 2);
  const replaced = readComboTable(m, "구분,A,B,C\n남,30,24,41\n여,22,24,17");
  assert.deepEqual(replaced.categoryAxis!.groups!.labels, ["(가)"]);
  assert.equal(removeComboPart(m, "categories").categoryAxis, undefined);
  assert.throws(() => assertFigureSchema(doc({...m, categoryAxis: {groups: {span: 0, labels: []}}})));
  const sources: TextSources = new Map();
  const out = await renderSVG(compileFigureInput(assertFigureSchema(doc(m)), new Map(), sources));
  assert(!/NaN|Infinity/.test(out));
  const bound = Array.from(sources.values(), (p) => p.join("."));
  for (let i = 0; i < 3; i++) assert(bound.includes("marks.0.categoryAxis.groups.labels." + i));
  for (let i = 0; i < 6; i++) assert(bound.includes("marks.0.categories." + i));
});
test("smooth segments use the shared derivative on either side of a short final interval", () => {
  const path = comboCurve(
    [
      {x: 0, y: 0},
      {x: 12, y: 2},
      {x: 15, y: 10},
    ],
    "smooth",
  );
  const [a, b] = path
    .split("C")
    .slice(1)
    .map((t) => t.split(",").map(Number));
  assert(Math.abs((2 - a[3]) / (12 - a[2]) - (b[1] - 2) / (b[0] - 12)) < 1e-7);
  assert(a[3] > 0 && a[3] < 2 && b[1] > 2 && b[1] < 10);
});
