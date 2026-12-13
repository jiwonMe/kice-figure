import assert from "node:assert/strict";
import test from "node:test";
import {makeWind, resizeWind, removeWindPart, windMode, windSheet, editWindCell} from "../../src/earth/wind-edit.js";
import {windLayout} from "../../src/earth/wind-geometry.js";
import {northPath} from "../../src/graphics/diagram-vector.js";
import type {WindFieldMark} from "../../src/earth/wind-types.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";

const m: WindFieldMark = {
  type: "windField",
  x: 67,
  y: 98,
  pitchX: 44,
  pitchY: 65,
  scale: 3,
  samples: [
    [
      [0, 10, 0.5],
      [90, 15],
    ],
    [[180, 0], null],
  ],
  reference: {x: 1, y: 90, speed: 5, label: {text: "5 m/s"}},
};
test("flow arrows reverse into upwind barbs while offsets, cloud cover and calm readings are preserved", () => {
  const {cells, reference} = windLayout(m);
  assert.equal(cells.length, 3);
  assert.equal(cells[0].a.x, -15);
  assert.equal(cells[0].b.x, 15);
  assert.equal(cells[1].b.y, -22.5);
  assert.equal(cells[2].length, 0);
  assert.equal(reference?.length, 15);
  const v = windMode(m, "barb");
  const {cells: barbs} = windLayout(v);
  assert.equal(barbs[0].angle, -180);
  assert.equal(barbs[1].angle, -90);
  assert.ok(barbs[0].fill.endsWith("Z"));
  assert.equal(barbs[0].count, 4);
  assert.equal(barbs[1].count, 6);
  assert.equal(barbs[0].b.x, -38);
  assert.equal(windMode(v, "arrow").samples[0][1]?.[0], 90);
  assert.equal(v.samples[1][1], null);
  assert.equal(removeWindPart(m, "cell:0:1").samples[0][1], null);
  assert.equal(removeWindPart(m, "reference").reference, undefined);
  assert.deepEqual(editWindCell([45, 1], 4, 7), [45, 1, 0, 0, 7]);
  const larger = resizeWind(m, 3, 4);
  assert.deepEqual(larger.samples[1], [[180, 0], null, null, null]);
  assert.throws(() => resizeWind(m, 200, 120), RangeError);
  assert.throws(() => windLayout({...m, samples: [[[0, 0]], []]}));
});
test("a wind sheet can edit or blank whole observations without shifting grid sites", () => {
  const e = windSheet(m, ["w"]);
  const start = {row: 2, col: 2};
  const next = e.write(start, [
    ["", ""],
    ["42", "7", ".5", "12", "0"],
  ])[0][1];
  assert.deepEqual(next, [m.samples[0], [null, [42, 7, 0.5, 12, 0]]]);
  assert.throws(
    () =>
      e.write(start, [
        ["14", "1.5"],
        ["0", "-3"],
      ]),
    /D4/,
  );
  assert.throws(() => e.write(start, [["0", "2", "2"]]), /E3/);
  assert.throws(() => e.write({row: 1, col: 0}, [["2"]]), /A2/);
  assert.deepEqual(m.samples[1], [[180, 0], null]);
  assert.throws(() => windSheet(windMode(m, "barb"), []).write(start, [["20", "195"]]));
});
test("dense vector fields stay native and scalable, with a rotatable north symbol", async () => {
  assert.equal(northPath({x: 0, y: 0}, {x: 0, y: -100}), "M0,0L0,-100L-33.4,-30L12.7,-30");
  const v = makeWind(230, 140);
  const mark = {...windMode(m, "barb"), annotations: [{kind: "north", x: 150, y: 34, x2: 150, y2: 0}]};
  const svg = await renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, marks: [v, mark]})));
  assert.doesNotMatch(svg, /NaN|Infinity|<image/);
  assert.throws(() => assertFigureSchema({figureVersion: 1, marks: [{...m, samples: [[[90, 4, 1.12]]]}]}));
});
