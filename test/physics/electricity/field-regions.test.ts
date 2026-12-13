import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../../src/index.js";
import {fieldLayout} from "../../../src/physics/electricity/field-geometry.js";
import type {FieldDiagramMark, FieldRegion} from "../../../src/physics/electricity/field-types.js";
import {momentSheet, momentValues, toggleFieldSymbol, resizeSymbolGrid} from "../../../src/physics/electricity/field-edit.js";
import {directionOf} from "../../../src/graphics/diagram-vector.js";
import {pointInside} from "../../../src/graphics/geometry-clip.js";

const region: FieldRegion = {x: -2, y: 1, width: 4, height: 2, direction: "parallel", angle: 90, columns: 5, insetX: 0};
const mark: FieldDiagramMark = {type: "fieldDiagram", x: 10, y: 60, unit: 24, regions: [region], points: []};
test("parallel vectors reach both borders even on tilted axes and follow one direction", () => {
  for (const ax of [0, 23, 162]) {
    for (const angle of [0, 90, 180, 270, 65, 76, 230.4, 23, 162]) {
      const box = fieldLayout({...mark, xAxis: {angle: ax, min: -1, max: 1}, regions: [{...region, angle}]}).regions[0];
      assert.equal(box.arrows.length, 5);
      for (const {a, b, mid, length} of box.arrows) {
        assert.ok(length > 0);
        assert.ok(pointInside(a, box.corners) && pointInside(b, box.corners) && pointInside(mid, box.corners));
        assert.ok(Math.abs(Math.sin(((directionOf(a, b) - angle) * Math.PI) / 180)) < 1e-8);
      }
    }
  }
});
test("a moment array preserves blank cells and the surviving rectangle as rows and columns change", async () => {
  const r: FieldRegion = {
    ...region,
    columns: 2,
    rows: 2,
    direction: "moments",
    moments: [90, null, 23, 112],
    angle: 45,
  };
  assert.deepEqual(momentValues(r, 3, 3), [90, null, 45, 23, 112, 45, 45, 45, 45]);
  assert.deepEqual(momentValues(r, 1, 2), [90, 23]);
  const sheet = momentSheet(r, ["regions", 0]);
  assert.deepEqual(sheet.write({row: 0, col: 1}, [["-8.5"], [""]]), [
    [
      ["regions", 0, "moments"],
      [90, -8.5, 23, null],
    ],
  ]);
  assert.throws(() => sheet.write({row: 0, col: 0}, [["0", "x"]]), /각도/);
  assert.throws(() => sheet.write({row: 0, col: 2}, [["15"]]), /범위/);
  assert.deepEqual(r.moments, [90, null, 23, 112]);
  const grid = fieldLayout({...mark, regions: [r]}).regions[0].moments;
  assert.ok(grid[0].center.x < grid[1].center.x && grid[0].center.y < grid[2].center.y);
  assert.equal(grid[1].angle, null);
  const spec = {figureVersion: 1 as const, marks: [{...mark, regions: [r]}]};
  assertFigureSchema(spec);
  assert.doesNotMatch(await renderSVG(compileFigure(spec)), /NaN|Infinity|<image/);
});
test("missing field marks retain their grid address and circular clipping never renumbers cells", () => {
  const r: FieldRegion = {
    ...region,
    direction: "out",
    columns: 3,
    rows: 3,
    insetX: 0.08,
    insetY: 0.08,
    hiddenSymbols: [0, 4, 7],
  };
  assert.deepEqual(toggleFieldSymbol(r, 4), [0, 7]);
  assert.deepEqual(toggleFieldSymbol(r, 5), [0, 4, 5, 7]);
  assert.deepEqual(resizeSymbolGrid(r, 5, 2).hiddenSymbols, [0, 6]);
  for (const ax of [0, 27, -4]) {
    const ellipse = {...r, sector: {sweep: 360}};
    const v = fieldLayout({...mark, xAxis: {angle: ax, min: -1, max: 1}, regions: [ellipse]}).regions[0];
    assert.deepEqual(
      v.symbols.map((s) => s.index),
      [1, 3, 4, 5, 7],
    );
    assert.deepEqual(
      v.symbols.filter((s) => s.visible).map((s) => s.index),
      [1, 3, 5],
    );
    for (const a of [0, 25, 54, 123, 202, 301]) {
      const pos = v.sector!.polar(a),
        q = v.sector!.unproject(pos);
      assert.ok(Math.abs(q.radius - 1) < 1e-7);
      assert.ok(Math.abs(Math.sin(((a - q.angle) * Math.PI) / 180)) < 1e-7);
    }
  }
  const section = fieldLayout({...mark, regions: [{...region, sector: {start: 40, sweep: 287}}]}).regions[0];
  assert.ok(section.arrows.length > 0);
  for (const {a, b, mid} of section.arrows) {
    for (const p of [a, b, mid]) assert.ok(pointInside(p, section.sector!.boundary));
  }
});
