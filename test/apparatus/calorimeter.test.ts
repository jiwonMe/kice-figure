import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG, type GlasswareMark} from "../../src/index.js";
import {changeGlassKind, makeCalorimeter, makeGlass, makeTitration} from "../../src/apparatus/glass-edit.js";
import {glassLayout} from "../../src/apparatus/glass-geometry.js";
import {relatedPresets} from "../../src/assistant/native.js";
const figure = (m: GlasswareMark) => compileFigure(assertFigureSchema({figureVersion: 1, marks: [m]}));
const layout = (m: GlasswareMark) => glassLayout(m).vessels[0];

test("a calorimeter separates fluid height, thermometer readings and immersion", async () => {
  const m = makeCalorimeter(125, 135);
  assert(relatedPresets("단열컵과 온도계").includes("calorimeter"));
  const q = m.vessels[0];
  const original = layout(m);
  const probe = original.thermal!.probe!;
  assert(probe.immersed);
  assert(original.thermal!.stirrer!.immersed);
  q.level = 0.1;
  assert.equal(layout(m).thermal!.probe!.reading, probe.reading);
  assert.equal(layout(m).thermal!.probe!.immersed, false);
  q.thermal!.column = 0.9;
  assert(layout(m).thermal!.probe!.reading < probe.reading);
  assert.equal(layout(m).thermal!.probe!.bottom, probe.bottom);
  const pic = await renderSVG(figure(m));
  assert.match(pic, /단열컵/);
  assert.match(pic, /온도계/);
  q.thermal!.probe = false;
  assert.doesNotMatch(await renderSVG(figure(m)), /온도계/);
  q.thermal!.stirrer = false;
  assert.equal(layout(m).thermal!.stirrer, undefined);
  q.thermal!.probeDepth = 1.5;
  assert.throws(() => figure(m));
});
test("insulation and live callout anchors survive resizing and incompatible accessories are removed on conversion", () => {
  const m = makeCalorimeter(200, 120);
  const a = layout(m);
  const anchor = (t: typeof a) => t.labels.find((l) => l.path.at(-1) === "probeLabel")!.at;
  m.vessels[0].thermal!.probeOffset = -0.31;
  assert(anchor(layout(m)).x > anchor(a).x);
  m.vessels[0].width *= 1.6;
  const b = layout(m);
  assert(b.wall > a.wall);
  assert.equal(b.thermal!.probe!.depth, a.thermal!.probe!.depth);
  const other = changeGlassKind(m, 0, "tube");
  assert(!other.vessels[0].thermal);
  figure(other);
  for (const [d, i] of [
    [makeTitration(100, 140), 0],
    [makeGlass(0, 0), 1],
  ] as const) {
    const from = changeGlassKind(d, i, "calorimeter");
    assert(!from.vessels[i].burette && !from.vessels[i].bed);
    figure(from);
  }
});
