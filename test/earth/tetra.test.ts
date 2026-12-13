import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {tetraLayout} from "../../src/earth/tetra-geometry.js";
import {changeTetra, makeTetra, removeTetraPart, shiftVertices, tetraPreset, tetraSheet} from "../../src/earth/tetra-edit.js";

test("shared basal sites occur once in every chain, ring and sheet", () => {
  for (const preset of ["single", "chain", "double", "ring", "sheet", "cluster"] as const) {
    const m = makeTetra(210, 149, 1, preset);
    const {units, vertices, left, right, top, bottom} = tetraLayout(m);
    assert.equal((left + right) / 2 + m.x, 210);
    assert.equal((top + bottom) / 2 + m.y, 149);
    const shared = vertices.filter((q) => q.units.length === 2);
    assert.equal(3 * units.length, vertices.length + shared.length);
    if (preset === "chain") assert.equal(shared.length, units.length - 1);
    if (preset === "ring") {
      assert.equal(shared.length, 6);
      assert.equal(vertices.length, 12);
      assert.ok(units.every((q) => q.points.filter((p) => p.units.length === 2).length === 2));
    }
    for (const vertex of shared) {
      const neighbours = units.filter((t) => t.points.includes(vertex));
      assert.equal(neighbours.length, 2);
    }
  }
});
test("a shifted shared oxygen moves both neighbours in screen space after rotation", () => {
  const m = makeTetra(185, 195, 1, "double");
  for (const angle of [0, 90, -90, 35]) {
    m.rotation = angle;
    const q = tetraLayout(m),
      v = q.vertices.find((v) => v.units.length === 2)!;
    const next = {...m, shifts: shiftVertices(m, [v], 15, -10)};
    const changed = tetraLayout(next);
    const moved = changed.byKey.get(v.key)!;
    assert.ok(Math.abs(moved.x - v.x - 15) < 0.001 && Math.abs(moved.y - v.y + 10) < 0.001);
    assert.equal(changed.units.filter((unit, i) => Math.abs(unit.x - q.units[i].x) > 1).length, 2);
    assert.deepEqual(removeTetraPart(next, "vertex:" + v.key).shifts, []);
    const sheet = tetraSheet(m, ["marks", 0]);
    assert.equal(sheet.rows.length, q.vertices.length);
    const row = q.vertices.indexOf(v);
    assert.throws(() => sheet.write({row, col: 1}, [["1"]]), /공유/);
    const [[, shifts]] = sheet.write({row, col: 2}, [["1.3", "0.4"]]);
    assert.deepEqual(shifts, [{u: v.u, v: v.v, x: 1.3, y: 0.4}]);
  }
});
test("a shortened chain cannot lose all its units, and all three styles emit vector geometry", async () => {
  const m = makeTetra(152, 146);
  const first = removeTetraPart(m, "unit:0:0");
  const next = changeTetra(first, {chains: 1, rows: 1});
  assert.equal(tetraLayout(next).units.length, 1);
  assert.equal(removeTetraPart(next, "unit:0:0"), next);
  const sheet = tetraPreset(first, "cluster");
  assert.equal(tetraLayout(sheet).units.length, 24);
  for (const style of ["spheres", "faces", "rods"] as const) {
    const spec = {figureVersion: 1 as const, width: 320, height: 320, marks: [{...sheet, style}]};
    assertFigureSchema(spec);
    const svg = await renderSVG(compileFigure(spec));
    assert.doesNotMatch(svg, /NaN|Infinity|undefined|data-gizmo|<image/);
  }
});
