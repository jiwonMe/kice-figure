import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {describeProfile, readElevation, sampleElevation} from "../../src/charts/elevation/data.js";
import {
  fitElevation,
  makeElevationProfile,
  profileInk,
  replaceProfile,
  tintProfile,
} from "../../src/charts/elevation/profile.js";
import {arrangePlotLabels} from "../../src/charts/plot-label-layout.js";
import {signalHighlight} from "../../src/charts/signal-highlight.js";
import {signalLayout} from "../../src/charts/signal-geometry.js";
import {addSignalInset} from "../../src/charts/signal-window-edit.js";
import type {SampleTrace, SignalPlotMark} from "../../src/charts/signal-types.js";
import {layerResize} from "../../src/workspace/layer-resize.js";

const chart = () => makeElevationProfile(377, 228, 1, sampleElevation(), "ocean", true);
const trace = (m: SignalPlotMark) => m.series[0] as SampleTrace;
const figure = (m: SignalPlotMark) => ({figureVersion: 1 as const, page: {width: 760, height: 480}, marks: [m]});
const render = (m: SignalPlotMark) => renderSVG(compileFigure(assertFigureSchema(figure(m))));
const near = (a: number, b: number) => assert(Math.abs(a - b) < 1e-5, a + " ≠ " + b);

test("distance and elevation input preserves Unicode negatives and rejects missing or out of order measurements", () => {
  assert.deepEqual(readElevation("거리(km)\t고도 (m)\n0\t1,000\n1,500\t−4,100", 20), [
    {x: 0, y: 1000},
    {x: 1500, y: -4100},
  ]);
  assert.deepEqual(readElevation("0,30\n1.75,-40\n2.5,100", 70), [
    {x: 0, y: 30},
    {x: 1.75, y: -40},
    {x: 2.5, y: 100},
  ]);
  assert.deepEqual(readElevation("고도\r\n210\r\n−50\r\n20\n", 52), [
    {x: 0, y: 210},
    {x: 26, y: -50},
    {x: 52, y: 20},
  ]);
  assert.deepEqual(readElevation("0 1\n85 10", 4), [
    {x: 0, y: 1},
    {x: 85, y: 10},
  ]);
  for (const bad of ["", "0,22", "1,20\n2,55", "0\t12\n3\t\n6\t1", "0,12\n8,120\n5,260", "0,2\n0,3", "3\n4\n?"])
    assert.throws(() => readElevation(bad, 5));
  assert.throws(() => readElevation("3\n4", 0));
});

test("refitting a profile keeps the upper left corner and printed size while adapting ground fill and endpoints", async () => {
  const m = chart(),
    r = signalLayout(m).rect;
  const s = trace(m);
  s.knots[1].label = {text: "A", dy: 35};
  const points = readElevation("0,4\n240,9000\n300,-200\n450,-60", 0);
  const q = replaceProfile(m, 0, points, "land", false);
  const b = signalLayout(q).rect;
  near(r.y + m.y, b.y + q.y);
  near(r.x + m.x, b.x + q.x);
  near(r.width, b.width);
  near(r.height, b.height);
  assert.equal(q.xAxis.max, 450);
  assert(q.yAxis.max >= 9000);
  assert.equal(trace(q).baseline, q.yAxis.min);
  assert.equal(trace(q).knots[1].label?.text, "A");
  assert.equal(trace(q).knots[0].dotFill, "white");
  assert.equal(s.knots[0].dotFill, "black");
  assert.equal(profileInk(tintProfile(s, "outline", 0)), "outline");
  assert.equal(describeProfile(points).low, 2);
  assert.equal(describeProfile(points).high, 1);
  for (const y of [-20, 0, 12.5]) {
    const flat = fitElevation(
      makeElevationProfile(300, 200, 1, [
        {x: 0, y},
        {x: 0.2, y},
      ]),
    );
    assert(!/NaN|Infinity|undefined/.test(await render(flat)));
  }
});

test("water clips at zero on either orientation, including curved crossings inside a magnifier", async () => {
  const m = chart(),
    s = trace(m);
  s.knots[1].in = {x: -110, y: -2100};
  assert.equal(s.fillSide, "below");
  assert.equal(s.baseline, 0);
  for (const reverse of [false, true]) {
    m.yAxis.reverse = reverse;
    for (const side of ["below", "above"] as const) {
      s.fillSide = side;
      const {rect} = signalLayout(m);
      const svg = await render(m);
      const down = (side === "below") !== reverse;
      const a = down ? 0 : rect.y,
        b = down ? rect.y + rect.height : 0;
      assert(svg.includes("M0," + a + "h" + rect.width + "V" + b + "h" + -rect.width + "Z"));
      const inset = await render(addSignalInset(m));
      assert(inset.includes("clip-path") && !/NaN|Infinity|undefined/.test(inset));
    }
  }
  delete s.fillSide;
  assert(!(await render(m)).includes("<clipPath"));
});

test("a rotated spotlight intersects its perimeter and follows the point without relocating unrelated labels", async () => {
  const m = chart(),
    s = trace(m);
  const h = {rx: 24, ry: 10, angle: 90, dx: 1, dy: 3, dash: [4, 2], arrow: true};
  const u = signalHighlight({x: 2, y: 8}, h);
  assert.deepEqual(u.center, {x: 3, y: 11});
  assert.equal(u.edge(u.center), undefined);
  near(u.edge({x: 3, y: 160})!.y, 35);
  near(u.edge({x: 93, y: 11})!.x, 13);
  const j = 9;
  s.knots[j].highlight = h;
  s.knots[j].label = {text: "{y}", dx: 0, dy: 0, leader: true};
  s.knots[1].label = {text: "A", dx: 0, dy: 0};
  const q = arrangePlotLabels(m, {i: 0, j});
  assert.deepEqual(trace(q).knots[1].label, s.knots[1].label);
  const label = trace(q).knots[j].label!;
  assert(Math.hypot(label.dx!, label.dy!) > 19);
  const svg = await render(q);
  assert(svg.includes('stroke-dasharray="4,2"') && !/NaN|Infinity/.test(svg));
  const a = {x: 0, y: 0, w: 480, h: 330};
  const [[, resized]] = layerResize(figure(q), ["0"], new Map([["0", a]]))!.apply({...a, w: 960, h: 660});
  const k = trace(resized as SignalPlotMark).knots[j];
  near(k.highlight!.rx, 48);
  near(k.highlight!.ry, 20);
  assert.deepEqual(k.highlight!.dash, [8, 4]);
  assert.equal(k.highlight!.angle, 90);
  assert.equal(k.x, s.knots[j].x);
  assert.equal(k.y, s.knots[j].y);
  assert.throws(() => assertFigureSchema(figure({...q, series: [{...s, fillSide: "oops" as "above"}]})));
});
