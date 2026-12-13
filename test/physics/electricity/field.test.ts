import test from "node:test";
import assert from "node:assert/strict";
import {compileFigure, renderSVG, type FieldDiagramMark} from "../../../src/index.js";
import {fieldLayout, fieldPlane} from "../../../src/physics/electricity/field-geometry.js";
import {addVector, addWire, dragFieldPoint, removeFieldPart, withCharge} from "../../../src/physics/electricity/field-edit.js";

const base: FieldDiagramMark = {
  type: "fieldDiagram",
  x: 100,
  y: 80,
  unit: 50,
  xAxis: {min: -2, max: 2, angle: -25},
  yAxis: {min: -2, max: 2, angle: 36},
  points: [
    {id: "A", x: -1, y: 0, kind: "positive", motion: "x"},
    {id: "P", x: 0, y: 1, kind: "dot"},
  ],
  vectors: [{from: "P", angle: 90, length: 1}],
  guides: [{from: "A", to: "P", kind: "dimension"}],
  angles: [{from: "A", to: {x: 1, y: 0}, vertex: "P", radius: 12, square: true}],
};
const close = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-7, x + " ≠ " + y);
test("field basis projects and inverts oblique and left-handed coordinate systems", () => {
  for (const angle of [20, 90, 140, 263]) {
    const {map, invert} = fieldPlane({...base, yAxis: {min: -2, max: 2, angle}});
    for (const x of [-1, 0, 1.07]) {
      const p = invert(map({x, y: 2.5}));
      close(p.x, x);
      close(p.y, 2.5);
    }
  }
  const axis = {min: -2, max: 2, angle: 40};
  assert.throws(() => fieldPlane({...base, xAxis: axis, yAxis: {...axis, angle: 220}}), /parallel/);
  assert.throws(() => fieldLayout({...base, xAxis: {min: 0, max: 0}}), /maximum/);
  assert.throws(() => fieldLayout({...base, grid: {left: 0, right: 257, bottom: 0, top: 4}}), /grid/);
});
test("field movement respects constraints and keeps all attached vectors and guides", () => {
  const p = base.points[1],
    m = {...base, snap: 0.25};
  const {project} = fieldPlane(m);
  const pos = dragFieldPoint(m, p, project(1.07, -0.6));
  assert.deepEqual(pos, {x: 1, y: 0.5});
  assert.deepEqual(dragFieldPoint(m, base.points[0], project(0.76, 0)), {x: -0.25, y: 0});
  const next = {...m, points: [m.points[0], {...p, ...pos}]};
  const {vectors, resolve} = fieldLayout(next);
  assert.deepEqual(vectors[0].origin, resolve("P"));
  close(vectors[0].end.y, resolve("P").y - 50);
  assert.throws(() => resolve("Z"), /Unknown/);
  assert.throws(() => fieldLayout({...base, points: [p, p]}), /Duplicate/);
  const clean = removeFieldPart(next, "point:P");
  assert.equal(clean.points.length, 1);
  assert.deepEqual([clean.vectors, clean.guides, clean.angles], [[], [], []]);
  assert.equal(base.guides!.length, 1);
  const added = withCharge(clean);
  assert.equal(added.points.length, 2);
  assert.deepEqual(addVector(added, "A").vectors![0].from, "A");
});
test("current reversal preserves the wire and the arrow pivot in a tilted projection", async () => {
  const m = addWire(addWire(base, "straight"), "loop");
  for (const [i, w] of m.wires!.entries()) {
    if (w.kind === "loop") Object.assign(w, {radiusY: 0.52, rotation: 55, half: true, halfStart: 30, surface: "metal"});
    w.current = {at: i ? 30 : 0.6, length: 31, offset: 5};
    const forward = fieldLayout(m).current(i);
    w.current.reverse = true;
    const reverse = fieldLayout(m).current(i);
    assert.deepEqual(forward.pivot, reverse.pivot);
    close(forward.from.x, reverse.to.x);
    close(forward.from.y, reverse.to.y);
  }
  const svg = await renderSVG(compileFigure({figureVersion: 1, marks: [m]}));
  assert.doesNotMatch(svg, /NaN|Infinity/);
  const clean = removeFieldPart(m, "current:W1");
  assert.equal(clean.wires![0].current, undefined);
  assert.equal(clean.wires!.length, 2);
  assert.equal(removeFieldPart(m, "wire:W2").wires!.length, 1);
  m.wires![0].current!.at = 2;
  assert.throws(() => fieldLayout(m), /Current position/);
});
