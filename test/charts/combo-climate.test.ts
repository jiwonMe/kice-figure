import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {TextSources} from "../../src/print/text-source.js";
import {comboAnchor, slideComboAnchor} from "../../src/charts/combo-curve.js";
import {comboLayout} from "../../src/charts/combo-geometry.js";
import {makeMonthly, makeClimateDelta} from "../../src/charts/combo-presets.js";
import {
  readComboTable,
  removeComboPart,
  updateComboSeries,
  setComboValue,
  fitCombo,
} from "../../src/charts/combo-edit.js";
import {comboSelection} from "../../src/charts/combo-selection.js";
import type {ComboChartMark as Chart} from "../../src/charts/combo-types.js";
const doc = (m: Chart) => ({figureVersion: 1 as const, page: {width: 600, height: 400}, marks: [m]});
test("names stay on the actual straight, stepped and smooth segments, including irregular observation distances", () => {
  const s = makeMonthly(300, 200).series[0];
  const points = [{x: 0, y: 3}, {x: 3, y: 0}, {x: 6, y: 9}, undefined, {x: 14, y: 22}];
  assert.deepEqual(comboAnchor(points, s, 0.5), {x: 1.5, y: 1.5, at: 0.5});
  assert.equal(comboAnchor(points, {...s, interpolation: "smooth"}, 0.5)?.y, 1.125);
  assert.equal(comboAnchor(points, {...s, interpolation: "step"}, 1.5)?.y, 0);
  assert.equal(comboAnchor(points, s, 2.25)?.at, 2);
  assert.equal(comboAnchor(points, {...s, kind: "point"}, 1.6)?.at, 2);
  assert.equal(comboAnchor([undefined], s), undefined);
  assert.equal(slideComboAnchor(points, s, 11, false)?.at, 4);
  assert.equal(slideComboAnchor(points, s, 1, true)?.at, 0);
  assert.equal(slideComboAnchor(points, s, 1.5, false)?.at, 0.5);
  const uneven = [points[0], points[1], {x: 23, y: 0}];
  assert.equal(slideComboAnchor(uneven, s, 8, false)?.at, 1.25);
  assert.equal(slideComboAnchor(uneven, s, 25, false)?.at, 2);
});
test("three line callouts remain editable after measurement changes and missing observations", async () => {
  const m = makeMonthly(300, 200);
  const l = comboLayout(m);
  const q = l.traces[0].anchor!;
  const after = setComboValue(m, 0, 4, m.series[0].values[4]! + 2);
  assert(Math.abs(comboLayout(after).traces[0].anchor!.y - q.y + m.height / 20) < 1e-8);
  const less = removeComboPart(m, "group:2");
  assert.equal(less.series[0].labelAt, 3.5);
  const missing = removeComboPart(m, "value:0:4");
  assert.equal(comboLayout(missing).traces[0].anchor?.at, 5);
  assert.equal(comboSelection(missing, ["value:0:4"]), undefined);
  const connected = comboSelection(m, ["value:2:4"])!.apply();
  assert.equal(connected.series[2].labelAt, 4);
  assert.equal(connected.series[2].label!.text, "(다)");
  assert.deepEqual(connected.series[2].values, m.series[2].values);
  const sources: TextSources = new Map();
  const svg = await renderSVG(compileFigureInput(assertFigureSchema(doc(connected)), new Map(), sources));
  assert(!/NaN|Infinity/.test(svg));
  const paths = Array.from(sources.values(), (p) => p.join("."));
  for (let j = 0; j < 3; j++) assert(paths.includes("marks.0.series." + j + ".label.text"));
});
test("dots use bar centers across scales after re-order, resizing, removal, and type changes", () => {
  const m = makeClimateDelta(300, 200);
  const x = (m: Chart, j: number) => comboLayout(m).traces[j].samples[0]!.x;
  assertFigureSchema(doc(m));
  assert.equal(x(m, 0), x(m, 2));
  assert.notEqual(x(m, 0), x(m, 3));
  const wide = {...m, barWidth: 10, barGap: 7};
  assert.equal(x(wide, 1) - x(wide, 0), 17);
  const next = readComboTable(m, "지역,1월 강수량 차이,7월 기온 차이,1월 기온 차이,7월 강수량 차이\n서울,100,4,-5,-40");
  assert.equal(next.series[2].alignBar, 0);
  assert.equal(x(next, 2), x(next, 0));
  const fewer = removeComboPart(m, "series:2");
  assert.equal(fewer.series[0].alignBar, undefined);
  assert.equal(fewer.series[1].alignBar, 2);
  assert.equal(updateComboSeries(m, 2, {kind: "line"}).series[0].alignBar, undefined);
  assert.equal(m.series[0].alignBar, 2);
  const both = comboSelection(m, ["series:2", "value:1:0", "value:0:2"])!.apply();
  assert.equal(both.series[1].alignBar, 2);
  assert.equal(comboSelection(both, ["series:2", "series:1"])!.apply().series[1].alignBar, undefined);
  assert.equal(comboSelection(m, ["series:2", "series:3", "value:1:0"]), undefined);
});
test("the signed difference preset keeps a common zero even after fitting unbalanced data", () => {
  const m = makeClimateDelta(300, 200);
  const q = setComboValue(setComboValue(m, 0, 0, 70), 3, 1, -854);
  for (const next of [q, fitCombo(q, true)]) {
    const l = comboLayout(next);
    assert.equal(l.zeroY, -m.height / 2);
    assert.equal(l.axes.right!.y(0), l.zeroY);
    assert.equal(next.left.max, -next.left.min!);
    assert.equal(next.right!.min, -next.right!.max);
    assert(next.left.max >= 70);
    assert(next.right!.min! <= -854);
  }
});

test("climate comparisons can draw minor grid lines without duplicating zero or printing minor labels", async () => {
  const initial = makeClimateDelta(295, 236);
  const left = {...initial.left, subdivisions: 2};
  const chart = {...initial, left, gridDash: [3.82, 2.51]};
  const svg = async (m: Chart) => renderSVG(compileFigureInput(assertFigureSchema(doc(m))));
  const sparse = await svg(chart);
  const dense = await svg({...chart, gridMinor: true});
  const count = (a: string) => a.match(/stroke-dasharray="3\.82[ ,]2\.51"/g)?.length ?? 0;
  assert.equal(count(sparse), 2);
  assert.equal(count(dense), 6);
  assert.equal(count(await svg({...chart, gridMinor: true, gridEvery: 2})), 2);
  assert.deepEqual(dense.match(/>[^<>]+<\/text>/g), sparse.match(/>[^<>]+<\/text>/g));
});

test("category ticks, titles and labels follow the selected zero as the axes change", async () => {
  const m = makeClimateDelta(300, 200);
  const linked: Chart = {...m, categoryTicks: "between", categoryAxis: {onZero: true}};
  for (const zeroLine of ["center", "left", "right", undefined] as const) {
    const chart = {...linked, zeroLine, left: {...m.left, min: -30}, right: {...m.right!, min: -600}};
    const l = comboLayout(chart);
    const outer = comboLayout({...chart, categoryAxis: {}});
    const baseline = zeroLine ? l.axes[zeroLine === "right" ? "right" : "left"]!.y(0) : 0;
    assert.equal(l.categoryBase, baseline);
    for (const q of l.spots) assert.ok(Math.abs(q.y - outer.spots[q.i].y - baseline) < 1e-6);
    assert.equal(l.titles.categoryTitle.y, l.spots[0].y);
    assert.deepEqual(
      l.traces.map((t) => t.samples),
      outer.traces.map((t) => t.samples),
    );
    assert.doesNotMatch(await renderSVG(compileFigureInput(assertFigureSchema(doc(chart)))), /NaN|Infinity/);
  }
});

test("an internal row avoids negative columns without displacing its ticks or its data", async () => {
  const m: Chart = {
    type: "comboChart",
    x: 12,
    y: 315,
    width: 360,
    height: 250,
    left: {min: -300, max: 300},
    categories: ["A", "B", "C", "D"],
    categoryAxis: {onZero: true},
    zeroLine: "center",
    categorySize: 22,
    categoryGap: 3,
    categoryTicks: "between",
    barWidth: 21,
    barGap: 10,
    series: [
      {name: "(가)", kind: "bar", values: [273, 231, 198, -194]},
      {name: "(나)", kind: "bar", values: [8, -65, 60, 208]},
    ],
  };
  const {spots, traces} = comboLayout(m);
  assert.deepEqual(
    spots.map((q) => q.x),
    [45, 135, 225, 315],
  );
  assert.equal(spots[0].labelX, spots[0].x);
  assert.ok(spots[1].labelX < spots[1].x);
  assert.ok(spots[3].labelX > spots[3].x);
  assert.ok(spots.every((q) => !q.haloWidth));
  const dense: Chart = {
    ...m,
    categories: ["서울", "대전", "전주", "강릉"],
    series: m.series.map((s) => ({...s, values: s.values.map(() => -120)})),
  };
  const full = comboLayout(dense);
  assert.ok(full.spots.every((q) => q.haloWidth && q.labelX === q.x));
  assert.equal(full.traces[0].samples[2]!.x, traces[0].samples[2]!.x);
  assert.match(await renderSVG(compileFigureInput(assertFigureSchema(doc(dense)))), /stroke="white"/);
});
