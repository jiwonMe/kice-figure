import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../../src/index.js";
import {
  addFieldLine,
  changePoleShape,
  fluxBounds,
  fluxSheet,
  removeFluxPart,
  splitReflections,
} from "../../../src/physics/electricity/flux-edit.js";
import {fluxLayout} from "../../../src/physics/electricity/flux-geometry.js";
import {makeFieldLines} from "../../../src/physics/electricity/flux-presets.js";
import type {DiagramPoint} from "../../../src/graphics/diagram-types.js";
import {bendProcess} from "../../../src/drawing/directed-curve.js";
import type {FieldLinesMark} from "../../../src/physics/electricity/flux-types.js";

const near = (a: DiagramPoint, b: DiagramPoint) =>
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-7, JSON.stringify({a, b}));

test("splitting field lines preserves tangents, directions and attachments on both rotated axes", () => {
  for (const pattern of ["opposite", "like", "round", "charges"] as const) {
    const m = makeFieldLines(pattern, 0, 0);
    for (const angle of [-90, 0, 38, 156.5]) {
      const scene = {...m, angle};
      const before = fluxLayout(scene);
      for (const [i, curves] of before.families.entries()) {
        const split = splitReflections(scene, i);
        const copy = fluxLayout(split);
        assert.equal(copy.families.length, m.lines.length + curves.length - 1);
        for (const [k, c] of curves.entries()) {
          const v = copy.families[i + k][0];
          near(c.a, v.a);
          near(c.b, v.b);
          near(c.segment.c, v.segment.c);
          near(c.segment.d, v.segment.d);
          assert.equal(c.reverse, v.reverse);
          const bend = bendProcess(c, 0.31, 13, -7),
            moved = structuredClone(scene);
          Object.assign(moved.lines[i], {out: c.unmirror(bend.out), in: c.unmirror(bend.in)});
          const point = c.segment.at(0.31);
          near(fluxLayout(moved).families[i][k].segment.at(0.31), {x: point.x + 13, y: point.y - 7});
        }
      }
    }
  }
});
test("dragging a connected end clamps its position on the chosen edge of a bar or a round cap", () => {
  const m = makeFieldLines("round", 0, 0);
  const {raw, slide} = fluxLayout(m);
  for (const c of m.lines)
    for (const q of [c.from, c.to]) {
      near(raw(slide(q, raw(q))), raw(q));
    }
  const a = {pole: "first" as const, at: 0};
  near(raw(slide(a, {x: -m.gap / 2, y: 0})), {x: -m.gap / 2, y: 0});
  assert.deepEqual(slide({edge: "top"}, {x: 300, y: 100}), {edge: "top", at: 1});
  const bar = fluxLayout({...m, shape: "bar"});
  assert.deepEqual(bar.slide(a, {x: 400, y: -500}), {pole: "first", at: -1});
  const test = changePoleShape({...m, shape: "bar", gap: 2}, "point");
  const bounds = fluxBounds(test);
  assert.equal(test.gap, m.poleWidth);
  assert.doesNotThrow(() => fluxLayout({...test, length: bounds.minLength}));
  assert.throws(() => fluxLayout({...test, gap: 1}), /separate/);
});
test("a field-line family is editable as a unit, including the last remaining line", async () => {
  const m = makeFieldLines("opposite", 0, 0);
  const {next, key} = addFieldLine(m);
  assert.deepEqual(removeFluxPart(next, key), m);
  assert.equal(removeFluxPart({...m, lines: [m.lines[0]]}, "lines:L1").lines.length, 0);
  assert.throws(() => fluxLayout({...m, lines: [m.lines[0], m.lines[0]]}), /Duplicate/);
  const s = fluxSheet(m, ["marks", 0]);
  assert.throws(() => s.write({row: 0, col: 1}, [["1.2"]]), /위치/);
  assert.throws(() => s.write({row: 0, col: 2}, [["-1"]]), /크기/);
  const lines = s.write({row: 0, col: 1}, [["0.4", "9", "1.3"]])[0][1] as FieldLinesMark["lines"];
  const spec = {figureVersion: 1 as const, marks: [{...m, lines}]};
  assertFigureSchema(spec);
  assert.equal(lines[0].at, 0.4);
  assert.equal(m.lines[0].at, 0.5);
  assert.doesNotMatch(await renderSVG(compileFigure(spec)), /NaN|Infinity|<image/);
});
