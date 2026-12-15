import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {applyResult, parseResult} from "../../src/assistant/patch.js";
import {makePhaseBoundary, makeReactionPath, catalystPath, flipFusion} from "../../src/charts/chemistry.js";
import {plotLinkSelection, syncPlotLinks, syncChartEdits} from "../../src/charts/plot-links.js";
import {signalLayout} from "../../src/charts/signal-geometry.js";
import {splitTrace, bindScale} from "../../src/charts/signal-edit.js";
import type {SignalPlotMark, SampleTrace} from "../../src/charts/signal-types.js";
const doc = (m: SignalPlotMark) => ({figureVersion: 1 as const, page: {width: 660, height: 353}, marks: [m]});
const points = (m: SignalPlotMark, i = 0) => (m.series[i] as SampleTrace).knots;
test("chemistry presets are selectable by topic and compile to editable, scalable plots", async () => {
  assert(relatedPresets("물의 상평형도에서 삼중점 위치를 표시").includes("phaseBoundary"));
  assert(relatedPresets("활성화 에너지와 촉매 경로").includes("reactionPath"));
  for (const k of [0.5, 1, 2]) {
    const a = makePhaseBoundary(330, 176, k),
      b = makeReactionPath(330, 176, k);
    assert.deepEqual(flipFusion(flipFusion(a)!), a);
    const horizontal = structuredClone(a);
    const tip = points(horizontal, 1)[1];
    tip.x = 99;
    tip.y = 32;
    const reversed = points(flipFusion(horizontal)!, 1)[1];
    assert.equal(reversed.x, 99);
    assert.equal(reversed.y, 36);
    assert.equal(catalystPath(catalystPath(b)!), undefined);
    for (const m of [a, b, flipFusion(a)!, catalystPath(b)!]) {
      const svg = await renderSVG(compileFigure(assertFigureSchema(doc(m))));
      assert(!/NaN|Infinity/.test(svg));
    }
  }
});
test("editing any branch or tick updates the phase boundary and keeps the previous document intact", () => {
  const a = makePhaseBoundary(330, 176);
  const b = structuredClone(a);
  points(b, 2)[0].x = 27;
  b.yAxis.ticks![0].at = 52;
  assert.throws(() => signalLayout(b), /연결한 점/);
  const c = syncPlotLinks(b, a);
  for (const q of [points(c)[1], points(c, 1)[0], points(c, 2)[0]]) assert.deepEqual([q.x, q.y], [27, 52]);
  assert.equal(c.xAxis.ticks![0].at, 27);
  assert.equal(a.xAxis.ticks![0].at, 39);
  assert.equal(points(b, 1)[0].x, 39);
  assert.equal(syncPlotLinks(c, a), c);
  const nested = assertFigureSchema({figureVersion: 1, marks: [{type: "group", marks: [a]}]});
  const after = structuredClone(nested);
  const group = after.marks![0];
  if (group.type !== "group") throw Error();
  group.marks![0] = b;
  const result = syncChartEdits(nested, after);
  assert.deepEqual(result.marks![0], {...group, marks: [c]});
  points(b, 1)[0].x = 55;
  assert.throws(() => syncPlotLinks(b, a), /가로값/);
});
test("a patch changes a single member and the editor propagates the same coordinate to all linked endpoints", () => {
  const m = catalystPath(makeReactionPath(330, 176))!;
  const {doc: result} = applyResult(
    doc(m),
    parseResult(JSON.stringify({patch: [{op: "replace", path: "/marks/0/series/1/knots/0/y", value: 51}]})),
  );
  const next = result.marks![0] as SignalPlotMark;
  assert.equal(points(next)[0].y, 51);
  assert.equal(points(next)[1].y, 51);
  assert.equal(next.yAxis.ticks![1].at, 51);
  assert.equal(points(m)[1].y, 46);
  const added = applyResult(
    doc(m),
    parseResult(
      JSON.stringify({
        patch: [
          {op: "add", path: "/marks/-", value: {preset: "phaseBoundary"}},
          {op: "replace", path: "/marks/1/series/1/knots/0/x", value: 43},
          {op: "remove", path: "/marks/0"},
        ],
      }),
    ),
    {},
    new Map(),
    () => makePhaseBoundary(330, 176),
  );
  assert.equal((added.doc.marks![0] as SignalPlotMark).xAxis.ticks![0].at, 43);
  assert.equal(splitTrace(next.series[0] as SampleTrace, 0).knots[1].linkY, "reactants");
});
test("linking respects first selection, joins peers, supports one-axis detach and never mixes scales", () => {
  const a = makePhaseBoundary(330, 176);
  const keys = ["knots:융해:1", "knots:승화:1"];
  const b = plotLinkSelection(a, keys)!.change("both");
  assert.deepEqual([points(b)[1].x, points(b)[1].y], [48, 94]);
  assert.equal(b.yAxis.ticks![0].at, 94);
  const c = plotLinkSelection(b, keys)!.change("detachY");
  assert(!points(c)[1].linkY);
  assert.equal(points(c)[1].linkX, "triple");
  assert.equal(points(c, 1)[0].linkY, "triple");
  const d = plotLinkSelection(c, ["ticks:yAxis:0", "knots:기화:0"])!.change("detach");
  assert.equal(points(d, 1)[0].linkY, undefined);
  assert.equal(d.yAxis.ticks![0].link, undefined);
  const e = structuredClone(a);
  e.aux = [{id: "R", axis: "x", max: 200, ticks: [{at: 72, link: "triple"}]}];
  e.series[1] = bindScale(e, e.series[1] as SampleTrace, "x", "R");
  assert(!points(e, 1)[0].linkX);
  assert.equal(points(e, 1)[0].linkY, "triple");
  assert.equal(plotLinkSelection(e, ["knots:융해:0", "knots:기화:0"])!.x.ready, false);
  assert.equal(syncPlotLinks(e, a), e);
  const f = plotLinkSelection(e, ["ticks:aux:0:0", "knots:융해:0"])!.change("x");
  assert.equal(points(f, 1)[0].x, 72);
  assert.equal(f.xAxis.ticks![0].at, 39);
});
