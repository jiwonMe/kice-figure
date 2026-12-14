import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {TextSources} from "../../src/print/text-source.js";
import {rainPanels, siteClimates} from "../../src/charts/comparison-presets.js";
import {comboLayout} from "../../src/charts/combo-geometry.js";
import {columnLayout} from "../../src/charts/column-geometry.js";
import {makeMonthly, makeClimateDelta} from "../../src/charts/combo-presets.js";
import {
  comparisonSheet,
  chartPanels,
  comparableAxes,
  type Panel,
  type ChartPanels,
} from "../../src/charts/comparison-sheet.js";
import {repeatPanel, reflowPanels} from "../../src/workspace/chart-panels.js";
import {canUngroup} from "../../src/workspace/layer-selection.js";
import {removeColumnPart} from "../../src/charts/column-edit.js";
import type {ColumnChartMark as Column} from "../../src/charts/column-types.js";
import type {ComboChartMark as Combo} from "../../src/charts/combo-types.js";

const doc = (m: ChartPanels) => ({figureVersion: 1 as const, page: {width: 660, height: 353}, marks: [m]});
test("rainfall pairs are plain editable columns with a printed open frame and bound titles", async () => {
  const g = rainPanels(330, 176);
  assert(canUngroup(g) && chartPanels(g));
  const a = g.marks[0] as Column;
  const l = columnLayout(a);
  assert.equal(l.title.at.x, a.width / 2);
  assert.equal(a.frame, "open");
  assert.equal(removeColumnPart(a, "title").title, undefined);
  const sources: TextSources = new Map();
  const out = await renderSVG(compileFigureInput(assertFigureSchema(doc(g)), new Map(), sources));
  assert(!/Infinity|NaN/.test(out));
  const paths = Array.from(sources.values(), (p) => p.join("."));
  for (let i = 0; i < 2; i++) assert(paths.includes("marks.0.marks." + i + ".title.text"));
  assert(!chartPanels({...g, marks: [a, {...a, locked: true}]}));
  assert(!chartPanels({...g, locked: true}));
  const once = reflowPanels(g, 1);
  assert.deepEqual(reflowPanels(once, 1), once);
});
test("a comparison paste edits all categories and ordinates atomically without mixing times or units", () => {
  const g = rainPanels(330, 176),
    original = structuredClone(g);
  const sheet = comparisonSheet(g, ["marks", 0])!;
  assert.deepEqual(sheet.headers, ["범주", "〈1월 강수량〉", "〈7월 강수량〉"]);
  const [[path, data]] = sheet.write({row: 0, col: 0}, [
    ["서해", "3", "220"],
    ["남해", "55", "0.2"],
  ]);
  assert.deepEqual(path, ["marks", 0, "marks"]);
  const [a, b] = data as Column[];
  assert.equal(a.groups[0].label!.text, "서해");
  assert.equal(b.groups[0].label!.text, "서해");
  assert.equal(b.groups[1].values[0].value, 0.2);
  assert.equal(a.groups[1].values[0].value, 55);
  assert.equal(a.max, b.max);
  assert.ok(a.max >= 220);
  assert.ok(a.ticks!.at(-1)!.at >= 200);
  assert.throws(() => sheet.write({row: 0, col: 1}, [["1", "두"]]));
  assert.throws(() => sheet.write({row: 0, col: 1}, [["1", "2", "3"]]));
  assert.deepEqual(g, original);
  b.valueTitle = {text: "(℃)"};
  assert(!comparableAxes([a, b]));
  b.groups[0].label = {text: "A"};
  assert(!comparisonSheet({...g, marks: [a, b]}, []));
});
test("a partial paste changes only the targeted series and keeps axes comparable when rows are appended", () => {
  const g = siteClimates(330, 176);
  const s = comparisonSheet(g, [])!;
  assert.equal(s.headers.length, 9);
  const [[, data]] = s.write({row: 1, col: 8}, [["730"], ["21"]]);
  const marks = data as Combo[];
  for (const p of marks) {
    assert.deepEqual(p.left, (g.marks[0] as Combo).left);
    assert.equal(p.categories.length, 3);
    assert.equal(p.right!.max, marks[3].right!.max);
    assert.ok(p.right!.max >= 730);
    assert.doesNotThrow(() => comboLayout(p));
  }
  assert.deepEqual(marks[3].series[1].values, [0, 730, 21]);
  assert.deepEqual(marks[0].series[0].values, [26, 25, null]);
  assert.ok(comparisonSheet({...g, marks}, []));
  const dropped = s.removeRow!(0)[0][1] as Panel[];
  assert.equal(comparisonSheet({...g, marks: dropped}, [])!.rows.length, 1);
  assert.deepEqual(
    (s.append!()[0][1] as Combo[]).map((p) => p.categories[2]),
    ["3", "3", "3", "3"],
  );
});
test("copies are independent and fit the parent sheet without scaling sample indices or bar references", () => {
  const bounds = {x: -53, y: -28, width: 300, height: 155};
  for (const source of [makeMonthly(440, 450), makeClimateDelta(15, 72)]) {
    const g = repeatPanel(source, 4, bounds);
    const panels = g.marks as Combo[];
    for (const m of panels) {
      assert(m.x >= 0 && m.x + m.width <= bounds.width + 0.01);
      assert(m.y - m.height >= -0.01 && m.y <= bounds.height + 0.01);
      assert.deepEqual(
        m.series.map((q) => [q.labelAt, q.alignBar, q.values]),
        source.series.map((q) => [q.labelAt, q.alignBar, q.values]),
      );
    }
    panels[0].series[0].values[0] = 0;
    assert.notEqual(panels[1].series[0].values[0], 0);
    assert.notEqual(source.series[0].values[0], 0);
    assertFigureSchema(doc(g));
  }
});
