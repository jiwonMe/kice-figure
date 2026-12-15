import {capitalComparison, commuterPlot} from "../../src/maps/capital-comparison.js";
import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {Path} from "../../src/workspace/figure-path.js";
import {layerResize} from "../../src/workspace/layer-resize.js";
import {areaKey, areaRadius, areaValue} from "../../src/charts/area-key.js";
import type {BubbleChartMark as Chart} from "../../src/charts/bubble-types.js";
import {bubbleLayout, tickPosition} from "../../src/charts/bubble-geometry.js";
import {
  addBubble,
  bubbleSheet,
  bubbleSize,
  bubbleXY,
  fitBubble,
  makeBubble,
  readBubbleTable,
  removeBubblePart,
  resizeBubble,
} from "../../src/charts/bubble-edit.js";

const validate = (m: Chart) =>
  compileFigure(assertFigureSchema({figureVersion: 1, page: {width: 640, height: 420}, marks: [m]}));
const chart = () => makeBubble(320, 210);

test("bubble sizes and the tangent key share an area scale, including zero and small radii", () => {
  const m = chart(),
    l = bubbleLayout(m),
    key = l.legend!;
  assert.equal(areaRadius(m, 500), areaRadius(m, 2000) / 2);
  assert.equal(areaRadius(m, 0), 0);
  assert.equal(areaValue(m, 11.5), 500);
  assert.equal(bubbleSize(m, -3), 0);
  assert(bubbleSize(m, 0.1, true) > 0);
  assert.equal(bubbleSize(m, 11.5, false, true), 500);
  assert.deepEqual(
    key.items.map((q) => q.r),
    [m.referenceRadius, m.referenceRadius * Math.SQRT1_2, m.referenceRadius / 2],
  );
  for (const q of key.items) assert(Math.abs(q.y + q.r - key.bottom) < 1e-10);
  const crowded = areaKey(
    {...m, referenceRadius: 75},
    {...m.legend!, values: [10, 2000, 1990, 1995], height: 60, width: 70, center: 20, labels: {"10": "10,000명 이상"}},
    17,
  );
  assert.deepEqual(
    crowded.items.map((c) => c.i),
    [1, 3, 2, 0],
  );
  assert(crowded.width > 150 && crowded.height > 150);
  for (const [i, c] of crowded.items.entries()) {
    assert(c.x - c.r >= crowded.key.x);
    assert(c.ty + crowded.fs / 2 <= crowded.key.y + crowded.height);
    if (i) assert(c.ty - crowded.items[i - 1].ty >= crowded.fs);
  }
});
test("dragging centres stays on both data axes, while moving a tick leaves the grid in place", () => {
  const m = chart();
  m.yAxis = {min: -10, max: 20, step: 5, subdivisions: 2, labelShifts: {"10": {x: -4, y: 3}}, labelGap: 2};
  const {x, y} = bubbleLayout(m);
  assert.deepEqual(bubbleXY(m, x.position(6.4), y.position(-4.11), true), {x: 5, y: -5});
  assert.deepEqual(bubbleXY(m, x.position(6.4), y.position(-4.11), false, true), {x: 6.4, y: -4.11});
  assert.deepEqual(bubbleXY(m, -20, -999), {x: 0, y: 20});
  const tick = y.ticks.find((q) => q.value === 10)!;
  const point = tickPosition(m.yAxis, false, tick, 17);
  assert.equal(point.y, y.position(10) + 3);
  assert.equal(point.x, -6);
  assert.equal(tick.position, y.position(10));
  validate(m);
});
test("paste assigns named axes and units, fits data, and keeps invalid inputs out of the document", () => {
  const m = chart();
  const p = readBubbleTable(m, "기호\t기온 (℃)\t일수\t강수량(mm)\r\nA\t−12.5\t3\t2,300\r\nB\t33\t50\t0");
  assert.deepEqual(
    [p.xAxis.title?.text, p.xAxis.unit?.text, p.yAxis.unit, p.legend?.title?.text],
    ["기온", "(℃)", undefined, "강수량(mm)"],
  );
  assert(p.xAxis.min! <= -12.5 && p.xAxis.max >= 33 && p.yAxis.max >= 50);
  assert.equal(p.points[0].value, 2300);
  assert.equal(p.points[1].value, 0);
  const sheet = bubbleSheet(p, ["marks", 0]);
  const after = sheet.write({row: 1, col: 2}, [
    ["80", "0"],
    ["0", "200"],
  ])[0][1] as Chart;
  assert.equal(after.points.length, 3);
  assert.equal(after.points[1].y, 80);
  assert.equal(after.points[2].value, 200);
  assert.equal(p.points.length, 2);
  assert.equal(m.points[0].label?.text, "(가)");
  assert.throws(() => sheet.write({row: 1, col: 1}, [[""]]), /B2/);
  assert.throws(() => readBubbleTable(m, "A,1,2,-1"), /D1/);
  assert.throws(() => readBubbleTable(m, "A,1,2,0\nB,2,X,1"), /C2/);
  assert.throws(() => readBubbleTable(m, "A,2,4"), /네 열/);
  const zero = readBubbleTable(m, "가,0,0,0");
  assert.equal(removeBubblePart(zero, "points:0"), zero);
  assert.equal(addBubble(zero).points.length, 2);
  assert(!removeBubblePart(m, "legend").legend);
  for (const chart of [after, p, zero, fitBubble(after, true)]) validate(chart);
});
test("resizing a layer scales printed lengths only, and plot resizing preserves the area reference", () => {
  const m = chart();
  m.legend!.labelSpacing = 16;
  m.yAxis.labelShifts = {"5": {x: 1, y: 4}};
  const frame = {x: 0, y: 0, w: 640, h: 420};
  const plan = layerResize({marks: [m]}, ["0"], new Map([["0", frame]]))!;
  const after = plan.apply({...frame, w: 1280, h: 840})[0][1] as Chart;
  assert.deepEqual(after.points, m.points);
  assert.deepEqual(after.yAxis.labelShifts?.["5"], {x: 2, y: 8});
  assert.deepEqual(after.legend!.values, m.legend!.values);
  assert.equal(after.legend!.labelSpacing, 32);
  assert.equal(after.referenceRadius, 2 * m.referenceRadius);
  const fit = resizeBubble(m, 210, 115);
  assert.deepEqual(fit.points, m.points);
  assert.equal(fit.referenceRadius, m.referenceRadius);
  assert.equal(fit.legend!.x - fit.width, m.legend!.x - m.width);
  validate(after);
});
test("templates and ordered legends retain editable owners without leaking editor data into the print", async () => {
  const m = chart();
  m.points[0].label = {text: "A {x}, {y}, {value}", leader: true};
  m.xAxis.breakAt = 1;
  m.legend!.values = [500, 2000, 1000];
  m.legend!.labels = {"500": "소"};
  const paths = new Map<string, Path>();
  compileFigureInput({figureVersion: 1, marks: [m]}, new Map(), paths);
  const owners = Array.from(paths.values(), (v) => v.slice(2).join("."));
  for (const path of [
    "points.0.label.text",
    "xAxis.title.text",
    "xAxis.labels.5",
    "yAxis.unit.text",
    "legend.labels.500",
    "legend.labels.2000",
    "legend.title.text",
  ])
    assert(owners.includes(path), path);
  const l = bubbleLayout(m);
  assert.equal(l.points[0].label!.text, "A 5, 12, 1750");
  const svg = await renderSVG(validate(m));
  assert(!/NaN|Infinity|data-label-index/.test(svg));
  assert.throws(() => areaRadius(m, -1));
  assert.throws(() => validate({...m, referenceValue: 0}));
  assert.throws(() => validate({...m, legend: {...m.legend!, values: [10, 10]}}));
  assert.throws(() => bubbleLayout({...m, xAxis: {max: 1}}), /범위/);
});
test("scatter gaps keep measured coordinates across the omitted interval and invert exactly", async () => {
  const m = commuterPlot(300, 220),
    l = bubbleLayout(m);
  const xs = l.x.ticks.map((t) => t.value);
  assert.deepEqual(xs, [0, 10, 20, 30, 80, 90]);
  for (const q of l.points) {
    assert.equal(q.r, m.dotRadius);
    assert.deepEqual(bubbleXY(m, q.x, q.y, false, true), {x: q.item.x, y: q.item.y});
  }
  assert.ok(Math.abs(l.x.position(80) - m.width * 0.8) < 1e-9);
  assert.equal(l.x.position(35), l.x.position(75));
  for (const dx of [-1, 0, 1]) {
    const p = bubbleXY(m, l.x.position(35) + dx, 0, true);
    assert.ok(p.x <= 35 || p.x >= 75);
  }
  assert.throws(() => bubbleLayout({...m, points: [{x: 41, y: 16, value: 1}]}), /생략 구간/);
  assert.equal(bubbleLayout(addBubble(m)).points.length, m.points.length + 1);
  const v = {...m, yAxis: {...m.yAxis, cut: {low: 5, high: 14, at: 0.24}}};
  const l2 = bubbleLayout(v);
  assert.equal(l2.breaks.length, 2);
  assert.equal(l2.y.invert(l2.y.position(22.5)), 22.5);
  assert.doesNotMatch(await renderSVG(validate(v)), /NaN|Infinity/);
  const g = capitalComparison(330, 177);
  const figure = compileFigure(assertFigureSchema({figureVersion: 1, page: {width: 660, height: 354}, marks: [g]}));
  assert.doesNotMatch(await renderSVG(figure), /NaN|Infinity/);
});
test("scatter spreadsheet edits uncover hidden values and pasted two-column readings need no mock areas", () => {
  const m = commuterPlot(300, 220);
  const s = bubbleSheet(m, ["marks", 0]);
  assert.equal(s.headers.length, 3);
  assert.equal(s.rows[0].length, 3);
  const next = s.write({row: 0, col: 1}, [["50"]])[0][1] as Chart;
  assert.ok(!next.xAxis.cut);
  assert.equal(next.points[0].x, 50);
  validate(next);
  const a = readBubbleTable(m, "가로\t세로\n2\t0\n4\t16");
  assert.equal(a.xAxis.title!.text, "가로");
  assert.equal(a.points[0].label, undefined);
  const b = readBubbleTable(m, "A,4,7\nB,5,12");
  assert.equal(b.points[1].label!.text, "B");
  assert.throws(() => readBubbleTable(m, "A,4,7,2"), /세 열/);
  validate(a);
  validate(b);
});
