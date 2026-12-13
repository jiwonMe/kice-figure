import test from "node:test";
import assert from "node:assert/strict";
import {makePendulum, removePendulumPart, addBob, pendulumSheet} from "../src/pendulum-edit.js";
import {pendulumLayout} from "../src/pendulum-geometry.js";
import {apparatusLayout} from "../src/apparatus-geometry.js";
import type {ApparatusSceneMark} from "../src/apparatus-types.js";
import {fieldLayout} from "../src/field-geometry.js";

test("the bob, its dashed positions, swing and measured rise share the same pivot and string", () => {
  const m = makePendulum(160, 250);
  const initial = pendulumLayout(m);
  m.length *= 2;
  const layout = pendulumLayout(m);
  for (const {bob} of layout.positions) assert.ok(Math.abs(Math.hypot(bob.x, bob.y) - m.length) < 1e-6);
  assert.equal(layout.heights[0].length, 2 * initial.heights[0].length);
  assert.equal(layout.arc!.radius, m.length);
  assert.deepEqual(layout.arc!.tip, layout.position("C").bob);
  m.positions[2].angle = m.positions[0].angle;
  assert.equal(pendulumLayout(m).arc!.d, "");
  assert.throws(() => pendulumSheet(m, []).write({row: 0, col: 1}, [["-181"]]), /각도/);
});

test("deleting a pose removes just its dependent references", () => {
  const m = makePendulum(0, 0);
  const {next, key} = addBob(m);
  assert.equal(next.positions.length, 4);
  assert.deepEqual(removePendulumPart(next, key), m);
  const one = removePendulumPart(m, "positions:A");
  assert.ok(!one.arc);
  assert.ok(one.heights?.length);
  const two = removePendulumPart(one, "positions:B");
  assert.equal(two.heights?.length, 0);
  assert.equal(removePendulumPart(two, "positions:C"), two);
  assert.throws(() => pendulumLayout({...m, arc: {from: "A", to: "replaced"}}), /Missing/);
});

test("charge signs follow curved and linear surfaces, including when the rod rotates", () => {
  const m: ApparatusSceneMark = {
    type: "apparatusScene",
    x: 0,
    y: 0,
    units: [
      {
        id: "rod",
        kind: "chargingRod",
        x: 15,
        y: 41,
        width: 100,
        height: 10,
        angle: 90,
        charge: {sign: "negative", count: 9, tip: true},
      },
      {
        id: "sphere",
        kind: "metalSphere",
        support: "rod",
        hang: {at: "hook"},
        x: 0,
        y: 57,
        width: 40,
        height: 40,
        charge: {sign: "positive", count: 5, spacing: 13},
      },
    ],
  };
  const a = apparatusLayout(m);
  const [rod, sphere] = a.units;
  assert.ok(rod.rig?.kind === "chargingRod" && sphere.rig?.kind === "metalSphere");
  assert.equal(rod.rig.signs.length, 9);
  const c = sphere.rig.center;
  assert.equal(sphere.suspension!.length, 57);
  for (const {pos} of sphere.rig.signs) assert.ok(Math.abs(Math.hypot(pos.x - c.x, pos.y - c.y) - 33) < 1e-6);
  m.units[0].angle = 15;
  const [b, f] = apparatusLayout(m).units;
  assert.equal(f.suspension!.length, 57);
  assert.equal(f.pins.center.x, b.pins.hook.x);
  assert.notEqual(f.pins.center.x, c.x);
});

test("rotating an incident wave moves its crests and trajectory with the attached particle", () => {
  const a = fieldLayout({
    type: "fieldDiagram",
    x: 0,
    y: 0,
    unit: 30,
    points: [{id: "A", x: 1, y: 0, radius: 4}],
    vectors: [{from: "A", angle: 90, length: 3, ripple: {cycles: 4, amplitude: 5}, trail: {back: 1, forward: 5}}],
  }).vectors[0];
  assert.equal(a.trail?.back.y, 30);
  assert.equal(a.trail?.forward.y, -150);
  assert.ok(Math.abs(a.ripple!.crest.x - 25) < 1e-6);
  assert.equal(a.ripple?.path.split("C").length, 9);
});
