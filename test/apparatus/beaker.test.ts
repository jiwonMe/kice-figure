import assert from "node:assert/strict";
import test from "node:test";
import type {VesselSystemMark} from "../../src/apparatus/vessel-types.js";
import {beakerProfile, dividerPoint} from "../../src/apparatus/vessel-geometry.js";
import {beakerSheet, withShape, withAxis} from "../../src/apparatus/vessel-edit.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";

const m: VesselSystemMark = {
  type: "vesselSystem",
  x: 10,
  y: 20,
  vessels: [
    {
      id: "A",
      shape: "box",
      x: 0,
      y: 0,
      width: 135,
      height: 160,
      open: "top",
      lip: 8,
      radius: 13,
      chambers: [{text: ""}, {text: "100 mL", fill: "#ddd"}],
      dividers: [{kind: "surface", at: 0.46, thickness: 1}],
    },
  ],
};
test("beaker surfaces respect both rounded corners, even near the bottom", async () => {
  const v = m.vessels[0],
    profile = beakerProfile(v);
  assert.equal(profile.inset(100), 0);
  assert.equal(profile.inset(160), 13);
  const d = {kind: "surface" as const, at: 0.973, thickness: 1};
  const a = dividerPoint(v, d, 0),
    b = dividerPoint(v, d, 1);
  assert(a.x > 0 && b.x < v.width);
  assert.equal(a.x + b.x, 135);
  assert.equal(withAxis(v, "x").lip, undefined);
  assert.equal(withShape({...v, dividers: [], chambers: [{text: ""}]}, "round").lip, undefined);
  const spec = {figureVersion: 1 as const, marks: [{...m, vessels: [{...v, dividers: [d]}]}]};
  assertFigureSchema(spec);
  assert.doesNotMatch(await renderSVG(compileFigure(spec)), /NaN|Infinity|data-gizmo/);
});
test("the beaker grid stores a fill fraction from the bottom without changing the solution label", () => {
  const sheet = beakerSheet(m, ["marks", 2])!;
  assert.equal(sheet.rows[0][1]?.value, 54);
  const [[path, value]] = sheet.write({row: 0, col: 1}, [["75"]]);
  assert.deepEqual(path, ["marks", 2, "vessels"]);
  const result = value as VesselSystemMark["vessels"];
  assert.equal(result[0].dividers![0].at, 0.25);
  assert.deepEqual(result[0].chambers, m.vessels[0].chambers);
  assert.throws(() => sheet.write({row: 0, col: 1}, [["110"]]), /액면/);
  assert.equal(m.vessels[0].dividers![0].at, 0.46);
});
