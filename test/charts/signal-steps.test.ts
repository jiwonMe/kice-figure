import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {signalLayout} from "../../src/charts/signal-geometry.js";
import {makeStepPlot, removeStep, splitStep, stepGeometry, stepSheet} from "../../src/charts/signal-steps.js";
import type {StepTrace} from "../../src/charts/signal-types.js";

const s: StepTrace = {
  kind: "steps",
  id: "I",
  start: -1,
  projectStart: true,
  intervals: [
    {end: 0, value: 2},
    {end: 2, value: -3, join: "jump"},
    {end: 4, startValue: -1, value: 3, project: true, tick: {text: "t", dx: 7}, label: {text: "ramp"}},
  ],
};
test("step projections span both signs without overprinting and jumps cover just the change", () => {
  const {
    intervals: [p, q, r],
  } = stepGeometry(s);
  assert.ok(p.a.xGuide);
  assert.equal(p.b.xGuide, undefined);
  assert.equal(q.a.xGuide?.to, 2);
  assert.equal(q.b.xGuide?.to, -1);
  assert.equal(r.b.xGuide?.to, 0);
  assert.ok(r.b.yGuide);
  const shape = stepGeometry(
    {
      ...s,
      intervals: [
        {end: 1, value: 1},
        {end: 2, value: 3},
      ],
    },
    0.5,
  );
  assert.equal(shape.intervals[1].a.xGuide?.to, 0.5);
  assert.equal(shape.intervals[0].b.xGuide, undefined);
  assert.equal(stepGeometry({...s, join: "solid"}).knots.at(-1)?.y, 0);
  assert.throws(() => stepGeometry({...s, intervals: []}));
  assert.throws(() => stepGeometry({...s, start: 0}), RangeError);
});
test("splitting a ramp preserves its slope, tick, and projection, keeping the input unchanged", () => {
  const split = splitStep(s, 2),
    [, , a, b] = split.intervals;
  assert.equal(a.end, 3);
  assert.equal(a.startValue, -1);
  assert.equal(a.value, 1);
  assert.equal(b.startValue, 1);
  assert.equal(b.value, 3);
  assert.equal(a.tick, undefined);
  assert.equal(b.tick?.dx, 7);
  assert.equal(b.label?.text, "ramp");
  assert.equal(b.project, true);
  const merged = removeStep(split, 3);
  assert.equal(merged.intervals[2].end, 4);
  assert.equal(merged.intervals[2].tick?.text, "t");
  assert.equal(s.intervals.length, 3);
  assert.equal(s.intervals[2].startValue, -1);
  assert.equal(removeStep({...s, intervals: [a]}, 0).intervals.length, 1);
});
test("pasting multiple intervals validates shared boundaries, missing cells and non-increasing ends atomically", () => {
  const sheet = stepSheet(s, ["curve"]);
  const start = {row: 1, col: 0};
  const result = sheet.write(start, [
    ["0", "2.5", "8"],
    ["2.5", "5", "3", "", "u"],
    ["5", "6", "1"],
  ])[0][1] as StepTrace;
  assert.equal(result.intervals.length, 4);
  assert.deepEqual(result.intervals[2].tick, {text: "u", dx: 7});
  assert.equal(result.intervals[2].startValue, undefined);
  assert.equal(result.intervals[1].join, "jump");
  assert.equal(sheet.rows[1][0]?.locked, true);
  assert.throws(
    () =>
      sheet.write(start, [
        ["0", "2.5"],
        ["2", "4"],
      ]),
    /A3/,
  );
  assert.throws(() => sheet.write({row: 3, col: 1}, [["5"]]));
  assert.throws(() => sheet.write(start, [["0", "0"]]), RangeError);
  assert.throws(() => sheet.write(start, [["0", "2", "-"]]), /C2/);
  assert.equal(s.intervals[1].end, 2);
});
test("dashed spans and labels render on a mirrored frame with a nonzero baseline", async () => {
  const mark = makeStepPlot(70, 90);
  mark.frame = true;
  mark.xAxis.farSide = true;
  mark.yAxis.reverse = true;
  mark.series = [
    {
      ...s,
      guideDash: [7, 4],
      fill: "#eee",
      intervals: [s.intervals[0], {...s.intervals[1], dashed: true}, s.intervals[2]],
    },
  ];
  const {
    traces: [{points, segments}],
    y0,
  } = signalLayout(mark);
  assert.equal(y0, mark.yAxis.min);
  assert.equal(segments[2], undefined);
  assert.deepEqual(points[3].knot.breakDash, [7, 4]);
  const figure = assertFigureSchema({figureVersion: 1, marks: [mark]});
  const svg = await renderSVG(compileFigure(figure));
  assert.match(svg, /stroke-dasharray="7[ ,]4"/);
  assert.match(svg, />ramp</);
  assert.doesNotMatch(svg, /NaN|Infinity/);
});
