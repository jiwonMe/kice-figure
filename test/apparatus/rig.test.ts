import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import type {ApparatusSceneMark, ApparatusUnit} from "../../src/apparatus/apparatus-types.js";
import {apparatusLayout} from "../../src/apparatus/apparatus-geometry.js";
import {
  addApparatusPart,
  apparatusSheet,
  companionIndex,
  mountUnit,
  moveUnit,
  removeApparatusPart,
} from "../../src/apparatus/apparatus-edit.js";

const m: ApparatusSceneMark = {
  type: "apparatusScene",
  x: 130,
  y: 50,
  units: [
    {id: "ceiling", kind: "ceiling", x: 80, y: 10, height: 10, width: 150, fill: "#ddd"},
    {
      id: "wheel",
      kind: "pulley",
      support: "ceiling",
      hang: {at: "hook"},
      coupled: true,
      x: 0,
      y: 0,
      width: 60,
      height: 67,
    },
    {id: "A", kind: "load", support: "wheel", hang: {at: "leftRope"}, x: 0, y: 140, width: 46, height: 32},
    {
      id: "B",
      kind: "magnet",
      support: "wheel",
      hang: {at: "rightRope"},
      x: 0,
      y: 60,
      width: 34,
      height: 41,
      cylinder: {arc: 6},
    },
    {
      id: "C",
      kind: "load",
      support: "B",
      hang: {at: "hook", kind: "spring", coils: 5},
      x: 0,
      y: 82,
      width: 37,
      height: 24,
    },
  ],
  guides: [{from: {unit: "wheel", pin: "leftRope"}, to: {unit: "A", pin: "top"}}],
};
test("a pulley carries both loads, and both end stops respect the available length", () => {
  const {units, guides} = apparatusLayout(m);
  assert.deepEqual(guides[0].a, {x: 50, y: 47});
  assert.deepEqual(guides[0].b, {x: 50, y: 187});
  assert.deepEqual(units[3].suspension!.a, {x: 110, y: 47});
  assert.equal(companionIndex(m, 2), 3);
  assert.equal(companionIndex(m, 4), -1);
  const next = moveUnit(m, 2, 0, 57.39);
  assert.equal(next[3].y, 142.61);
  assert.equal(next[2].y + next[3].y, 200);
  assert.equal(apparatusLayout({...m, units: next}).units[4].base.y, 47 + 142.61 + 41 + 82 + 24);
  assert.equal(moveUnit(m, 2, 2, 208)[3].y, 0);
  assert.equal(moveUnit(m, 3, 0, -13)[2].y, 200);
  assert.equal(m.units[2].y, 140);
  const free = structuredClone(m);
  free.units[1].coupled = false;
  assert.equal(moveUnit(free, 2, 0, 100)[3].y, 60);
  const duplicate = {...m.units[2], id: "other"};
  assert.throws(() => apparatusLayout({...m, units: [...m.units, duplicate]}), /one load/);
});
test("table and grips enforce the same pairing, and deleting the support freezes endpoints", () => {
  const sheet = apparatusSheet(m, ["marks", 0]);
  const edit = sheet.write({row: 3, col: 3}, [["81.7"]])[0];
  assert.deepEqual(edit[1], moveUnit(m, 3, 0, 81.7));
  assert.throws(() => sheet.write({row: 2, col: 3}, [["40"], ["70"]]), /도르래/);
  assert.throws(() => sheet.write({row: 2, col: 3}, [["201"]]), /거리/);
  assert.throws(() => sheet.write({row: 2, col: 1}, [["B"]]), /pulley/);
  const detached = sheet.write({row: 2, col: 1}, [[""]])[0][1] as ApparatusUnit[];
  assert.equal(detached[2].hang, undefined);
  const previous = apparatusLayout(m);
  const removed = removeApparatusPart(m, "units:wheel"),
    next = apparatusLayout(removed);
  assert.equal(removed.units[1].hang, undefined);
  assert.deepEqual(next.frame("C").pins, previous.frame("C").pins);
  assert.deepEqual(next.guides[0].a, previous.guides[0].a);
});
test("a stand, gauge, projected block and spring remain connected at their physical contact points", async () => {
  const m: ApparatusSceneMark = {
    type: "apparatusScene",
    x: 0,
    y: 0,
    units: [
      {id: "stand", kind: "stand", x: 240, y: 260, height: 230, width: 116, stand: {reach: 87, altitude: 210}},
      {
        id: "gauge",
        kind: "springScale",
        width: 26,
        height: 89,
        x: 0,
        y: 17,
        hang: {at: "hook"},
        support: "stand",
        gauge: {extension: 25, max: 20},
      },
      {
        id: "mass",
        kind: "load",
        width: 41,
        height: 18,
        x: 0,
        y: 36,
        hang: {at: "hook"},
        support: "gauge",
        depth: {x: 14, y: -12},
      },
      {
        id: "scale",
        kind: "scale",
        x: 340,
        y: 260,
        width: 140,
        height: 53,
        scale: {reading: {text: "2.45 N"}, segments: true},
      },
    ],
  };
  const layout = apparatusLayout(m),
    a = layout.frame("mass");
  assert.equal(a.pins.seat.x, 153);
  assert.equal(a.pins.seat.y, layout.frame("gauge").pins.hook.y + 36);
  assert.deepEqual(a.suspension!.b, a.pins.seat);
  const unmounted = mountUnit(m, 2, "");
  assert.deepEqual(apparatusLayout(unmounted).frame("mass").base, a.base);
  const remounted = mountUnit(unmounted, 2, "gauge", false, "hook");
  assert.deepEqual(apparatusLayout(remounted).frame("mass").pins, a.pins);
  const changed = structuredClone(m);
  changed.units[0].stand!.altitude! -= 18;
  changed.units[1].gauge!.extension! += 8;
  assert.equal(apparatusLayout(changed).frame("mass").base.y, a.base.y + 26);
  const seat = mountUnit(m, 2, "scale", true);
  assert.deepEqual(apparatusLayout(seat).frame("mass").base, layout.frame("scale").pins.seat);
  const spec = {figureVersion: 1 as const, marks: [m, seat]};
  assertFigureSchema(spec);
  assert.doesNotMatch(await renderSVG(compileFigure(spec)), /NaN|Infinity|<image|data-gizmo/);
});
test("new weights use free rope ends and do not overwrite existing loads", () => {
  let doc = {...m, units: m.units.slice(0, 2), guides: [] as NonNullable<ApparatusSceneMark["guides"]>};
  for (const side of ["leftRope", "rightRope", "hook"]) {
    const {next} = addApparatusPart(doc, "load", "wheel");
    assert.equal(next.units.at(-1)!.hang?.at, side);
    apparatusLayout(next);
    doc = {...doc, units: next.units};
  }
});

test("solenoid quarter turns end on the lead pins regardless of winding count or orientation", () => {
  for (const turns of [1, 2, 5, 17, 96])
    for (const reverse of [false, true]) {
      const m: ApparatusSceneMark = {
        type: "apparatusScene",
        x: 0,
        y: 0,
        units: [
          {
            id: "coil",
            x: 100,
            y: 80,
            width: 78,
            height: 42,
            kind: "solenoid",
            coil: {turns, reverse, startLead: 47, endLead: 51},
          },
        ],
        guides: [{from: {unit: "coil", pin: "leadA"}, to: {unit: "coil", pin: "leadB"}}],
      };
      assertFigureSchema({figureVersion: 1, marks: [m]});
      const {units, guides} = apparatusLayout(m),
        r = units[0].rig;
      assert.ok(r?.kind === "solenoid");
      assert.equal(r.arcs.length, 4 * turns - 2);
      assert.equal(r.arcs[0].front, !reverse);
      assert.equal(r.point(0).x, guides[0].a.x);
      assert.ok(Math.abs(r.point(r.arcs.length).x - guides[0].b.x) < 1e-8);
      assert.deepEqual(guides[0].a, {x: 61, y: 106});
      assert.deepEqual(guides[0].b, {x: 139, y: 110});
    }
});
