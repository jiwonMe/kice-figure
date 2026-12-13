import test from "node:test";
import assert from "node:assert/strict";
import {addSignalAxis, bindScale, signalPart, removeSignalPart} from "../../src/charts/signal-edit.js";
import {signalLayout} from "../../src/charts/signal-geometry.js";
import type {SignalPlotMark, SampleTrace} from "../../src/charts/signal-types.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";

const line: SampleTrace = {
  kind: "curve",
  id: "P",
  knots: [
    {x: 1, y: 3, out: {x: 0.4, y: 1.5}},
    {x: 3, y: 6, in: {x: -0.2, y: -0.6}, xGuide: {to: 2}, yGuide: {to: 4}},
  ],
  baseline: 1,
};
const m: SignalPlotMark = {
  type: "signalPlot",
  x: 94,
  y: 230,
  frame: true,
  xAxis: {min: 0, max: 6, unit: 41},
  yAxis: {min: 0, max: 10, unit: 20},
  aux: [
    {id: "기압", axis: "y", min: 980, max: 1020, farSide: true, ticks: [{at: 1000, label: {text: "1000"}}]},
    {id: "시간", axis: "x", min: 1, max: 25, reverse: true, offset: 18},
  ],
  series: [line],
};
test("auxiliary scales share the plot rectangle but have independent units and optional offsets", () => {
  const {axes} = signalLayout(m);
  assert.equal(axes[2].unit, -5);
  assert.equal(axes[3].unit, -10.25);
  assert.deepEqual(axes[2].ticks[0].point, {x: 246, y: -100});
  assert.deepEqual(axes[3].source, {x: 246, y: 18});
  assert.equal(axes[2].inverse(-100), 1000);
  assert.throws(() => signalLayout({...m, series: [{...line, xScale: "기압"}]}), /Unknown/);
  assert.throws(() => signalLayout({...m, aux: [m.aux![0], m.aux![0]]}), /Duplicate/);
});
test("rebinding a curve preserves its printed coordinates, tangent vectors, projections and baseline", () => {
  const bound = bindScale(m, bindScale(m, line, "y", "기압"), "x", "시간");
  assert.equal(bound.knots[0].y, 992);
  assert.equal(bound.knots[1].x, 13);
  assert.equal(bound.knots[0].out?.y, 6);
  assert.equal(bound.knots[0].out?.x, -1.6);
  assert.equal(bound.knots[1].xGuide?.to, 988);
  assert.equal(bound.knots[1].yGuide?.to, 9);
  assert.equal(bound.baseline, 984);
  const placed = {...m, series: [bound]};
  const {
    traces: [t],
  } = signalLayout(placed);
  assert.equal(t.d, signalLayout(m).traces[0].d);
  assert.deepEqual(t.transform.invert(t.points[0].point), {x: 21, y: 992});
  const v = t.transform.delta(t.knots[0].out!);
  assert.ok(Math.abs(v.x - bound.knots[0].out!.x) < 1e-10);
  assert.equal(v.y, bound.knots[0].out!.y);
  assert.equal(signalPart(m, "ticks:aux:0:0")?.kind, "auxTick");
  assert.equal(removeSignalPart(m, "ticks:aux:0:0").aux?.[0].ticks?.length, 0);
  const clear = removeSignalPart(removeSignalPart(placed, "aux:0"), "aux:0");
  assert.deepEqual(clear.series, [line]);
  assert.ok(placed.aux?.length === 2);
  const extra = addSignalAxis(m, "y");
  assert.ok(signalPart(extra.next, extra.key));
});
test("direction markers can be independent of traces and remain editable on a third scale", async () => {
  const s = {...line, markersOnly: true, dot: 3};
  const doc = assertFigureSchema({figureVersion: 1, marks: [{...m, series: [s]}]});
  const svg = await renderSVG(compileFigure(doc));
  assert.match(svg, />1000</);
  assert.doesNotMatch(svg, /NaN|Infinity/);
  assert.ok(!svg.includes(signalLayout(m).traces[0].d));
});
