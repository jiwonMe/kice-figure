import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {makeLattice} from "../../src/chemistry/lattice-presets.js";
import {latticeLayout, latticeProject} from "../../src/chemistry/lattice-geometry.js";
import {addAtom, canLink, linkAtoms, latticeSheet, removeLatticePart} from "../../src/chemistry/lattice-edit.js";
import {distance} from "../../src/graphics/routed-path.js";

test("staggered sheets reuse a motif, share only aligned guides and preserve edge atoms", () => {
  const m = makeLattice(224, 195, 1, "graphite");
  const {layers, guides} = latticeLayout(m);
  assert.deepEqual(
    layers.map((q) => q.sites.length),
    [19, 25, 19],
  );
  assert.deepEqual(
    layers.map((q) => q.bonds.length),
    [23, 31, 23],
  );
  assert.equal(guides.length, 18);
  assert.ok(guides.every((q) => Math.abs(q.b.x - q.a.x) < 1.7));
  m.nodes[0].x += 3;
  const updated = latticeLayout(m);
  for (const [i, q] of updated.layers.entries()) {
    const first = q.sites[0];
    assert.equal(first.x, layers[i].sites[0].x + 3);
    assert.ok(q.bonds.some((b) => b.a === first || b.b === first));
  }
  const next = removeLatticePart(m, "layers");
  assert.equal(latticeLayout(next).sites.length, 19);
});
test("lattice edits retain atom identifiers, reject duplicate bonds and remove dangling references", () => {
  const m = makeLattice(205, 180);
  const original = m.bonds!.length;
  const added = addAtom(m, 1);
  assert.equal(added.next.bonds!.length, original + 1);
  assert.equal(m.nodes.length, 30);
  assert.deepEqual(removeLatticePart(added.next, added.key), m);
  assert.ok(!canLink(m, 0, 1) && !canLink(m, 1, 0));
  assert.ok(!canLink(m, 0, 0) && !canLink(m, 0, 100));
  const {next, key} = linkAtoms(m, 0, 3)!;
  assert.equal(next.bonds!.length, original + 1);
  assert.deepEqual(removeLatticePart(next, key), m);
  const removed = removeLatticePart(next, "nodes:0:0");
  assert.equal(removed.bonds!.length, original - 1);
  assert.throws(() => latticeLayout({...m, bonds: [{from: "C2", to: "C1"}, ...m.bonds!]}), /distinct/);
  assert.throws(() => latticeLayout({...m, bonds: [{from: "wrong", to: "C1"}]}), /Unknown/);
  const sheet = latticeSheet(m, ["marks", 0]);
  assert.throws(() => sheet.write({row: 1, col: 1}, [["bad", "7", "2"]]), /B2/);
  assert.throws(() => sheet.write({row: 1, col: 2}, [["7", ""]]), /D2/);
  const [[, nodes]] = sheet.write({row: 1, col: 2}, [["7", "2"]]);
  assert.deepEqual((nodes as typeof m.nodes)[1], {id: "C2", x: 7, y: 2});
});
test("the projected network stays invertible and renders as portable print geometry", async () => {
  for (const key of ["diamond", "graphite", "tetrahedron"] as const) {
    const m = makeLattice(185, 191, 1.22, key);
    m.rotation = 37;
    const v = {x: 24.4, y: -61.4};
    assert.ok(distance(latticeProject(m, latticeProject(m, v), true), v) < 1e-6);
    const spec = {figureVersion: 1 as const, width: 400, height: 400, marks: [m]};
    assertFigureSchema(spec);
    const svg = await renderSVG(compileFigure(spec));
    assert.doesNotMatch(svg, /NaN|Infinity|data-gizmo|<image/);
    assert.match(svg, /radialGradient/);
  }
});
