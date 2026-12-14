import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure} from "../../src/index.js";
import {makeQuadrantPlot, pastePlot, readPlotTable, fitPlane, symmetricPlane} from "../../src/charts/plot-table.js";
import {axesDraft, chartDefaults} from "../../src/charts/plot-compose.js";
import {signalLayout} from "../../src/charts/signal-geometry.js";
import type {SignalPlotMark} from "../../src/charts/signal-types.js";

const ink = {dot: true, dashed: false, radius: 3.1, stroke: "#111111", width: 1};
const validate = (m: SignalPlotMark) => compileFigure(assertFigureSchema({figureVersion: 1, marks: [m]}));
test("plot paste understands named rows in mixed column order, signed observations, quoted CSV and old two-column data", () => {
  assert.deepEqual(readPlotTable('Y,이름,X\n1,"제주, 본섬",−4\n-25,"(나)","1,000"'), [
    {x: -4, y: 1, name: "제주, 본섬"},
    {x: 1000, y: -25, name: "(나)"},
  ]);
  assert.deepEqual(readPlotTable("지점\tX\tY\n1\t7.2\t−4\r\n"), [{name: "1", x: 7.2, y: -4}]);
  assert.deepEqual(readPlotTable("0 10 B\n-1 5 A"), [
    {name: "B", x: 0, y: 10},
    {name: "A", x: -1, y: 5},
  ]);
  assert.deepEqual(readPlotTable("평창,5,2"), [{name: "평창", x: 5, y: 2}]);
  assert.deepEqual(readPlotTable("X Y\n−1,2\n3;4"), [
    {x: -1, y: 2},
    {x: 3, y: 4},
  ]);
  assert.throws(() => readPlotTable("3,4,5"), /첫 행/);
  assert.throws(() => readPlotTable("지점,X,Y\nA,3,x"), /C2/);
  assert.throws(() => readPlotTable("지점,X,Y\nA,,9"), /2행/);
});
test("symmetric fitting preserves origin and printed bounds, shares the zero label and rebuilds enabled grid lines", () => {
  const m = axesDraft("plotPlane", 31, 65, 292, 236, 16, 1, {...chartDefaults, grid: true});
  const before = signalLayout(m);
  const next = pastePlot(m, "이름,X,Y\nA,-1,700\nB,0.6,-510", "points", ink, {fit: true}).mark;
  assert(symmetricPlane(next));
  assert.equal(next.x, m.x);
  assert.equal(next.y, m.y);
  assert(next.xAxis.max >= 1 && next.xAxis.max < 3 && next.yAxis.max >= 700);
  for (const a of [next.xAxis, next.yAxis]) {
    assert.equal(a.min, -a.max);
    assert(!a.ticks?.some((t) => t.at === 0));
  }
  const {rect, traces} = signalLayout(next);
  assert(Math.abs(rect.width - before.rect.width) < 1e-6);
  assert(Math.abs(rect.height - before.rect.height) < 1e-6);
  assert.equal(traces[0].points[0].knot.label?.text, "A");
  assert.equal(next.grid?.left, next.xAxis.min);
  assert.equal(next.grid?.top, next.yAxis.max);
  assert(next.grid?.rows?.every((y) => Math.abs(y) < next.yAxis.max && y !== 0));
  validate(next);
  const boxed = {...next, frame: true};
  assert.equal(fitPlane(boxed, []), boxed);
  assert.equal(fitPlane({...next, bands: [{axis: "x", start: -1, end: 1}]}, []).yAxis, next.yAxis);
});
test("an explicit point replacement retains identity and colour, while adding includes old samples in the fitted bounds", () => {
  const m = makeQuadrantPlot(320, 200);
  const first = m.series[0];
  assert(first.kind === "curve");
  first.stroke = "#557788";
  const {mark: next, part} = pastePlot(m, "A 0.1 2", "points", ink, {replace: true, fit: true});
  assert.equal(next.series.length, 1);
  assert.equal(part, "series:" + first.id);
  assert.equal(next.series[0].stroke, first.stroke);
  assert(next.yAxis.max < 10);
  assert.equal(first.knots.length, 4);
  const joined = pastePlot(m, "A 0.1 2", "points", {...ink, names: "korean"}, {fit: true}).mark;
  assert.equal(joined.series.length, 2);
  assert(joined.yAxis.max >= 73);
  assert.equal(signalLayout(joined).traces[1].points[0].knot.label?.text, "(가)");
  assert.deepEqual(joined.series[0], first);
  validate(joined);
  validate(next);
});
