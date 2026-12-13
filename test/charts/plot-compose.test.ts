import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure} from "../../src/index.js";
import {axesDraft, addPlotSeries, chartDefaults, plotKnots, plotSnap, readCoordinates} from "../../src/charts/plot-compose.js";
import {selectedPlotPoints, pointName} from "../../src/charts/plot-points.js";
import {signalAxes} from "../../src/charts/signal-scales.js";
import {signalLayout} from "../../src/charts/signal-geometry.js";
import {appendSample, removeSignalPart, sampleSheet} from "../../src/charts/signal-edit.js";
import {cubicSegment} from "../../src/graphics/cubic.js";
import type {SampleTrace, SignalPlotMark} from "../../src/charts/signal-types.js";
const ink = {dot: false, dashed: false, stroke: "#000", width: 1.5, radius: 3};
const validate = (m: SignalPlotMark) => compileFigure(assertFigureSchema({figureVersion: 1, marks: [m]}));
test("empty graph tools preserve the full rectangle, tick spacing and grid in all directions", () => {
  for (const tool of ["plotAxes", "plotPlane", "plotFrame"] as const) {
    const m = axesDraft(tool, 420, 240, -400, -180, 18, 1, {...chartDefaults, grid: true, maxY: 6, divisions: 8});
    const {rect} = signalLayout(m);
    assert.deepEqual([m.x + rect.x, m.y + rect.y, rect.width, rect.height], [20, 60, 400, 180]);
    assert.equal(m.xAxis.min, tool === "plotPlane" ? -10 : 0);
    assert.equal(m.frame, tool === "plotFrame");
    assert.deepEqual(
      m.grid?.rows,
      m.yAxis.ticks?.map((k) => k.at).filter((t) => t < 6 && t !== m.yAxis.min),
    );
    assert.equal(m.series.length, 0);
    validate(m);
  }
  const tiny = axesDraft("plotFrame", 100, 100, 80, 55, 17, 1, {
    ...chartDefaults,
    grid: true,
    maxX: 10000,
    divisions: 20,
  });
  assert.equal(tiny.xAxis.ticks?.length, 20);
  assert(tiny.xAxis.ticks!.filter((t) => t.label).length < 5);
  validate(tiny);
});
test("plot snapping uses screen distance and supports free, locked and reversed axes", () => {
  const m = axesDraft("plotPlane", 50, 50, 400, 160, 16, 2);
  m.xAxis.reverse = m.yAxis.reverse = true;
  const view = signalAxes(m).view();
  const p = view.project(3.2, 7.5);
  assert.deepEqual(plotSnap(m, p, 1, false, false), {x: 3, y: 8});
  assert.deepEqual(plotSnap(m, p, 2, false, false), {x: 3.2, y: 7.5});
  assert.deepEqual(plotSnap(m, p, 1, true, true, {x: 2, y: 7}), {x: 3.2, y: 7});
  assert.deepEqual(plotSnap(m, p, 1, true, true, {x: 3, y: -2}), {x: 3, y: 7.5});
});
test("a smooth curve passes through its samples and does not overshoot monotone intervals", () => {
  const data = readCoordinates("X\tY\n−4 -5\n1.02 28\n1.03 30\n3 30\n5,7\n9;21\n10 4e1");
  for (const points of [data, [...data].reverse()]) {
    const knots = plotKnots(points, "smooth");
    assert.deepEqual(
      knots.map(({x, y}) => ({x, y})),
      points,
    );
    for (let i = 1; i < knots.length; i++) {
      const a = knots[i - 1],
        b = knots[i],
        segment = cubicSegment(a, b);
      for (let j = 0; j <= 100; j++) {
        const {y} = segment.at(j / 100);
        assert(y >= Math.min(a.y, b.y) - 1e-6 && y <= Math.max(a.y, b.y) + 1e-6);
      }
    }
  }
  const free = plotKnots(
    [
      {x: 2, y: 0},
      {x: 2, y: 3},
      {x: 0, y: 1},
    ],
    "smooth",
  );
  assert(free[1].smooth);
  assert.throws(() => readCoordinates("x y\n3 1.2\n1e-5 n"), /3행/);
  assert.throws(() => readCoordinates(" "), /두 열/);
});
test("single plotted points can be rendered, extended in the sheet and removed as a series", () => {
  const m = axesDraft("plotAxes", 150, 120, 0, 0, 20, 1.2);
  const sample = [{x: 2, y: 3}];
  assert.throws(() => addPlotSeries(m, sample, "smooth", ink));
  const {mark, part} = addPlotSeries(m, sample, "points", ink),
    s = mark.series[0] as SampleTrace;
  validate(mark);
  assert.equal(s.dot, ink.radius);
  assert.equal(signalLayout(mark).traces[0].label.x, 2 * m.xAxis.unit);
  assert.equal(part, "series:S1");
  assert.equal(s.markersOnly, true);
  assert.deepEqual(appendSample(s).knots, [...sample, {x: 3, y: 3}]);
  assert.deepEqual(sampleSheet(s, []).removeRow!(0), []);
  const p = addPlotSeries(mark, [...sample, {x: 4, y: 2}], "points", ink);
  const only = removeSignalPart(p.mark, "knots:S2:1");
  validate(only);
  assert.equal((only.series[1] as SampleTrace).knots.length, 1);
  assert.deepEqual(removeSignalPart(mark, part), m);
  assert.equal(m.series.length, 0);
  assert.throws(() => validate({...mark, series: [{...s, markersOnly: false}]}));
});

test("live point and projection captions keep their templates when the coordinate changes", () => {
  const m = axesDraft("plotAxes", 25, 25, 400, 180, 20, 1.08, {
    ...chartDefaults,
    axisTitles: false,
    showZero: false,
    ticks: false,
  });
  assert.equal(m.xAxis.title, undefined);
  assert.equal(m.origin, undefined);
  assert.deepEqual(m.yAxis.ticks, []);
  const {mark} = addPlotSeries(
    m,
    [
      {x: 8, y: 3},
      {x: 5.2, y: 8},
      {x: 5, y: 7.5},
    ],
    "points",
    {...ink, names: "coords", xGuide: true, yGuide: true, axisValues: true},
  );
  validate(mark);
  const [k] = (mark.series[0] as SampleTrace).knots;
  k.y = 5;
  const {point, knot, footX, footY} = signalLayout(mark).traces[0].points[0];
  assert.equal(knot.label?.text, "(8, 5)");
  assert.equal(knot.yGuide?.label?.text, "5");
  assert.equal(k.label?.text, "({x}, {y})");
  assert.equal(k.yGuide?.label?.text, "{y}");
  assert.equal(point.y, footY.y);
  assert.equal(point.x, footX.x);
  assert.equal(pointName("letters", 26, k), "AA");
  assert.equal(pointName("korean", 2, k), "(다)");
});
test("changing a point selection honors manual labels, guide offsets and unselected series", () => {
  const m = axesDraft("plotAxes", 0, 0, 400, 210, 20, 1);
  const {mark} = addPlotSeries(
    m,
    [
      {x: 1, y: 4},
      {x: 5, y: 9},
      {x: 7, y: 3},
    ],
    "smooth",
    {...ink, names: "letters", yGuide: true},
  );
  const [a, b, c] = (mark.series[0] as SampleTrace).knots;
  a.label!.dx = 44;
  b.xGuide = {label: {text: "*t*"}, dash: [9, 3], to: 4};
  const selection = selectedPlotPoints(mark, ["knots:S1:1", "knots:S1:0"])!;
  assert.equal(selection.count, 2);
  assert.equal(selection.xGuide, "mixed");
  const updated = selection.apply({xGuide: true, axisValues: true, names: "korean", dots: true});
  const qs = (updated.series[0] as SampleTrace).knots;
  assert.equal(qs[0].label?.dx, 44);
  assert.equal(qs[1].label?.text, "(나)");
  assert.deepEqual(qs[1].xGuide, b.xGuide);
  assert.equal(qs[0].yGuide?.label?.text, "{y}");
  assert.equal(qs[0].dot, 3);
  assert.equal(qs[2], c);
  assert.equal(a.xGuide, undefined);
  assert.equal(a.label!.text, "A");
  const group = selectedPlotPoints(updated, ["series:S1"])!;
  assert.equal(group.dots, "mixed");
  const result = group.apply({axisValues: false, names: "none"});
  assert.equal((result.series[0] as SampleTrace).knots[0].xGuide?.label, undefined);
  assert.equal((result.series[0] as SampleTrace).knots[1].xGuide?.label?.text, "*t*");
  assert.equal(selectedPlotPoints(mark, ["knots:S1:2", "xAxis"]), undefined);
  validate(result);
});
