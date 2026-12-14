import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import type {ComboChartMark as Chart} from "../../src/charts/combo-types.js";
import {comboBreak, keepComboBreak} from "../../src/charts/combo-break.js";
import {AxisBreakError} from "../../src/charts/axis-break.js";
import {comboScale, comboLayout} from "../../src/charts/combo-geometry.js";
import {
  addComboSeries,
  readComboTable,
  moveComboValue,
  removeComboPart,
  setComboValue,
  updateComboSeries,
} from "../../src/charts/combo-edit.js";
import {makeClimate, makeComposition} from "../../src/charts/combo-presets.js";

const climate = (): Chart => ({
  type: "comboChart",
  x: 40,
  y: 310,
  width: 320,
  height: 256,
  left: {max: 35, step: 5},
  right: {max: 1500, step: 300},
  cut: {low: 2.5, high: 17.5, at: 0.125, right: {low: 150, high: 450}},
  categories: ["(가)", "(나)", "(다)", "(라)"],
  series: [
    {name: "기온의 연교차", kind: "point", values: [30.67, 29.23, 26.79, 25.48]},
    {name: "연 강수량", kind: "bar", axis: "right", values: [1021, 762, 616, 1350]},
  ],
});
function render(mark: Chart) {
  return renderSVG(
    compileFigure(assertFigureSchema({figureVersion: 1, page: {width: 640, height: 420}, marks: [mark]})),
  );
}
test("dual-axis chart cuts independent units at one shared height with aligned tick phases", async () => {
  const chart = climate();
  const {axes, band} = comboLayout(chart),
    {left, right} = axes;
  assert.equal(band!.y, -32);
  assert.deepEqual(
    left.ticks.map((t) => t.value),
    [0, 20, 25, 30, 35],
  );
  assert.deepEqual(
    right!.ticks.map((t) => t.value),
    [0, 600, 900, 1200, 1500],
  );
  assert.deepEqual(
    left.ticks.map((t) => t.y),
    right!.ticks.map((t) => t.y),
  );
  assert.equal(left.invert(-32), 2.5);
  assert.equal(left.invert(-32, true), 17.5);
  assert.equal(right!.invert(right!.y(816.4)), 816.4);
  assert.equal(right!.invert(right!.y(144.3)), 144.3);
  const svg = await render(chart);
  assert(!svg.includes("NaN"));
  assert.equal(band!.d.match(/M/g)?.length, 2);
  assert.equal(band!.mask.at(-1), "Z");
  assert.throws(() => comboLayout({...chart, cut: {...chart.cut!, right: undefined}}), AxisBreakError);
  assert.throws(() => comboScale({min: -5, max: 5}, 100, {low: -1, high: 1, at: 0.5}), /기준값/);
});
test("the cut skips a large number of omitted ticks without losing minor tick or label alignment", () => {
  const scale = comboScale({max: 1e9, step: 4, subdivisions: 2, labelOffset: 1}, 200, {low: 9, high: 1e9 - 8, at: 0.4});
  assert.deepEqual(
    scale.ticks.map((t) => t.value),
    [0, 2, 4, 6, 8, 1e9 - 6, 1e9 - 4, 1e9 - 2, 1e9],
  );
  assert.deepEqual(
    scale.ticks.map((t) => t.label),
    ["", "2", "", "6", "", "999999994", "", "999999998", ""],
  );
  assert.throws(() => comboScale({max: 1e9, step: 4}, 200), /간격/);
});
test("dragging a mark through the seam skips hidden values while a new cell can restore the full range", () => {
  const m = climate(),
    l = comboLayout(m),
    point = l.traces[0].samples[0]!;
  function value(y: number, shift = false, free = false) {
    return moveComboValue(m, l, point, y, shift, free).series[0].values[0];
  }
  assert.equal(value(-32), 17.5);
  assert.equal(value(-31.9), 2.5);
  assert.equal(value(-39, true), 20);
  assert.equal(value(l.axes.left.y(1.234), false, true), 1.234);
  assert.equal(value(-500), 35);
  assert.deepEqual(setComboValue(m, 1, 0, 700).cut, m.cut);
  const next = setComboValue(m, 1, 1, 250);
  assert.equal(next.series[1].values[1], 250);
  assert(!next.cut);
  const pasted = readComboTable(m, "지점\t기온의 연교차\t연 강수량\n(가)\t9\t120");
  assert(!pasted.cut);
  assert.equal(pasted.series[0].values[0], 9);
  assert.equal(m.series[1].values[1], 762);
  assert(!removeComboPart(m, "cut").cut);
});
test("auto gap respects signed temperatures, cumulative bar boundaries and adding or removing an axis", async () => {
  const climate = makeClimate(320, 210),
    climateCut = comboBreak(climate);
  await render({...climate, cut: climateCut});
  const m = makeComposition(320, 210);
  const one = {...m, cut: comboBreak(m)};
  assert(!one.cut.right);
  await render(one);
  const two = addComboSeries(one, "point", "right");
  assert(two.cut?.right);
  await render(two);
  const single = keepComboBreak({...one, cut: two.cut});
  assert(!single.cut?.right);
  await render(single);
  const swapped = updateComboSeries(one, 3, {axis: "right"});
  assert(swapped.cut?.right);
  await render(swapped);
  const end = comboLayout(m).traces[1].samples[0]!.end;
  assert.throws(() => comboLayout({...m, cut: {low: end - 0.2, high: end + 0.2, at: 0.5}}), AxisBreakError);
});
