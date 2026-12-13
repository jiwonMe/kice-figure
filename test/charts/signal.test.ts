import assert from "node:assert/strict";
import test from "node:test";
import {signalLayout, waveGeometry} from "../../src/charts/signal-geometry.js";
import {
  makeSignalPlot,
  freezeWave,
  removeSignalPart,
  sampleSheet,
  splitTrace,
  waveSheet,
  addTrace,
  signalPart,
} from "../../src/charts/signal-edit.js";
import {compileFigure, renderSVG, assertFigureSchema} from "../../src/index.js";
import type {SampleTrace, PeriodicTrace, SignalPlotMark} from "../../src/charts/signal-types.js";
import {cubicSegment} from "../../src/graphics/cubic.js";

const wave: PeriodicTrace = {id: "P", kind: "wave", start: 1, end: 9, period: 4, crest: 2, amplitude: 2, offset: -1};
const curve: SampleTrace = {
  kind: "curve",
  id: "Q",
  knots: [
    {x: 0, y: 1, out: {x: 1, y: 2}},
    {x: 3, y: 4, in: {x: -1, y: 0}, dot: 4, label: {text: "A", dx: 4}},
    {x: 3, y: 0, breakBefore: true, breakDash: [3, 2]},
    {x: 5, y: -1, xGuide: {}, yGuide: {to: 1}},
  ],
};
const m: SignalPlotMark = {...makeSignalPlot(250, 160), series: [wave, curve]};
const doc = (mark: unknown) => ({figureVersion: 1, marks: [mark]});
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-7, a + " ≠ " + b);

test("data coordinates, tick labels, projections, bands and reversed frame edges share one transform", () => {
  const frame = {
    ...m,
    frame: true,
    xAxis: {min: 0, max: 5, unit: 42, reverse: true, ticks: [{at: 3}]},
    yAxis: {min: -1, max: 6, unit: 22, reverse: true},
    bands: [{axis: "x" as const, start: 2, end: 3}],
  };
  const {map, invert, rect, axes, traces, bands, origin} = signalLayout(frame);
  assert.deepEqual(invert(map({x: 2.5, y: 1.3})), {x: 2.5, y: 1.3});
  assert.deepEqual(origin, {x: -210, y: 132});
  assert.equal(rect.width, 210);
  assert.equal(rect.height, 154);
  assert.deepEqual(axes[0].ticks[0].point, {x: -126, y: 132});
  assert.equal(bands[0].x, -126);
  assert.equal(bands[0].width, 42);
  assert.deepEqual(traces[1].points[3].footX, {x: -210, y: 132});
  assert.deepEqual(traces[1].points[3].footY, {x: -42, y: -22});
  assert.equal(traces[1].branches.length, 2);
  assert.equal(traces[1].segments[1], undefined);
  assert.throws(() => signalLayout({...frame, bands: [{axis: "x", start: 5, end: 4}]}), /range/);
  assert.throws(() => signalLayout({...frame, series: [curve, curve]}), /Duplicate/);
});

test("wave phase and analytic slopes survive decay, pulse repetition and rectification", () => {
  const w = waveGeometry(wave);
  near(w.value(1), -1);
  near(w.value(2), 1);
  near(w.value(4), -3);
  near(w.slope(1), Math.PI);
  const q = waveGeometry({...wave, waveform: "rectified"});
  near(q.value(4), -1);
  near(q.value(6), 1);
  const corner = q.knots.find((k) => k.x === 4)!;
  assert.equal(corner.smooth, false);
  assert.ok(corner.in!.y > 0 && corner.out!.y > 0);
  for (const waveform of ["pulse", "cosine", "rectified"] as const) {
    const {value, slope} = waveGeometry({...wave, waveform, decay: 0.12, taper: true});
    near(value(1), -1);
    near(value(9), -1);
    for (const x of [1.8, 5.11, 7.3]) near((value(x + 1e-6) - value(x - 1e-6)) / 2e-6, slope(x));
  }
  assert.throws(() => waveGeometry({...wave, period: 0}), /period/);
  assert.throws(() => waveGeometry({...wave, period: 0.0001}), /Too many/);
  assert.throws(() => waveGeometry({...wave, decay: 6}), /steep/);
});

test("probes follow the wave, keep their labels and projections in a free curve and can be removed separately", async () => {
  const s: PeriodicTrace = {
    ...wave,
    taper: true,
    probes: [
      {at: 0.427, dot: 3, label: {text: "P"}, xGuide: {label: {text: "*t*_0"}}},
      {at: 0.25, yGuide: {}},
      {at: 1, label: {text: "Q"}},
    ],
  };
  const f = {...m, series: [s]};
  const {probes, value} = waveGeometry(s);
  near(probes[0].x, 1 + 0.427 * 8);
  near(probes[0].y, value(probes[0].x));
  const converted = freezeWave(s);
  assert.ok(!("taper" in converted || "probes" in converted));
  const point = converted.knots.find((k) => k.label?.text === "P")!;
  assert.equal(point.xGuide?.label?.text, "*t*_0");
  near(point.x, probes[0].x);
  near(point.y, probes[0].y);
  assert.equal(converted.knots.at(-1)?.label?.text, "Q");
  assertFigureSchema(doc({...m, series: [converted]}));
  assert.equal(signalPart(f, "probes:P:0")?.kind, "probes");
  assert.equal((removeSignalPart(f, "probes:P:1").series[0] as PeriodicTrace).probes!.length, 2);
  assert.equal(s.probes!.length, 3);
  const svg = await renderSVG(compileFigure(assertFigureSchema(doc(f))));
  assert.match(svg, />P</);
  assert.doesNotMatch(svg, /NaN|Infinity/);
  assert.throws(() => assertFigureSchema(doc({...f, series: [{...s, probes: [{at: 1.2}]}]})));
});

test("subdivision, deletion and spreadsheet edits keep discontinuities and metadata", () => {
  const result = splitTrace(curve, 0, 0.37);
  const [a, b, c] = result.knots;
  const orig = cubicSegment(curve.knots[0], curve.knots[1]);
  for (let i = 0; i <= 20; i++) {
    const t = i / 20,
      p = orig.at(t);
    const q = t < 0.37 ? cubicSegment(a, b).at(t / 0.37) : cubicSegment(b, c).at((t - 0.37) / 0.63);
    near(p.x, q.x);
    near(p.y, q.y);
  }
  assert.throws(() => splitTrace(curve, 1), /discontinuity/);
  const sheet = sampleSheet(curve, ["points"]);
  const removed = sheet.removeRow!(2)[0][1] as SampleTrace["knots"];
  assert.deepEqual(removed, (removeSignalPart(m, "knots:Q:2").series[1] as SampleTrace).knots);
  assert.deepEqual(removed[2].breakDash, [3, 2]);
  const next = sheet.write({row: 1, col: 1}, [["2", "3", "B", "4", "0"]])[0][1] as SampleTrace["knots"];
  assert.deepEqual(next[1].label, {text: "B", dx: 4});
  assert.deepEqual(next[1].in, curve.knots[1].in);
  assert.throws(() => sheet.write({row: 4, col: 1}, [["6"]]), /X/);
  assert.throws(
    () =>
      sheet.write({row: 2, col: 1}, [
        ["2", "3"],
        ["5", "bad"],
      ]),
    /C4/,
  );
  assert.equal(curve.knots[2].x, 3);
  assert.equal((sheet.write({row: 4, col: 1}, [["6", "3"]])[0][1] as unknown[]).length, 5);
  const waves = waveSheet(wave, ["wave"]);
  assert.throws(() => waves.write({row: 0, col: 3}, [["-1"]]), /period/);
  assert.equal((waves.write({row: 0, col: 4}, [["2.5"]])[0][1] as PeriodicTrace).amplitude, 2.5);
  const added = addTrace(m, "wave");
  assert.equal(signalPart(added.next, added.key)?.i, 2);
});
