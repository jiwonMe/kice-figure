import assert from "node:assert/strict";
import test from "node:test";
import {relatedPresets} from "../../src/assistant/native.js";
import {inspectMath} from "../../src/math/inspect.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {setInputs} from "../../src/math/parameters.js";
import {mathPresets as p} from "../../src/math/presets.js";
import {renderMathSync} from "../../src/math/render.js";
import type {Vec, MathDiagramMark} from "../../src/math/types.js";

function view(dsl: string) {
  const mark: MathDiagramMark = {type: "mathDiagram", x: 0, y: 0, width: 800, dsl};
  const print = renderMathSync(mark, true);
  const {points, frame} = inspectMath(mark, print);
  return {
    points,
    items: print.scene.items,
    study: (id: string) => studyPoint(mark, id, frame!)!,
    drag: (id: string, x: number, y: number, drive?: string) =>
      view(solveMotion(mark, {ids: [id], delta: {x, y}, frame: frame!, drive}).dsl),
  };
}
function near(a: Vec, b: Vec) {
  assert(Math.hypot(a.x - b.x, a.y - b.y) < 0.01, JSON.stringify({a, b}));
}
const diff = (a: Vec, b: Vec) => ({x: a.x - b.x, y: a.y - b.y});
const scale = (p: Vec, k: number) => ({x: p.x * k, y: p.y * k});

test("dragging a projected vertex changes lengths and keeps the opposite edges parallel and equal", () => {
  const a = view(p.mathCuboid.dsl);
  assert.equal(a.study("G").drives[0].axis, null);
  const {A, B, C, D, E, F, G, H} = a.drag("G", 16, -10).points;
  near(diff(G, a.points.G), {x: 16, y: -10});
  near(A, a.points.A);
  near(diff(B, A), diff(C, D));
  near(diff(F, B), diff(E, A));
  near(diff(H, D), diff(G, C));
  near(diff(G, F), diff(D, A));
  const b = a.drag("G", 14, -9, "변수 height");
  near(b.points.C, a.points.C);
  near(diff(b.points.G, a.points.G), {x: 0, y: -9});
});

test("hexagonal section, midpoint and fill move with the origin, resizing keeps the anchor still", () => {
  const a = view(p.mathHexPrism.dsl);
  assert.deepEqual(
    a
      .study("I")
      .drives[0].inputs.map((v) => v.field)
      .sort(),
    ["heightSq", "side"],
  );
  const b = a.drag("I", 17, -12);
  const {B, E, F, M, C, D, O} = b.points;
  near(a.points.B, B);
  near(diff(b.points.I, a.points.I), {x: 17, y: -12});
  near(diff(E, M), diff(M, F));
  near(diff(E, O), diff(O, B));
  near(diff(D, C), diff(O, B));
  const t = b.drag("B", -36, 30);
  for (const id of ["B", "M", "G", "I", "L"]) near(diff(t.points[id], b.points[id]), {x: -36, y: 30});
  const shade = t.items.find((q) => q.fill === "#d9d9d9")!;
  assert(shade?.kind === "path");
  const vertices = Array.from(shade.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g), (m) => ({x: +m[1], y: +m[2]}));
  assert.equal(vertices.length, 3);
  for (const id of ["G", "M", "I"]) {
    const p = t.points[id];
    assert(vertices.some((v) => Math.hypot(p.x - v.x, p.y - v.y) < 0.01));
  }
});

test("a square frustum shares its centre axis and scales both pairs of upper edges", () => {
  const {A, B, C, D, E, F, G, H} = view(setInputs(p.mathFrustum.dsl, {upper: 3, lower: 6})).points;
  for (const [upper, lower] of [
    [diff(B, A), diff(F, E)],
    [diff(C, B), diff(G, F)],
    [diff(D, C), diff(H, G)],
    [diff(A, D), diff(E, H)],
  ])
    near(upper, scale(lower, 0.5));
  assert.equal(relatedPresets("직육면체의 대각선")[0], "mathCuboid");
  assert.equal(relatedPresets("정육각기둥의 단면")[0], "mathHexPrism");
  assert.equal(relatedPresets("정사각뿔대를 그려 줘")[0], "mathFrustum");
});

test("the default cylinder gesture turns the diameter without changing either radius or the top rim", () => {
  const a = view(p.mathCylinder.dsl);
  assert.equal(relatedPresets("원기둥의 한 지름")[0], "mathCylinder");
  const turn = a.study("B").drives[0];
  assert.deepEqual(turn.tracks, ["nearRim", "farRim"]);
  assert.equal(turn.name, "변수 turn");
  assert.equal(a.study("T").drives[0].name, "변수 height");
  assert(a.study("C").drives.some((d) => d.name === "변수 height"));
  const b = a.drag("B", -45, 15);
  near(b.points.O, a.points.O);
  near(b.points.R, a.points.R);
  near(b.points.T, a.points.T);
  near(diff(b.points.O, b.points.A), diff(b.points.B, b.points.O));
  near(diff(b.points.C, b.points.B), diff(b.points.T, b.points.O));
  assert(b.points.B.x < a.points.B.x - 25);
  const unchanged = view(p.mathCylinder.dsl + "\n# drag B: missing along R\n");
  assert.deepEqual(unchanged.study("B").drives, a.study("B").drives);
});
test("a chosen projected diameter still represents a true circle when the viewing angle changes", () => {
  const tilt = 0.52;
  const b = view(setInputs(p.mathCylinder.dsl, {tilt, turn: -36})).points;
  const r = b.R.x - b.O.x;
  near(diff(b.O, b.A), {x: r * Math.cos(Math.PI / 5), y: r * tilt * Math.sin(Math.PI / 5)});
  near(diff(b.B, b.O), diff(b.O, b.A));
});
