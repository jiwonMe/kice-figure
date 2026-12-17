import test from "node:test";
import assert from "node:assert/strict";
import {construct, ready} from "../../src/math/construction.js";
import {rimActions} from "../../src/math/spatial/rims.js";
import {mathPresets} from "../../src/math/presets.js";
import {readSource} from "../../src/math/source.js";
import {inspectMath} from "../../src/math/inspect.js";
import {renderMathSync} from "../../src/math/render.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import type {Vec, MathDiagramMark} from "../../src/math/types.js";

const corners = [
  {x: -2, y: 1.5},
  {x: 2, y: -1.5},
  {x: 0, y: -2.25},
];
const sheet = construct(mathPresets.mathBlank.dsl, "cylinder", corners).dsl;
function inspect(dsl: string) {
  const mark: MathDiagramMark = {type: "mathDiagram", x: 0, y: 0, width: 800, dsl};
  const print = renderMathSync(mark, true);
  const {points, frame} = inspectMath(mark, print);
  return {
    points,
    items: print.scene.items,
    drag: (id: string, x: number, y: number) =>
      inspect(solveMotion(mark, {ids: [id], delta: {x, y}, frame: frame!}).dsl),
  };
}
const difference = (a: Vec, b: Vec) => ({x: a.x - b.x, y: a.y - b.y});
const near = (a: Vec, b: Vec) => assert(Math.hypot(a.x - b.x, a.y - b.y) < 0.02, JSON.stringify({a, b}));
function action(dsl: string, point: string, title: string) {
  const option = rimActions(readSource(dsl), point).find((item) => item.title === title);
  assert(option, title);
  return option.create().dsl;
}

test("cylinder uses three clicks, generates its own names and prints only its five edges", () => {
  assert(!ready("cylinder", corners.slice(0, 2)));
  assert(ready("cylinder", corners));
  assert.throws(() => construct(sheet, "cylinder", [corners[0], corners[1], corners[1]]), /폭과 높이/);
  const ink = inspect(sheet).items;
  assert.equal(ink.length, 5);
  // ClassGeo expands dashes into disjoint subpaths when generating vectors.
  assert.equal(ink.filter((p) => p.kind === "path" && (p.dash?.length || p.d.split("M").length > 2)).length, 1);
  const both = readSource(construct(sheet, "cylinder", corners).dsl);
  assert(both.byId.has("cyl2_top"));
  assert.equal(both.rows.length, both.byId.size);
});

test("cylinder controls independently change projected depth, width, height and translation", () => {
  const {points: p, drag} = inspect(sheet);
  const depth = drag("cyl1_front", 12, 14).points;
  near(difference(depth.cyl1_front, p.cyl1_front), {x: 0, y: 14});
  near(depth.cyl1_R, p.cyl1_R);
  const wide = drag("cyl1_L", -17, 9).points;
  near(difference(wide.cyl1_R, p.cyl1_R), {x: 17, y: 0});
  near(difference(wide.cyl1_Ltop, p.cyl1_Ltop), {x: -17, y: 0});
  const taller = drag("cyl1_U", 4, -8).points;
  near(difference(taller.cyl1_Ltop, p.cyl1_Ltop), {x: 0, y: -8});
  near(taller.cyl1_R, p.cyl1_R);
  const moved = drag("cyl1_O", 14, -12).points;
  for (const key of Object.keys(p)) near(difference(moved[key], p[key]), {x: 14, y: -12});
});

test("a diameter, parallel chord and projected foot remain connected while points and rims move", () => {
  for (const branch of ["near", "far"]) {
    let dsl = construct(sheet, "point", [{id: "cyl1_" + branch, t: 0.7, x: 0, y: 0}]).dsl;
    dsl = action(dsl, "A", "지름 그리기");
    dsl = construct(dsl, "point", [{id: "cyl1_top", t: 0.12, x: 0, y: 0}]).dsl;
    dsl = action(dsl, "C", "AB와 평행한 현");
    dsl = action(dsl, "D", "아래 밑면에 투영");
    const original = inspect(dsl);
    for (const [id, x, y] of [
      ["C", -15, -16],
      ["A", 8, 8],
      ["cyl1_front", 0, -12],
      ["cyl1_R", 18, 0],
      ["cyl1_U", 0, -21],
    ] as const) {
      const {A, B, C, D, H, cyl1_O: O, cyl1_U: U} = original.drag(id, x, y).points;
      near(difference(B, O), difference(O, A));
      near(difference(D, H), difference(U, O));
      const u = difference(A, B),
        v = difference(C, D);
      assert(Math.abs(u.x * v.y - u.y * v.x) < 0.001);
      if (id === "C") assert(Math.abs(D.x - original.points.D.x) > 2);
    }
  }
});
