import test from "node:test";
import assert from "node:assert/strict";
import {chromosomeLayout} from "../../src/biology/chromosome-geometry.js";
import {
  addChromosome,
  appendArmOrLocus,
  chromosomePart,
  chromosomeSheet,
  makeChromosomeSet,
  removeChromosomePart,
} from "../../src/biology/chromosome-edit.js";
import {nearestCurveParameter} from "../../src/drawing/directed-curve.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";

test("bands and loci follow rotated chromosomes in their local frame", () => {
  const m = makeChromosomeSet(160, 150);
  const a = chromosomeLayout(m).items[0];
  assert.ok(a.kind === "arms");
  for (const q of m.chromosomes) q.angle = 90;
  const [b, c] = chromosomeLayout(m).items;
  assert.ok(b.kind === "arms" && c.kind === "pair");
  const p = a.arms[0].band!.pos,
    r = b.arms[0].band!.pos;
  assert.ok(Math.abs(p.x - a.center.x + r.y - b.center.y) < 0.0001);
  assert.ok(Math.abs(p.y - a.center.y - r.x + b.center.x) < 0.0001);
  assert.ok(Math.abs(nearestCurveParameter({segment: b.arms[0].curve}, r) - 0.64) < 0.00001);
  assert.equal(c.loci[0].mid.x, c.center.x + c.loci[0].y);
  assert.ok(Math.abs(c.loci[0].targets[0].pos.y - c.center.y - c.half) < 0.0001);
});
test("a copied chromosome is independent and guarded against empty and degenerate edits", () => {
  const m = makeChromosomeSet(160, 150);
  const {next, key} = addChromosome(m, "copy");
  assert.equal(chromosomePart(next, key)?.i, 2);
  const a = next.chromosomes[2],
    b = m.chromosomes[0];
  assert.ok(a.kind === "arms" && b.kind === "arms");
  a.arms[0].x = 45;
  assert.notEqual(a.arms[0].x, b.arms[0].x);
  const reduced = removeChromosomePart(next, "arms:2:0");
  assert.equal(appendArmOrLocus(reduced, 2).key, "arms:2:3");
  assert.equal(appendArmOrLocus(m, 1).key, "loci:1:2");
  assert.equal(removeChromosomePart(next, key).chromosomes.length, 2);
  assert.throws(() => chromosomeSheet(m, []).write({row: 1, col: 5}, [["60"]]), /centromere/);
  a.arms[0].x = a.arms[0].y = 0;
  assert.throws(() => chromosomeLayout(next), /length/);
});
test("spindle fibers stay connected to the chosen pole and centromere", async () => {
  const m = makeChromosomeSet(160, 150);
  m.spindle = {left: {x: -110, y: 0}, right: {x: 110, y: 0, style: "rays"}};
  m.chromosomes[0].fibers = "both";
  m.chromosomes[1].fibers = "right";
  const {poles} = chromosomeLayout(m);
  assert.deepEqual(
    poles.map((q) => q.fibers.length),
    [1, 2],
  );
  assert.match(poles[1].fibers[1].line.path, /48,-6$/);
  const svg = await renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, marks: [m]})));
  assert.doesNotMatch(svg, /NaN|Infinity|<image/);
  const next = removeChromosomePart(m, "spindle");
  assert.equal(next.spindle, undefined);
  assert.ok(next.chromosomes.every((q) => !q.fibers));
});
test("individual spindle tangents keep their anchors and deleting one strand leaves its peer", () => {
  const m = makeChromosomeSet(160, 150),
    q = m.chromosomes[0];
  m.spindle = {left: {x: -110, y: 0}, right: {x: 110, y: 0}};
  q.fibers = "both";
  q.strands = {left: {out: {x: 8, y: -9}, in: {x: -10, y: -14}}};
  m.spindle.left.y = 15;
  q.x += 29;
  const {line} = chromosomeLayout(m).poles[0].fibers[0];
  assert.equal(line.segment.c.y, 6);
  assert.equal(line.segment.d.x, q.x - 10);
  const next = removeChromosomePart(m, "strand:left:0");
  assert.equal(next.chromosomes[0].fibers, "right");
  assert.ok(!chromosomePart(next, "strand:left:0"));
  assert.ok(chromosomePart(next, "strand:right:0"));
});
