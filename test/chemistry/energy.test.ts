import test from "node:test";
import assert from "node:assert/strict";
import type {EnergyLevelsMark} from "../../src/chemistry/energy-types.js";
import {arcPosition, energyLayout, levelRange, nearestLevel} from "../../src/chemistry/energy-geometry.js";
import {
  addLevel,
  addTransition,
  connectTransition,
  removeEnergyPart,
  reverseTransition,
  updateEnergyBand,
  withProjection,
} from "../../src/chemistry/energy-edit.js";

const model: EnergyLevelsMark = {
  type: "energyLevels",
  x: 16,
  y: 10,
  width: 200,
  height: 212,
  levels: [
    {id: "E4", y: 12, n: 4},
    {id: "E3", y: 48, n: 3},
    {id: "E2", y: 100, n: 2},
    {id: "E1", y: 200, n: 1},
  ],
  transitions: [{id: "a", from: "E4", to: "E1", x: 30, label: {text: "a"}, photon: {angle: 15}}],
};
test("moving a level updates both linear and radial transition endpoints", () => {
  const {levels} = model;
  assert.deepEqual(levelRange(model, 1), {min: 13, max: 99});
  const changed = structuredClone(model);
  changed.levels[0].y = 20;
  const linear = energyLayout(changed).transitions[0];
  assert.deepEqual(linear.from, {x: 30, y: 20});
  assert.deepEqual(linear.to, {x: 30, y: 200});
  assert.equal(nearestLevel(model, {x: 8, y: 50}, "E1"), levels[1]);
  assert.equal(nearestLevel(model, {x: 8, y: 50}, "E3"), levels[0]);
  const arc = withProjection(changed, true);
  const {center, transitions} = energyLayout(arc);
  const {from, to} = transitions[0];
  assert.ok(Math.abs(Math.hypot(from.x, from.y - center.y) - 192) < 1e-6);
  assert.equal(nearestLevel(arc, to, "E4")?.id, "E1");
  assert.equal(arcPosition(12, 330, 90), 372);
  assert.equal(arcPosition(95, 330, 90), 420);
  assert.equal(arcPosition(305, 330, 90), 330);
  assert.equal(withProjection(arc, false).x, model.x);
  assert.equal(model.levels[0].y, 12);
});

test("levels keep their ID when adding or deleting nearby rows", () => {
  const {next, id} = addLevel(model);
  assert.equal(next.levels[3].id, id);
  assert.equal(next.levels[3].y, 150);
  const added = addTransition(next, 3);
  assert.equal(added.next.transitions![1].from, id);
  assert.deepEqual(removeEnergyPart(added.next, "levels:" + id), model);
  assert.deepEqual(removeEnergyPart(model, "levels:E1").transitions, []);
  assert.throws(() => energyLayout({...model, levels: model.levels.slice(1)}), /Unknown/);
  assert.throws(() => energyLayout({...model, levels: [...model.levels].reverse()}), /top to bottom/);
  assert.throws(() => energyLayout({...model, transitions: [{id: "T", from: "E1", to: "E1"}]}), /distinct/);
});
test("transition attachment survives carrier motion, reversal and detachment", () => {
  const m: EnergyLevelsMark = {
    ...model,
    bands: [
      {id: "c", side: "above", level: "E3", x: 4, width: 80, height: 35, carriers: [0.25, 0.75]},
      {id: "v", side: "below", level: "E2", x: 4, width: 80, height: 40, carriers: [0.5]},
    ],
    transitions: [
      {id: "A", from: "E3", to: "E2", fromCarrier: {band: "c", index: 1}, toCarrier: {band: "v", index: 0}},
    ],
  };
  const t = m.transitions![0];
  const next = updateEnergyBand(m, 0, {...m.bands![0], x: 24});
  assert.deepEqual(energyLayout(next).transitions[0].from, {x: 84, y: 48});
  assert.deepEqual(energyLayout(next).transitions[0].to, {x: 44, y: 100});
  const reversed = reverseTransition(t);
  assert.equal(reversed.fromCarrier?.band, "v");
  assert.deepEqual(reverseTransition(reversed), t);
  assert.equal(connectTransition(t, "from", "E4").fromCarrier, undefined);
  assert.throws(() => withProjection(m, true), /linear/);
  const cut = removeEnergyPart(next, "bands:c");
  assert.equal(cut.transitions![0].fromCarrier, undefined);
  assert.equal(energyLayout(cut).transitions[0].from.x, 84);
  assert.equal(energyLayout(cut).transitions[0].to.x, 44);
});
