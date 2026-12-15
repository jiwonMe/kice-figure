import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {cubicSegment} from "../../src/graphics/cubic.js";
import {addReading, lineIntersections, readingLabel} from "../../src/charts/readings.js";
import {removeSignalPart} from "../../src/charts/signal-edit.js";
import {signalLayout} from "../../src/charts/signal-geometry.js";
import type {SignalPlotMark, SignalTick} from "../../src/charts/signal-types.js";
const close = (a: number, b: number) => assert(Math.abs(a - b) < 1e-5, a + " ≠ " + b);
test("line readings include tangencies, three roots on a single cubic and collinear segment ends", () => {
  const parabola = cubicSegment({x: 0, y: 0, out: {x: 1, y: 4}}, {x: 3, y: 0, in: {x: -1, y: 4}});
  const touch = lineIntersections(parabola, "y", 3);
  assert.equal(touch.length, 1);
  close(touch[0].x, 1.5);
  assert.equal(lineIntersections(parabola, "y", 3.1).length, 0);
  assert.equal(lineIntersections(parabola, "y", 2.99).length, 2);
  const s = cubicSegment({x: 0, y: -1, out: {x: 1, y: 4}}, {x: 3, y: 1, in: {x: -1, y: -4}});
  const hits = lineIntersections(s, "y", 0);
  assert.equal(hits.length, 3);
  for (const p of hits) close(p.y, 0);
  const line = cubicSegment({x: 1, y: 5}, {x: 1, y: 0});
  assert.equal(lineIntersections(line, "x", 1).length, 2);
  assert.deepEqual(lineIntersections(line, "x", 1.01), []);
  close(lineIntersections(line, "y", 2.5)[0].x, 1);
});
function sample(): SignalPlotMark {
  return {
    type: "signalPlot",
    x: 40,
    y: 210,
    fontSize: 14,
    xAxis: {max: 10, unit: 22},
    yAxis: {max: 10, unit: 18},
    series: [
      {
        kind: "curve",
        id: "A",
        knots: [
          {x: 0, y: 2},
          {x: 5, y: 4},
          {x: 10, y: 8},
        ],
      },
      {
        kind: "curve",
        id: "B",
        knots: [
          {x: 0, y: 9},
          {x: 10, y: 5},
        ],
      },
      {
        kind: "curve",
        id: "G",
        knots: [
          {x: 0, y: 2},
          {x: 3, y: 5},
          {x: 8, y: 1, breakBefore: true},
          {x: 9, y: 2},
        ],
      },
      {
        kind: "curve",
        id: "points",
        markersOnly: true,
        dot: 2,
        knots: [
          {x: 2, y: 5},
          {x: 5, y: 8},
          {x: 10, y: 1},
        ],
      },
    ],
  };
}
test("a tick samples curves in order without crossing a gap, connecting markers, or counting a shared knot twice", async () => {
  const m = sample(),
    original = structuredClone(m);
  const {next, key} = addReading(m, "xAxis");
  assert.deepEqual(m, original);
  assert.equal(key, "ticks:xAxis:0");
  const tick = next.xAxis.ticks![0];
  assert.equal(readingLabel(tick)?.text, "5");
  const style = tick.reading!;
  style.project = true;
  style.markers = [{text: "A({x}, {y})"}, {text: "B"}];
  style.labels = [{text: "{y}"}, {text: "B({x}, {y})"}];
  const r = signalLayout(next).readings.get(tick)!;
  assert.equal(r.hits.length, 2);
  assert.deepEqual(
    r.hits.map((q) => q.label?.text),
    ["4", "B(5, 7)"],
  );
  assert.deepEqual(r.hits[0].other, {x: 0, y: -72});
  close(r.from.y, -126);
  close(r.to.y, 0);
  const svg = await renderSVG(
    compileFigure(assertFigureSchema({figureVersion: 1, page: {width: 300, height: 248}, marks: [next]})),
  );
  assert(!/NaN|Infinity|\{[xy]\}|\{value\}/.test(svg));
  style.nearest = true;
  assert.equal(signalLayout(next).readings.get(tick)!.hits.length, 1);
  style.series = "B";
  tick.at = 7.5;
  const hit = signalLayout(next).readings.get(tick)!.hits[0];
  assert.equal(hit.series.id, "B");
  close(hit.value.y, 6);
  assert.equal(hit.label?.text, "6");
  assert.equal(hit.marker?.text, "A(7.5, 6)");
  assert.equal(readingLabel(tick)?.text, "7.5");
  assert.equal(removeSignalPart(next, "series:B").xAxis.ticks![0].reading, undefined);
});
test("auxiliary axes read their own units, retaining the axis projection even on a reversed frame", () => {
  const m = sample();
  m.frame = true;
  m.xAxis.reverse = true;
  const tick: SignalTick = {at: 20, reading: {series: "B", project: true}};
  m.aux = [{id: "right", axis: "y", min: -50, max: 50, farSide: true, ticks: [tick]}];
  const b = m.series[1];
  if (b.kind !== "curve") throw Error();
  b.yScale = "right";
  b.knots = [
    {x: 0, y: 40},
    {x: 10, y: 0},
  ];
  const {hits} = signalLayout(m).readings.get(tick)!;
  assert.equal(hits.length, 1);
  close(hits[0].value.x, 5);
  close(hits[0].value.y, 20);
  close(hits[0].point.x, -110);
  close(hits[0].point.y, -126);
  close(hits[0].other.y, 0);
});
test("a bare arrowhead keeps the printed scale, labels and live reading", async () => {
  const m = sample();
  m.xAxis.strokeWidth = 0;
  m.xAxis.ticks = [{at: 5, label: {text: "100"}, reading: {series: "A", project: true}}];
  const spec = assertFigureSchema({figureVersion: 1, page: {width: 300, height: 248}, marks: [m]});
  const svg = await renderSVG(compileFigure(spec));
  assert.match(svg, /100<\/(?:tspan|text)>/);
  assert.match(svg, /M220,0L/);
  assert.equal(signalLayout(m).readings.get(m.xAxis.ticks[0])?.hits.length, 1);
  m.xAxis.strokeWidth = -1;
  assert.throws(() => assertFigureSchema({figureVersion: 1, marks: [m]}));
});
