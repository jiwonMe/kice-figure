import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {crossingValue, signalAxes} from "../../src/charts/signal-scales.js";
import {makeDeviationPlot, dragCrossing, crossingStops} from "../../src/charts/signal-crossing.js";
import {signalLayout} from "../../src/charts/signal-geometry.js";
import {makeQuadrantPlot, symmetricPlane, fitPlane} from "../../src/charts/plot-table.js";
import type {SignalAxis, SignalPlotMark} from "../../src/charts/signal-types.js";

const validate = (m: SignalPlotMark) => compileFigure(assertFigureSchema({figureVersion: 1, marks: [m]}));
test("axis crossing follows an endpoint or a literal value independent of sign and orientation", async () => {
  const m = makeDeviationPlot(210, 176);
  const initial = signalLayout(m);
  assert.equal(initial.y0, 20);
  assert.equal(initial.x0, 0);
  assert.equal(initial.origin.y, initial.rect.y + initial.rect.height);
  const s = m.series[0];
  assert(s.kind === "curve");
  s.knots[0].xGuide = {};
  s.knots[0].yGuide = {};
  s.knots[1].xGuide = {to: 46};
  for (const xr of [true, false])
    for (const yr of [true, false]) {
      m.xAxis.reverse = xr;
      m.yAxis.reverse = yr;
      m.yAxis.crossAt = "max";
      m.yAxis.min = 14;
      const p = signalLayout(m);
      assert.deepEqual(p.origin, p.project(4, 14));
      assert.deepEqual(p.axes[0].tip, p.axes[1].source);
      assert.equal(p.traces[0].points[0].footY.x, p.origin.x);
      assert.equal(p.traces[0].points[0].footX.y, p.origin.y);
      assert.equal(p.traces[0].points[1].footX.y, p.project(0, 46).y);
      const q = signalLayout({...m, xAxis: {...m.xAxis, crossAt: 36}});
      assert.equal(q.y0, 36);
      assert.deepEqual(q.traces[0].knots, p.traces[0].knots);
      assert(q.axes[0].ticks.every((t) => t.point.y === q.origin.y));
      assert.equal(q.axes[0].at(0).y, q.origin.y);
    }
  const svg = await renderSVG(validate(m));
  assert(!/NaN|Infinity/.test(svg));
  assert.equal(crossingValue(m.xAxis, m.yAxis), 14);
});
test("moving a spine snaps to ticks and bounds while Ctrl can retain an explicit coordinate", () => {
  const m = makeDeviationPlot(300, 200);
  const {xAxis: a, yAxis: b} = m;
  assert.deepEqual(crossingStops(b), [20, 30, 40, 50, 60]);
  assert.equal(dragCrossing(a, b, 10.35), 30);
  assert.equal(dragCrossing(a, b, 7.25, true), 30);
  assert.equal(dragCrossing(a, b, 10.35, true, true), 30.35);
  assert.equal(dragCrossing(a, b, -77), "min");
  assert.equal(dragCrossing(a, b, 155), "max");
  assert.equal(dragCrossing(b, a, -2.25), -2.25);
  const q = makeQuadrantPlot(300, 170);
  assert(symmetricPlane(q));
  q.yAxis.crossAt = 2;
  assert(!symmetricPlane(q));
  assert.equal(fitPlane(q, [{x: 91, y: 22}]), q);
});
test("framed plots ignore stored crossings and independent scales still project against the visible spines", () => {
  const m = makeDeviationPlot(300, 200);
  m.xAxis.crossAt = 37;
  m.yAxis.crossAt = -1.5;
  m.aux = [{axis: "x", id: "extra", min: 0, max: 100, farSide: true, offset: 7}];
  const a = signalAxes(m);
  const v = a.view({xScale: "extra"});
  assert.equal(v.x0, 31.25);
  assert.equal(v.y0, v.y.inverse(a.axes[2].spine));
  m.frame = true;
  m.xAxis.farSide = true;
  const p = signalLayout(m);
  assert.deepEqual(p.origin, p.project(-4, 60));
  assert.equal(m.xAxis.crossAt, 37);
  validate(m);
  assert.throws(() => validate({...m, xAxis: {...m.xAxis, crossAt: "middle" as SignalAxis["crossAt"]}}));
  assert.throws(() => validate({...m, aux: [{...m.aux![0], ...{crossAt: 2}}]}));
});
