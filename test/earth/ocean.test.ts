import test from "node:test";
import assert from "node:assert/strict";
import {changeTangent, cubicSegment, sectionY, splitSegment, type CurveKnot} from "../../src/graphics/cubic.js";
import type {OceanWaveMark} from "../../src/earth/ocean-types.js";
import {oceanLayout, oceanSurface} from "../../src/earth/ocean-geometry.js";
import {
  addOceanPart,
  editOceanCurve,
  particleSheet,
  removeOceanPart,
  resizeOcean,
  setOceanProfile,
} from "../../src/earth/ocean-edit.js";
import {compileFigure, renderSVG} from "../../src/index.js";

const close = (x: number, y: number, epsilon = 1e-6) => assert.ok(Math.abs(x - y) < epsilon, x + " ≠ " + y);
const knots: CurveKnot[] = [
  {x: 0, y: 130, out: {x: 150, y: 0}},
  {x: 520, y: 5, in: {x: -230, y: 2}},
];
const sea: OceanWaveMark = {
  type: "oceanWave",
  x: 0,
  y: 60,
  width: 520,
  depth: 180,
  crest: 120,
  amplitude: 20,
  wavelength: 240,
  drift: 17,
  bottom: knots,
  particles: [
    {id: "P", phase: 0, rx: 32},
    {id: "Q", phase: 0.25, rx: 32},
    {id: "R", phase: 0.5, rx: 32},
  ],
  stations: [{id: "A", at: 90, depth: {label: {text: "1000 m"}}}],
  guides: [{from: "A", to: "Q"}],
};

test("splitting and changing cubic tangents preserves geometry and relative offsets", () => {
  const parts = splitSegment(knots, 0, 0.28);
  assert.equal(knots.length, 2);
  const middle = parts[1];
  const old = cubicSegment(knots[0], knots[1]);
  for (let i = 0; i <= 40; i++) {
    const t = i / 40,
      k = t < 0.28 ? 0 : 1,
      p = old.at(t);
    const q = cubicSegment(parts[k], parts[k + 1]).at(k ? (t - 0.28) / 0.72 : t / 0.28);
    close(p.x, q.x);
    close(p.y, q.y);
    close(sectionY(parts, q.x), q.y);
  }
  const next = changeTangent(middle, "in", {x: 0, y: 17});
  close(next.out!.x, 0);
  close(next.out!.y, -Math.hypot(middle.out!.x, middle.out!.y));
  assert.deepEqual(changeTangent(middle, "in", {x: 2, y: 1}, true).out, middle.out);
  assert.throws(() => splitSegment(parts, 2), /Invalid/);
});
test("trochoidal particles stay exactly on both the orbit and the surface as the wavelength changes", () => {
  for (const drift of [-22, 0, 22])
    for (const wavelength of [152, 260]) {
      const {surface, particles} = oceanLayout({...sea, drift, wavelength});
      for (const t of [-1.73, -0.5, 0, 0.25, 0.33, 1, 5.35]) close(surface.inverse(surface.position(t).x), t);
      for (const {item, p, orbit: o} of particles) {
        close(((p.x - o.cx) / o.rx) ** 2 + ((p.y - o.cy) / o.ry) ** 2, 1);
        close(surface.inverse(p.x), item.phase);
      }
      close(particles[0].p.y, -20);
      close(particles[1].p.y, 0);
      close(particles[2].p.y, 20);
    }
  const train = oceanSurface({...sea, stop: 190, harmonic: 0.06});
  close(train.position(train.inverse(190)).y, 0);
  close(train.position(train.inverse(215)).y, 0);
  assert.throws(() => oceanSurface({...sea, drift: 50}), /drift/);
  assert.throws(() => oceanSurface({...sea, drift: 0, wavelength: 1}), /Too many/);
});
test("soundings follow the seabed, preserve printed units and freeze linked guides on removal", async () => {
  const at = oceanLayout(sea).stations[0];
  const two = editOceanCurve(sea, "bottom", 0, "split");
  close(oceanLayout(two).stations[0].end.y, at.end.y);
  const resized = resizeOcean(two, 780, 360);
  const after = oceanLayout(resized).stations[0];
  close(after.end.y, at.end.y * 2);
  close(after.p.x, 135);
  assert.equal(after.item.depth!.label!.text, "1000 m");
  const removed = removeOceanPart(sea, "particles:Q");
  assert.equal(removed.particles!.length, 2);
  assert.deepEqual(removed.guides![0].to, oceanLayout(sea).particles[1].p);
  const sheet = particleSheet(sea, ["marks", 0]);
  assert.throws(() => sheet.write({row: 0, col: 2}, [["0"]]), /반지름/);
  const custom = setOceanProfile(sea, true);
  for (const k of ["tree", "stations", "guides", "particles", "travel"] as const) {
    const {next, key} = addOceanPart(custom, k);
    const svg = await renderSVG(compileFigure({figureVersion: 1, marks: [next]}));
    assert.doesNotMatch(svg, /Infinity|NaN|<image/);
    oceanLayout(removeOceanPart(next, key));
  }
});
