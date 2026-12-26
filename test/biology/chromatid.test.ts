import test from "node:test";
import assert from "node:assert/strict";
import {compileFigure, assertFigureSchema} from "../../src/index.js";
import {chromosomeFrame} from "../../src/biology/chromosome-geometry.js";
import type {Chromosome} from "../../src/biology/chromosome-types.js";

const rod: Chromosome = {
  kind: "pair", x: 54, y: 55, id: "A", width: 10, upper: 40, lower: 60, separation: 0,
  loci: [{at: -.5, left: {text: "A"}}, {at: .4, tipFill: "#afcaff"}, {at: .8, right: {text: "b"}}],
};
const figure = (q: Chromosome) => ({
  figureVersion: 1, marks: [{type: "chromosomeSet", x: 0, y: 0, chromosomes: [q]}],
});

test("zero separation represents one chromatid, with labels on both sides", () => {
  const frame = chromosomeFrame(rod, 16);
  if (frame.kind !== "pair") return assert.fail();
  assert.equal(frame.rods.length, 1);
  assert.equal(frame.loci[0].targets[0].label?.text, "A");
  assert.equal(frame.loci[2].targets[1].label?.text, "b");
  assert.equal(frame.loci[1].tip.match(/M/g)?.length, 1);
  assert.equal(frame.loci[2].tip, "");
  assert.doesNotThrow(() => compileFigure(assertFigureSchema(figure(rod))));
  assert.throws(() => assertFigureSchema(figure({...rod, separation: -1})));
});

test("crossover colors extend to each rounded end and rotate with the rods", () => {
  const loci = [-1, -.98, -.5, -.1, 0, .06, .4, .99, 1].map((at) => ({at, tipFill: "#ccc"}));
  for (const angle of [0, 51, 90]) {
    const mark = {...rod, separation: 12, angle, loci};
    const frame = chromosomeFrame(mark, 16);
    if (frame.kind !== "pair") return assert.fail();
    assert.equal(frame.rods.length, 2);
    for (const l of frame.loci) {
      assert.doesNotMatch(l.tip, /NaN|Infinity/);
      if (l.y && Math.abs(l.spec.at) < 1) assert.equal(l.tip.match(/M/g)?.length, 2);
      else assert.equal(l.tip, "");
    }
    assert.doesNotThrow(() => compileFigure(assertFigureSchema(figure(mark))));
  }
});
