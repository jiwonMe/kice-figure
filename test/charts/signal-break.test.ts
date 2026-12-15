import assert from "node:assert/strict";
import test from "node:test";
import {makeWaterDensity} from "../../src/charts/chemistry.js";
import {signalLayout} from "../../src/charts/signal-geometry.js";
import {acrossBreak} from "../../src/charts/signal-break.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
test("a chart-wide break spans the measured rectangle even with the axes reversed or crossing inside", async () => {
  const m = makeWaterDensity(300, 175);
  const plain = structuredClone(m);
  delete plain.yAxis.breakAt;
  const a = signalLayout(plain);
  const layout = signalLayout(m);
  assert.deepEqual(
    layout.traces.map((t) => t.knots),
    a.traces.map((t) => t.knots),
  );
  const cut = layout.cuts.get("yAxis")!;
  assert.equal(cut.waves, 7);
  assert.equal(cut.mask.match(/C/g)?.length, 28);
  assert(cut.mask.endsWith("Z"));
  assert(cut.at(0).x < a.rect.x && cut.at(1).x < a.rect.x + a.rect.width);
  assert.equal(cut.at(0.5).y, a.project(0, 51).y);
  const svg = await renderSVG(
    compileFigure(assertFigureSchema({figureVersion: 1, page: {width: 660, height: 353}, marks: [m]})),
  );
  assert(!/NaN|Infinity/.test(svg));
  assert(svg.includes('fill="white"'));
  m.xAxis.reverse = true;
  m.yAxis.reverse = true;
  m.xAxis.breakStyle = "across";
  m.xAxis.breakAt = 2;
  m.yAxis.crossAt = 3;
  const flipped = signalLayout(m);
  const vertical = flipped.cuts.get("xAxis")!;
  assert.equal(vertical.at(0).x, flipped.project(2, 0).x);
  assert(vertical.at(0).y > flipped.rect.y + flipped.rect.height && vertical.at(1).y < flipped.rect.y);
  m.yAxis.hidden = true;
  assert.deepEqual([...signalLayout(m).cuts.keys()], ["xAxis"]);
});
test("invalid break dimensions and unbounded waves are rejected before tracing", () => {
  for (const style of [{breakWaves: 3.1}, {breakSpan: 0}, {breakSize: -2}, {breakWaves: 80000}]) {
    const m = makeWaterDensity(300, 175);
    Object.assign(m.yAxis, style);
    assert.throws(() => assertFigureSchema({figureVersion: 1, marks: [m]}));
    assert.throws(() => acrossBreak(style, {x: 2, y: 3}, true, {x: 0, y: 0, width: 240, height: 100}, 21));
  }
});
