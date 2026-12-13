import test from "node:test";
import assert from "node:assert/strict";
import {compileFigure, renderSVG} from "../../../src/index.js";
import {railLayout} from "../../../src/physics/electricity/rail-geometry.js";
import {addRod, makeRailCircuit, changeTrack, moveOnRail, railSheet, removeRailPart} from "../../../src/physics/electricity/rail-edit.js";
import {offsetPoint} from "../../../src/graphics/diagram-vector.js";

test("a rod that crosses a step keeps both contacts, its tag and velocity", () => {
  const m = makeRailCircuit(250, 160);
  m.rods[0].probe = {at: 0.25};
  const before = railLayout(m);
  m.rods[0].at = 0.7;
  const after = railLayout(m);
  const a = before.bars[0],
    b = after.bars[0],
    q = after.bars[1];
  assert.equal(a.lo.y, b.lo.y);
  assert.equal(a.hi.y, -m.gap);
  assert.equal(b.hi.y, -m.step!.gap);
  assert.equal(b.probe!.y, b.hi.y * 0.25);
  assert.equal(b.label.y, a.label.y);
  assert.equal(b.velocity!.start.y, b.mid.y);
  assert.deepEqual(q, before.bars[1]);
  assert.equal(after.resistor!.at, m.step!.at);
  m.step!.at = 0.64;
  assert.equal(railLayout(m).resistor!.at, 0.64);
});

test("a polar track follows the grab angle across zero and supports shifted increments", async () => {
  const m = makeRailCircuit(210, 165),
    r = changeTrack(m, "radial");
  assert.ok(r.track.kind === "radial");
  const t = r.track;
  t.start = 320;
  t.sweep = 150;
  const c = {x: 0, y: 0},
    p = offsetPoint(c, 350, 89),
    q = offsetPoint(c, 22, 112);
  const at = moveOnRail(t, 0.2, p, q.x - p.x, q.y - p.y);
  assert.ok(Math.abs(at - 62 / 150) < 1e-6);
  assert.equal(moveOnRail(t, 0.2, p, q.x - p.x, q.y - p.y, true), 0.4);
  assert.equal(moveOnRail(t, 0.2, p, -p.x, -p.y), 0.2);
  assert.equal(moveOnRail({kind: "linear", length: 300}, 0.2, p, 82, 45, true), 0.5);
  assert.equal(moveOnRail({kind: "linear", length: 300}, 0.2, p, -185, 45, false, 0.01), 0.01);
  const bar = railLayout(r).bars[0];
  assert.deepEqual(bar.start, c);
  assert.deepEqual(bar.label, bar.lo);
  assert.notDeepEqual(bar.label, railLayout(r).bars[1].label);
  assert.ok(Math.abs(Math.hypot(bar.lo.x, bar.lo.y) - t.innerRadius) < 1e-6);
  r.rods[0].angle = {radius: 21, label: {text: "*θ*"}};
  r.rods[0].turn = {radius: 30, start: -20, sweep: 42};
  const svg = await renderSVG(compileFigure({figureVersion: 1, marks: [r]}));
  assert.doesNotMatch(svg, /NaN|Infinity|data-gizmo/);
  const restored = changeTrack(r, "linear");
  assert.ok(Math.hypot(m.x - restored.x, m.y - restored.y) < 1e-6);
  assert.equal(restored.rods[0].at, 0.2);
});

test("rod identifiers survive sheet changes and Delete keeps the last rod", () => {
  const m = makeRailCircuit(200, 120);
  const {next, key} = addRod(m);
  assert.equal(next.rods.length, 3);
  assert.equal(next.rods[2].at, 0.5);
  assert.deepEqual(removeRailPart(next, key), m);
  const last = removeRailPart(m, "rods:B");
  assert.equal(removeRailPart(last, "rods:A"), last);
  assert.ok(!removeRailPart(m, "resistor").resistor);
  const sheet = railSheet(m, []);
  for (const [col, row] of [
    [0, ["Z"]],
    [1, ["1.2"]],
    [2, ["-2"]],
    [3, ["-1"]],
  ] as const)
    assert.throws(() => sheet.write({col, row: 0}, [[...row]]));
  assert.throws(() => railLayout({...m, rods: [...m.rods, m.rods[0]]}), /uniquely/);
});
