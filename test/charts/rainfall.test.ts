import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {arrangePlotLabels} from "../../src/charts/plot-label-layout.js";
import {signalLayout} from "../../src/charts/signal-geometry.js";
import {
  makeRainPlot,
  monthlyRain,
  rainfallSheet,
  duplicateRainSite,
  rainSeries,
  moveMonth,
  expandRainAxes,
} from "../../src/charts/rainfall.js";
import type {SignalKnot, SignalPlotMark} from "../../src/charts/signal-types.js";
const at = {row: 0, col: 0};
const doc = (m: SignalPlotMark) => ({figureVersion: 1 as const, page: {width: 660, height: 353}, marks: [m]});
const near = (a: number, b: number) => assert(Math.abs(a - b) < 0.0001);
test("a validated editable rainfall preset is offered for the cumulative graph and uses one set of observations", async () => {
  const task = "누적 강수량과 기온 그래프에 1월 점을 확대해 줘";
  assert.equal(relatedPresets(task)[0], "rainPlot");
  const make = () => makeRainPlot(330, 176);
  const guide = operationGuide({
    doc: {figureVersion: 1, page: {width: 660, height: 353}, marks: []},
    presets: ["rainPlot"],
    task,
    scope: {},
    create: (k) => (k === "rainPlot" ? make() : undefined),
  });
  assert.match(guide, /rainPlot →/);
  assert.match(guide, /12 knots/);
  for (const k of [0.5, 1]) {
    const m = makeRainPlot(330, 176, k);
    const svg = await renderSVG(compileFigure(assertFigureSchema(doc(m))));
    assert(svg.includes("clipPath"));
    assert(!/NaN|Infinity/.test(svg));
    const l = signalLayout(m);
    assert(l.insets[0].target.y + l.insets[0].target.height < l.axes[0].spine);
    for (const s of rainSeries(m)) {
      const monthly = monthlyRain(s);
      assert(monthly.every((n) => n >= 0));
      assert.equal(
        monthly.reduce((a, b) => a + b),
        s.knots[11].x,
      );
    }
  }
});
test("a paste adds monthly precipitation once, keeps point annotations and rejects bad rows before updating", () => {
  const m = makeRainPlot(330, 176);
  const [a, b] = rainSeries(m);
  const sheet = rainfallSheet(m, ["marks", 0]);
  const paste = (matrix: string[][]) => sheet.write(at, matrix);
  const matrix = [
    ["월", "강수량", "기온"],
    ["1월", "0", "−3.1"],
    ["2월", "45.2", "6"],
    ["3월", "0.1", "8"],
  ];
  const changes = paste(matrix);
  assert.equal(changes.length, 1);
  assert.deepEqual(changes[0][0], ["marks", 0, "series", 0, "knots"]);
  const next = changes[0][1] as SignalKnot[];
  assert.deepEqual(
    next.slice(0, 3).map((p) => p.x),
    [0, 45.2, 45.3],
  );
  assert.equal(next[0].y, -3.1);
  assert.deepEqual(next[0].label, a.knots[0].label);
  assert.deepEqual(monthlyRain({...a, knots: next}).slice(3), monthlyRain(a).slice(3));
  assert.deepEqual(
    rainfallSheet(m, [], true).rows[1].map((v) => v?.value),
    [57, 1, 91, 5],
  );
  assert.throws(
    () =>
      paste([
        ["월", "기온", "강수량"],
        ["1월", "30", "30"],
      ]),
    /순서/,
  );
  assert.throws(
    () =>
      paste([
        ["월", "누적 강수량", "기온"],
        ["1월", "30", "30"],
      ]),
    /전환/,
  );
  assert.throws(() => paste([matrix[0], matrix[1], matrix[3]]), /2월/);
  assert.throws(
    () =>
      paste([
        ["월", "강수량", "기온"],
        ["foo", "12", "32"],
      ]),
    /1월/,
  );
  assert.throws(() => paste([["7", "30", "-1", "0"]]), /C1/);
  assert.throws(() => paste([["10", ""]]), /B1/);
  assert.throws(() => rainfallSheet(m, [], true).write({row: 1, col: 0}, [["14"]]), /줄어들/);
  assert.equal(a.knots[0].x, 26);
  assert.equal(b.knots[0].x, 42);
  assert.equal(moveMonth(m, a, 0, -16), 0);
  assert.equal(moveMonth(m, b, 1, 10), 42);
  assert.equal(moveMonth(m, a, 0, 500), 57);
  assert.equal(moveMonth({...m, dataView: undefined}, a, 0, 500), 500);
});
test("adding a station, expanding axes and arranging labels leave all observations and edited titles intact", () => {
  const original = makeRainPlot(330, 176),
    m = duplicateRainSite(original),
    sites = rainSeries(m);
  assert.equal(sites.length, 3);
  sites[2].knots[0].y = -22;
  sites[2].knots[11].x = 2731;
  assert.notEqual(sites[1].knots[0].y, -22);
  const b = signalLayout(m).rect;
  const fit = expandRainAxes(m);
  assert(fit.xAxis.max >= 2731 && fit.yAxis.min! <= -22);
  const a = signalLayout(fit).rect;
  near(m.x + b.x, fit.x + a.x);
  near(m.y + b.y, fit.y + a.y);
  near(a.width, b.width);
  near(a.height, b.height);
  const tidy = arrangePlotLabels(fit);
  const values = (m: SignalPlotMark) => rainSeries(m).map((s) => s.knots.map((q) => [q.x, q.y, q.label?.text]));
  assert.deepEqual(values(tidy), values(m));
  const [, q, p] = rainSeries(tidy);
  assert.notDeepEqual([p.label!.dx, p.label!.dy], [q.label!.dx, q.label!.dy]);
  assert(compileFigure(assertFigureSchema(doc(tidy))));
});
