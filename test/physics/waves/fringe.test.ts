import test from "node:test";
import assert from "node:assert/strict";
import type {FringePatternMark} from "../../../src/physics/waves/fringe-types.js";
import {brightness, fringeGradient, sampleLayout} from "../../../src/physics/waves/fringe-geometry.js";
import {addFringePoint, fringeSheet, removeFringePart, turnFringe} from "../../../src/physics/waves/fringe-edit.js";
import type {OpticalBenchMark} from "../../../src/physics/waves/bench-types.js";
import {benchLayout, stripPosition} from "../../../src/physics/waves/bench-geometry.js";
import {compileFigure, renderSVG} from "../../../src/index.js";

const band: FringePatternMark = {
  type: "fringePattern",
  x: 9,
  y: 42,
  width: 300,
  height: 62,
  period: 64,
  phase: 6,
  samples: [
    {id: "O", at: 0},
    {id: "P", at: 1.5, offset: 7, dot: 4.5, label: {text: "P", dy: -22}},
  ],
  measure: {start: -1, cycles: 2, baseline: 62, label: {text: "2Δ*x*", dx: 0, dy: 14}},
};

test("interference is a periodic vector gradient with extrema and phase-locked samples", async () => {
  const s = sampleLayout(band);
  assert.deepEqual(s.samples[0].p, {x: 156, y: 31});
  assert.deepEqual(s.samples[1].p, {x: 252, y: 38});
  assert.deepEqual(s.dimension!.a, {x: 92, y: 93});
  assert.deepEqual(s.dimension!.b, {x: 220, y: 93});
  const next = sampleLayout({...band, period: 40});
  assert.equal(next.samples[1].p.x, 216);
  for (const profile of ["soft", "linear", "cosine"] as const) {
    const m = {...band, profile};
    assert.equal(brightness(m, -1.5), 48);
    assert.equal(brightness(m, 2), 242);
    const {stops} = fringeGradient(m);
    assert.equal(stops[0].offset, 0);
    assert.equal(stops.at(-1)!.offset, 1);
    assert.ok(stops.every((v, i) => !i || v.offset > stops[i - 1].offset));
  }
  const svg = await renderSVG(compileFigure({figureVersion: 1, marks: [band]}));
  assert.match(svg, /linearGradient/);
  assert.doesNotMatch(svg, /<image|Infinity|NaN/);
  assert.throws(() => fringeGradient({...band, period: 0.01}), /Too many/);
});
test("turning a strip preserves the centre, measurement baselines and sample order", () => {
  const rotated = turnFringe(band);
  const a = sampleLayout(band),
    b = sampleLayout(rotated);
  assert.equal(a.center.x + band.x, b.center.x + rotated.x);
  assert.equal(a.center.y + band.y, b.center.y + rotated.y);
  assert.equal(a.samples[1].p.x, b.samples[1].p.y);
  assert.equal(b.dimension!.a.y, a.dimension!.a.x);
  assert.deepEqual(rotated.measure!.label, {text: "2Δ*x*", dx: 14, dy: 0});
  const {key, next} = addFringePoint(band);
  assert.deepEqual(removeFringePart(next, key), band);
  const s = fringeSheet(band, []);
  assert.throws(() => s.write({row: 1, col: 1}, [["2", "5", "-3"]]), /반지름/);
  const samples = s.write({row: 1, col: 1}, [["-.5", "4", "7", "Q"]])[0][1] as FringePatternMark["samples"];
  assert.deepEqual(samples![1].label, {text: "Q", dy: -22});
});
test("slit spacing, propagation lines and a vertical screen move with their supports", async () => {
  const m: OpticalBenchMark = {
    type: "opticalBench",
    x: 35,
    y: 105,
    length: 340,
    parts: [
      {id: "D", kind: "slit", at: 82, width: 7, height: 140, aperture: 6, separation: 44},
      {id: "S", kind: "screen", at: 280, width: 2, height: 164, pattern: {width: 24, height: 164, period: 39}},
    ],
    guides: [
      {from: {part: "D", end: "upperSlit"}, to: "S"},
      {from: {part: "D", end: "lowerSlit"}, to: "S"},
    ],
  };
  const pos = benchLayout(m);
  assert.deepEqual(
    pos.guides.map((g) => g.a.y),
    [-22, 22],
  );
  assert.equal(pos.parts[0].segments.length, 3);
  assert.deepEqual(stripPosition(pos.parts[1]), {x: 286, y: -82});
  m.parts[0].separation = 58;
  m.parts[1].at = 264;
  assert.deepEqual(benchLayout(m).guides[0].a, {x: 82, y: -29});
  assert.equal(stripPosition(benchLayout(m).parts[1]).x, 270);
  const svg = await renderSVG(compileFigure({figureVersion: 1, marks: [m]}));
  assert.match(svg, /linearGradient/);
  m.parts[0].aperture = 60;
  assert.throws(() => benchLayout(m), /openings/);
});
