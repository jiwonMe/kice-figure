import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import type {SignalPlotMark} from "../../src/charts/signal-types.js";
import {signalLayout} from "../../src/charts/signal-geometry.js";
import {insideWindow} from "../../src/charts/signal-window.js";
import {addSignalInset, dragWindow} from "../../src/charts/signal-window-edit.js";
import {signalPart, removeSignalPart} from "../../src/charts/signal-edit.js";
import {selectedPlotPoints} from "../../src/charts/plot-points.js";
import {layerResize} from "../../src/workspace/layer-resize.js";

const plot = (): SignalPlotMark =>
  JSON.parse(readFileSync("examples/reference/2027-CSAT-hangukji-Q15-F01.figure.json", "utf8")).marks[0];
const figure = (m: SignalPlotMark) => ({figureVersion: 1 as const, page: {width: 760, height: 538}, marks: [m]});
const render = (m: SignalPlotMark) => renderSVG(compileFigure(assertFigureSchema(figure(m))));
function near(a: number, b: number) {
  assert(Math.abs(a - b) < 1e-5, a + " ≠ " + b);
}
test("magnified rainfall observations share a single source and keep ink widths independent of magnification", async () => {
  const m = plot(),
    p = signalLayout(m),
    w = p.insets[0];
  assert.equal(p.traces.length, 4);
  const samples = p.traces.map((t) => t.points.filter((q) => insideWindow(q.point, w.source)));
  assert(p.traces.every((t) => t.points.length === 12));
  assert.deepEqual(
    samples.map((q) => q.length),
    [1, 2, 2, 2],
  );
  assert(!w.v.hideAxes && w.connector);
  const svg = await render(m);
  assert(svg.includes('<path d="M92.08,-152.68h90.31v136.43h-90.31Z"'));
  assert(!/NaN|Infinity|<image/.test(svg));
  const enlarged = svg.slice(svg.indexOf("translate(92.08,-152.68)"));
  assert(enlarged.includes('stroke-width="2.44"'));
  assert(enlarged.includes('stroke-width="0.92"'));
  const t = m.series[0];
  assert(t.kind === "curve");
  const q = w.place(samples[0][0].point);
  t.knots[0].x += 5;
  const changed = signalLayout(m);
  const r = changed.insets[0].place(changed.traces[0].points[0].point);
  near(r.x - q.x, 5 * w.kx * m.xAxis.unit);
  near(r.y, q.y);
  assert.notEqual((await render(m)).split("translate(92.08,-152.68)")[1], enlarged);
});
test("a data window preserves reversed axes, auxiliary units, disconnected curves and tangent vectors", async () => {
  const m = plot(),
    s = m.series[2];
  assert(s.kind === "curve");
  s.knots[0].out = {x: 5, y: 1};
  s.knots[2].breakBefore = true;
  m.aux = [{axis: "x", id: "km", max: 2}];
  s.xScale = "km";
  for (const q of s.knots) q.x /= 1000;
  s.knots[0].out.x /= 1000;
  for (const reverse of [true, false]) {
    m.xAxis.reverse = reverse;
    m.yAxis.reverse = reverse;
    m.aux[0].reverse = reverse;
    const p = signalLayout(m),
      w = p.insets[0],
      t = p.traces[2];
    const corner = w.local(p.project(0, w.v.yMax));
    near(corner.x, reverse ? w.v.width : 0);
    near(corner.y, reverse ? w.v.height : 0);
    assert.equal(t.branches.length, 2);
    const a = w.knot(t.knots[0]);
    near(a.out!.x, w.kx * t.knots[0].out!.x);
    near(a.out!.y, w.ky * t.knots[0].out!.y);
    assert(!/NaN|Infinity/.test(await render(m)));
  }
});
test("resize changes the paper window and symbols but never the observation domain", () => {
  const m = plot(),
    v = m.insets![0];
  const a = {x: 0, y: 0, w: 506, h: 447};
  const resize = layerResize(figure(m), ["0"], new Map([["0", a]]))!;
  const [[, next]] = resize.apply({...a, w: 1012, h: 894});
  const n = next as SignalPlotMark,
    u = n.insets![0];
  for (const k of ["width", "height", "x", "y", "bend", "strokeWidth"] as const) near(u[k]!, 2 * v[k]!);
  for (const k of ["xMin", "xMax", "yMin", "yMax"] as const) near(u[k], v[k]);
  const s = n.series[2];
  assert(s.kind === "curve");
  near(s.markerWidth!, 1.84);
  assert.equal(signalLayout(n).insets[0].kx, signalLayout(m).insets[0].kx);
});
test("reject out-of-order or empty plot windows and unknown symbols before export", () => {
  const m = plot(),
    v = m.insets![0];
  v.xMax = v.xMin;
  assert.throws(() => signalLayout(m), /확대/);
  v.xMax = 5;
  v.height = 0;
  assert.throws(() => assertFigureSchema(figure(m)));
  v.height = 5;
  Object.assign(m.series[0], {marker: "imaginary"});
  assert.throws(() => assertFigureSchema(figure(m)));
});

test("author a window for the current selection and edit its two rectangles independently", () => {
  const m = plot();
  delete m.insets;
  const picked = selectedPlotPoints(m, ["knots:라:0", "knots:가:0", "knots:나:0"])!;
  const next = addSignalInset(m, picked.positions),
    layout = signalLayout(next),
    w = layout.insets[0];
  assert.equal(next.series, m.series);
  assert(picked.positions.every((q) => insideWindow(q, w.source)));
  assert.equal(signalPart(next, "insets:0")?.kind, "insets");
  const scale = dragWindow(layout, w, {source: false, horizontal: -1, vertical: -1}, -14, -2, true);
  near(scale.x + scale.width, w.v.x + w.v.width);
  near(scale.y + scale.height, w.v.y + w.v.height);
  near(scale.width / scale.height, w.v.width / w.v.height);
  assert.equal(scale.xMin, w.v.xMin);
  const crop = dragWindow(layout, w, {source: true, horizontal: 0, vertical: 0}, -2, 12, true);
  near(crop.xMin, w.v.xMin);
  near(crop.yMax, w.v.yMax + 12 / layout.uy);
  assert.equal(crop.width, w.v.width);
  const dropped = removeSignalPart(next, "insets:0");
  assert.equal(dropped.insets?.length, 0);
  assert.deepEqual(dropped.series, m.series);
  const auto = addSignalInset(m),
    a = signalLayout(auto).insets[0];
  assert(picked.positions.every((q) => insideWindow(q, a.source)));
  let many = m;
  for (let i = 0; i < 9; i++) many = addSignalInset(many);
  assert.equal(many.insets?.length, 8);
});
