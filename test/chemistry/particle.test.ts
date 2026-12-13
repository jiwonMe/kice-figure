import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {particleLayout} from "../../src/chemistry/particle-geometry.js";
import {
  addParticle,
  attachParticle,
  makeParticle,
  moveCluster,
  particleSheet,
  removeParticlePart,
} from "../../src/chemistry/particle-edit.js";

test("a physical cluster moves together within its frame and can be released without shifting its sites", () => {
  const m = makeParticle(240, 160);
  const moved = moveCluster(m, 0, 16, -11);
  assert.equal(moved[1].x - m.particles[1].x, 16);
  assert.deepEqual(moved[2], m.particles[2]);
  assert.deepEqual(moveCluster(m, 0, 16, -11, true)[1], m.particles[1]);
  const before = particleLayout(m);
  const attached = attachParticle(m, 0, "반응 후");
  const after = particleLayout(attached);
  assert.equal(before.particles[0].x, after.particles[0].x);
  const loose = particleLayout(removeParticlePart(m, "frames:0"));
  assert.equal(loose.particles[0].frame, undefined);
  assert.equal(loose.particles[0].x, before.particles[0].x);
  assert.equal(removeParticlePart(m, "species:0"), m);
  const q = addParticle(m, "X", "반응 전", m.particles[0]);
  assert.deepEqual(removeParticlePart(q.next, q.key), m);
});
test("measurement lines use centres, and curved light paths trim at both moving particle surfaces", async () => {
  const m = makeParticle(200, 160);
  m.guides = [
    {from: "P1", to: "P7", kind: "dimension", surface: true, baseline: 90, label: "r"},
    {from: "P1", to: "P7", kind: "arrow", surface: true, wave: {cycles: 4, amplitude: 5}, startGap: 2},
  ];
  const g = particleLayout(m),
    [d, w] = g.guides;
  assert.equal(d.a.x, g.particles[0].x);
  assert.ok(Math.abs(Math.hypot(w.a.x - d.a.x, w.a.y - d.a.y) - 13) < 1e-6);
  assert.ok(w.wave?.path.includes("C"));
  assert.equal(removeParticlePart(m, "particles:0").guides?.length, 0);
  m.species[0].orbit = {radius: 17, dot: 3};
  const svg = await renderSVG(
    compileFigure(assertFigureSchema({figureVersion: 1, width: 500, height: 380, marks: [m]})),
  );
  assert.doesNotMatch(svg, /NaN|Infinity|<image/);
  m.frames![0].x += 17;
  assert.equal(particleLayout(m).guides[0].a.x, d.a.x + 17);
  m.particles[0].species = "missing";
  assert.throws(() => particleLayout(m), /Unknown particle species/);
});
test("bulk edits cannot orphan a particle or an attached leader", () => {
  const m = makeParticle(280, 120);
  const t = particleSheet(m, []);
  assert.throws(() => t.write({row: 0, col: 1}, [["Z"]]), /B1/);
  assert.throws(() => t.write({row: 0, col: 4}, [["missing"]]), /E1/);
  assert.throws(() => t.write({row: 1, col: 0}, [["orphan"]]), /A2/);
  const [[, items]] = t.write({row: 0, col: 1}, [["X", "22", "-15", "반응 후", "M4", "14"]]);
  const q = (items as typeof m.particles)[0];
  assert.deepEqual(q, {id: "P1", species: "X", frame: "반응 후", x: 22, y: -15, cluster: "M4", radius: 14});
});
