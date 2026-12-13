import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {Path} from "../../src/workspace/figure-path.js";
import type {ComboChartMark as Chart} from "../../src/charts/combo-types.js";
import {comboScale, comboLayout, comboCurve} from "../../src/charts/combo-geometry.js";
import {
  addComboSeries,
  comboSheet,
  readComboTable,
  fitCombo,
  moveComboValue,
  removeComboPart,
  resizeCombo,
  setComboValue,
} from "../../src/charts/combo-edit.js";
import {makeClimate, makeDemographic, makeCombo} from "../../src/charts/combo-presets.js";

const validate = (m: Chart) =>
  compileFigure(assertFigureSchema({figureVersion: 1, page: {width: 640, height: 420}, marks: [m]}));
const climate = () => makeClimate(320, 210);
test("each combo axis maps to its own units and only the active observation changes on drag", () => {
  const m = climate(),
    l = comboLayout(m);
  assert.equal(l.axes.left.y(0), -53);
  assert.equal(l.axes.right!.y(0), 0);
  assert.deepEqual(
    l.traces.map((t) => t.side),
    ["right", "left"],
  );
  const point = l.traces[1].samples[1]!;
  assert.equal(point.x, l.traces[0].samples[1]!.x);
  const after = moveComboValue(m, l, point, l.axes.left.y(-6.5), true);
  assert.equal(after.series[1].values[1], -10);
  assert.equal(moveComboValue(m, l, point, l.axes.left.y(12.637), false, true).series[1].values[1], 12.637);
  assert.equal(moveComboValue(m, l, point, -999).series[1].values[1], 30);
  assert.deepEqual(after.series[0], m.series[0]);
  assert.equal(m.series[1].values[1], -1);
  assert.equal(l.axes.right!.invert(l.axes.right!.y(72.2)), 72.2);
  const scale = comboScale({min: -1, max: 1, step: 0.5, subdivisions: 2, hideZero: true}, 200);
  assert.deepEqual(
    scale.ticks.map((t) => t.label),
    ["−1", "", "−0.5", "", "", "", "0.5", "", "1"],
  );
  validate(after);
});
test("the chart retains negative and missing cells through first-row paste, series reorder, append and deletion", () => {
  const m = climate();
  const next = readComboTable(m, "월\t기온\t강수량\r\n1\t−7.4\t0\r\n2\t\t1,200\r\n3\t22\t51\r\n");
  assert.deepEqual(
    next.series.map((s) => [s.axis, s.kind, s.values]),
    [
      ["left", "line", [-7.4, null, 22]],
      ["right", "bar", [0, 1200, 51]],
    ],
  );
  assert.equal(next.series[0].interpolation, "smooth");
  assert.equal(next.series[1].fill, m.series[0].fill);
  assert.equal(next.left.max, m.left.max);
  assert(next.right!.max >= 1200);
  assert.equal(readComboTable(m, "1\t50\t10\n2\t0\t-3").categories[0], "1");
  assert.throws(() => readComboTable(m, "월\t강수량\t기온\n1\t50\tbad"), /C2/);
  assert.throws(() => readComboTable(m, "월\t강수량\t기온\n1\t50"), /열 수/);
  const sheet = comboSheet(next, ["marks", 0]);
  const grown = sheet.write({col: 0, row: 3}, [["4", "32", "0", "8"]])[0][1] as Chart;
  assert.deepEqual(
    grown.series.map((s) => s.values[3]),
    [32, 0, 8],
  );
  assert.deepEqual(grown.series[2].values, [null, null, null, 8]);
  assert.equal(sheet.rows[1][1]!.value, null);
  assert.throws(() => sheet.write({row: 1, col: 2}, [["abc"]]), /C2/);
  assert.equal(next.categories.length, 3);
  assert.deepEqual(removeComboPart(grown, "group:0").series[1].values, [1200, 51, 0]);
  assert.equal(removeComboPart(next, "value:1:0").series[1].values[0], null);
  validate(grown);
});
test("signed stack dividers transfer the difference on the same axis and zeros can be dragged below the baseline", () => {
  const m: Chart = {
    ...makeCombo(320, 210),
    categories: ["가"],
    left: {min: -100, max: 100, step: 10},
    stacked: true,
    series: [
      {kind: "bar", name: "갑", values: [-15]},
      {kind: "bar", name: "을", axis: "right", values: [25]},
      {kind: "bar", name: "병", values: [20]},
      {kind: "bar", name: "정", values: [-10]},
      {kind: "bar", name: "무", values: [0]},
      {kind: "bar", name: "기", values: [31]},
    ],
  };
  const l = comboLayout(m);
  assert.deepEqual(
    l.traces.map((t) => t.samples[0]!.end),
    [-15, 25, 20, -25, 20, 51],
  );
  assert.notEqual(l.traces[0].samples[0]!.x, l.traces[1].samples[0]!.x);
  const drag = (j: number, v: number) => moveComboValue(m, l, l.traces[j].samples[0]!, l.axes.left.y(v));
  assert.deepEqual(
    drag(0, -17).series.map((s) => s.values[0]),
    [-17, 25, 20, -8, 0, 31],
  );
  const after = drag(4, -43);
  assert.equal(after.series[4].values[0], -18);
  assert.equal(comboLayout(after).traces[4].samples[0]!.end, -43);
  assert.equal(comboLayout(drag(4, 100)).traces[5].samples[0]!.end, 51);
  const grown = setComboValue(after, 2, 0, 330);
  assert(grown.left.max >= 361);
  assert.deepEqual(grown.right, m.right);
  validate(fitCombo(grown, true));
});
test("missing months split a smooth path and tangents stay flat at a turning point", () => {
  const p = [{x: 0, y: 3}, {x: 3, y: 0}, {x: 6, y: 9}, undefined, {x: 12, y: 12}, {x: 15, y: 9}];
  assert.equal(comboCurve(p, "smooth"), "M0,3C1,2,2,0,3,0C4,0,5,6,6,9M12,12C13,11,14,10,15,9");
  assert.equal(comboCurve(p, "step"), "M0,3H3V0H6V9M12,12H15V9");
  assert.equal(comboCurve(p, "linear"), "M0,3L3,0L6,9M12,12L15,9");
});
test("multiline labels, series keys, units and printed values keep editable paths, patterned swatches and markers", async () => {
  const m = makeDemographic(320, 210);
  m.series[0].pattern = {kind: "hatch", spacing: 5};
  m.series[0].showValues = true;
  m.series[1].marker = "triangle";
  m.series[1].label = {text: "성비"};
  m.categoryTitle = {text: "(세)"};
  const sources = new Map<string, Path>();
  compileFigureInput({figureVersion: 1, marks: [m]}, new Map(), sources);
  const paths = Array.from(sources.values(), (p) => p.slice(2).join("."));
  for (const key of [
    "left.labels.5",
    "categories.1",
    "series.0.name",
    "series.0.values.2",
    "series.1.label.text",
    "categoryTitle.text",
    "left.title.text",
  ])
    assert(paths.includes(key), key);
  assert.deepEqual(comboLayout(m).spots.at(-1)!.lines, ["100세", "이상"]);
  const smaller = resizeCombo(m, m.width / 2, m.height / 2);
  assert.equal(smaller.barWidth, m.barWidth! / 2);
  assert.equal(smaller.legend!.x, m.legend!.x / 2);
  for (const mark of [m, climate(), addComboSeries(makeCombo(320, 210), "point", "right")]) {
    const svg = await renderSVG(validate(mark));
    assert(svg.includes("<svg") && !/NaN|Infinity/.test(svg));
  }
});
test("long renamed series stay inside an explicit legend and do not rescale the observations", () => {
  const m = makeCombo(320, 210);
  m.legend!.width = 50;
  m.series[0].name = "연령층별 인구 구성 비율";
  const before = comboLayout({...m, legend: undefined});
  const {keys, traces} = comboLayout(m);
  assert(keys && keys.width > 50 && keys.size >= m.fontSize! * 0.88 * 0.8);
  assert.deepEqual(
    traces.map((t) => t.samples),
    before.traces.map((t) => t.samples),
  );
});
test("inconsistent axes, shape, cell types and runaway tick counts give local errors", () => {
  const m = climate();
  assert.throws(() => comboLayout({...m, right: undefined}), /오른쪽/);
  assert.throws(() => comboLayout({...m, categories: ["한 개"]}), /개수/);
  assert.throws(() => comboLayout({...m, left: {max: 5}}), /범위/);
  assert.throws(() => comboScale({max: 1, step: 0.0001}, 120), /눈금/);
  assert.throws(() => comboScale({min: 30, max: 30}, 120), /최솟값/);
  assert.throws(() => validate({...m, series: [{...m.series[0], values: ["wrong" as unknown as number]}]}));
});
