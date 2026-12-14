import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {sectionExpression} from "../../src/math/sections/expression.js";
import {makeSection, sectionPresetIds} from "../../src/math/sections/presets.js";
import {sectionArea, sectionGeometry, sectionHeight} from "../../src/math/sections/geometry.js";
import {bodyCuts, roundRoof, sweptBody} from "../../src/math/sections/surface.js";
import {sectionText, sectionCaptions} from "../../src/math/sections/labels.js";
import type {Solid} from "../../src/math/sections/types.js";
import {layerResize} from "../../src/workspace/layer-resize.js";

const example = () => makeSection("sectionSolid", 335, 182, 1);
const doc = (m: Solid) => ({figureVersion: 1 as const, page: {width: 670, height: 365}, marks: [m]});
const near = (a: number, b: number) => assert(Math.abs(a - b) < 1e-8, a + " ≠ " + b);

test("the section grammar prints and evaluates the same function and rejects unsupported input", () => {
  const run = (source: string) => sectionExpression(source).value(2, 8);
  near(run("√(k*x/(2x²+1))"), 4 / 3);
  near(run("(x+1)(x-1)"), 3);
  near(run("-x^2+2^3^2"), 508);
  near(run("ln(e³) + 1e-1 - cos(π)"), 4.1);
  near(run("2*x*sqrt(x*sin(pi/2))"), 4 * Math.SQRT2);
  near(run("2^(-1)+sin(π/2)"), 1.5);
  near(run("sec(pi/3)^2+tan(pi/4)"), 5);
  near(run("sqrt(cos(3*pi/2))"), 0);
  assert.equal(sectionExpression("sqrt(x+1)").tex, "$y=\\sqrt{x+1}$");
  assert.equal(sectionExpression("x*(-2)").tex, "$y=x \\left(-2\\right)$");
  assert.equal(sectionExpression("(x+2)/(x^2+1)").tex, "$y=\\frac{x+2}{x^{2}+1}$");
  for (const text of [
    "x++",
    "x?2:3",
    "z()",
    "x=3",
    "1e3000",
    "x;2",
    "sin x",
    "log()",
    "x/",
    "sqrt(x",
    "{}.x",
    "Math.sin(x)",
    "x".repeat(225),
  ])
    assert.throws(() => sectionExpression(text), text);
});

test("projection preserves each face, even at the endpoints, and area is independent of viewing angle", () => {
  for (const id of sectionPresetIds) {
    const m = {...makeSection(id, 0, 0, 1), expression: "sqrt(1+x)", start: 0, end: 3, slice: 1 / 3};
    const g = sectionGeometry(m);
    const {front, back, peak, side, height} = g.slice;
    near(side, Math.SQRT2);
    near(height, side * sectionHeight(m.section));
    near(
      sectionArea(side, m.section),
      m.section === "square" ? 2 : m.section === "semicircle" ? Math.PI / 4 : Math.sqrt(3) / 2,
    );
    near(peak.x, (front.x + back.x) / 2);
    near(peak.y, (front.y + back.y) / 2 - height * m.zScale);
    near(sectionGeometry({...m, xAngle: 32, yAngle: 68, xScale: 74, zScale: 60}).slice.side, side);
    assert.deepEqual(sectionGeometry({...m, slice: 0}).slice.front, g.start.front);
    assert.deepEqual(sectionGeometry({...m, slice: 1}).slice.back, g.end.back);
    const cuts = bodyCuts(g);
    assert.equal(sweptBody(cuts).split("Z").length, cuts.length);
    if (m.section === "semicircle") {
      near(g.slice.arc(0).x, front.x);
      near(g.slice.arc(Math.PI).y, back.y);
      near(g.slice.arc(Math.PI / 2).y, peak.y);
      assert(roundRoof(g, cuts).every(({t}) => t > 0 && t < Math.PI));
    }
  }
});

test("moving bounds use local decimal labels while typed constants keep exact TeX and movable offsets", () => {
  const m = {...example(), start: Math.PI / 4, end: Math.sqrt(Math.PI / 2)};
  assert.equal(sectionText(m, "startLabel"), "$x=\\frac{\\pi}{4}$");
  assert.equal(sectionText(m, "endLabel"), "$x=\\sqrt{\\frac{\\pi}{2}}$");
  assert.equal(sectionText({...m, start: -Math.PI / 3}, "startLabel"), "$x=-\\frac{\\pi}{3}$");
  assert.equal(sectionText({...m, start: 3 * Math.PI / 4}, "startLabel"), "$x=\\frac{3}{4}\\pi$");
  assert.equal(sectionText({...m, end: 5 * Math.PI / 4}, "endLabel"), "$x=\\frac{5}{4}\\pi$");
  assert.equal(sectionText({...m, start: Math.PI / 4 + 1e-6}, "startLabel"), "x = 0.7854");
  assert.equal(sectionText({...m, endLabel: "$x=b$"}, "endLabel"), "$x=b$");
  const g = sectionGeometry(m);
  const labels = sectionCaptions(m, g);
  assert.equal(labels.length, 6);
  const label = labels.find((q) => q.role === "formulaLabel")!;
  const moved = sectionCaptions({...m, offsets: {...m.offsets, formulaLabel: {dx: 5, dy: -2}}}, g).find(
    (q) => q.role === "formulaLabel",
  )!;
  near(moved.x - label.x, 5);
  near(moved.y - label.y, 4);
  assert.deepEqual(
    sectionCaptions({...m, showAxes: false, showGuides: false}, g).map((q) => q.role),
    ["formulaLabel"],
  );
  assert(!sectionCaptions({...m, start: 0}, g).some((q) => q.role === "startLabel"));
});

test("the inspector and renderer reject invalid cuts, domain holes, oversized values and invalid projections", () => {
  const m = example();
  for (const bad of [
    {start: m.end},
    {expression: "-2"},
    {expression: "sqrt(-x)"},
    {expression: "1/0"},
    {expression: "1e12"},
    {xAngle: 1, yAngle: 3},
    {yMax: -1},
  ])
    assert.throws(() => sectionGeometry({...m, ...bad}));
  for (const bad of [
    {section: "triangle"},
    {slice: 1.1},
    {tone: -1},
    {expression: " "},
    {xScale: 0},
    {offsets: {fake: {}}},
  ])
    assert.throws(() => assertFigureSchema(doc({...m, ...bad} as Solid)));
  const hole = {...m, start: 0, end: 2, slice: 0.25, expression: "sqrt(abs(x-1)-0.01)"};
  assert.throws(() => bodyCuts(sectionGeometry(hole)));
});
test("all presets export portable vector-only ink, with no editor targets, and resize uniformly", async () => {
  for (const id of sectionPresetIds) {
    const m = makeSection(id, 335, 182, 1);
    const d = doc(m);
    const before = JSON.stringify(d);
    const svg = await renderSVG(compileFigure(assertFigureSchema(d)));
    assert.match(svg, /<path/);
    assert(!/sectionGrip|sectionSolid|<image|foreignObject|NaN|Infinity|upmath\.me/.test(svg));
    const plan = layerResize(d, ["0"], new Map([["0", {x: 0, y: 0, w: 670, h: 365}]]))!;
    assert(plan.uniform);
    const r = plan.apply({x: 0, y: 0, w: 1340, h: 730})[0][1] as Solid;
    near(r.yScale, 2 * m.yScale);
    near(r.zScale, 2 * m.zScale);
    assert.equal(r.offsets?.startLabel?.dx, 14);
    assert.equal(r.xAngle, m.xAngle);
    assert.equal(r.startBefore, m.startBefore);
    assert.equal(r.slice, m.slice);
    assert.equal(JSON.stringify(d), before);
  }
});
