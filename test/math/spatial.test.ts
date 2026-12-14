import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {visibleCorners} from "../../src/math/motion/corners.js";
import {readSource} from "../../src/math/source.js";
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

test("a reference locus is available as an interactive track only, with exact ClassGeo parameters", () => {
  const mark: MathDiagramMark = {type: "mathDiagram", x: 0, y: 0, width: 785, dsl: p.mathLoci.dsl};
  const a = renderMathSync(mark, true);
  const ins = inspectMath(mark, a);
  for (const key of ["locusP", "locusQ"]) {
    assert(ins.guides?.[key].startsWith("M"));
    assert(!ins.paths[key]);
    assert(!a.scene.items.some((s) => s.kind === "path" && s.d === ins.guides?.[key]));
    assert.equal(ins.parameters?.[key].length, 49);
  }
  const next = view(mark.dsl.replace("P: PointOnPath(locusP, t=0.5)", "P: PointOnPath(locusP, t=0.625)"));
  const base = view(mark.dsl);
  near(base.points.Q, next.points.Q);
  near(base.points.A, next.points.A);
  assert(next.points.P.x - base.points.P.x > 60);
  near(next.points.P, scale(ins.parameters!.locusP[30], 800 / 785));
});

test("moving the upper centre leaves the lower centre fixed and recalculates the hidden portions of the axes", () => {
  const a = view(p.mathSpherePair.dsl);
  const b = a.drag("A", 0, -12);
  near(a.points.B, b.points.B);
  near(diff(b.points.A, a.points.A), {x: 0, y: -12});
  near(a.points.O, b.points.O);
  assert.notDeepEqual(a.points.xBack, b.points.xBack);
  const r = Math.hypot(b.points.zFront.y - b.points.A.y);
  for (const id of ["xFront", "xBack", "yFront", "yBack"]) {
    const v = diff(b.points[id], b.points.A);
    assert(Math.abs(Math.hypot(v.x, v.y) - r) < 0.01);
  }
  assert.equal(b.items.filter((q) => q.kind === "path" && q.gradient).length, 2);
});

test("unmarked corners are grabbable, straight joins, guides and short right-angle ticks stay out of the way", () => {
  const s = readSource(
    [
      "AB: Segment(A -> B)",
      "BC: Segment(B -> C)",
      "CD: Segment(C -> D)",
      "DE: Segment(D -> E)",
      "BF: Segment(B -> F)",
      "---annotations---",
      "aux: Annotation(BF, visible=true, isGuide=true)",
    ].join("\n"),
  );
  const points = {
    A: {x: 0, y: 0},
    B: {x: 50, y: 0},
    C: {x: 130, y: 0},
    D: {x: 130, y: 80},
    E: {x: 120, y: 80},
    F: {x: 50, y: 80},
  };
  assert.deepEqual([...visibleCorners(s, points, 1)], ["C"]);
});

test("regular tetrahedron handles rotate the equator and retain exact intersections a third of the way down", () => {
  const a = view(p.mathTetrahedron.dsl);
  const b = a.drag("B", 35, -6);
  near(a.points.A, b.points.A);
  assert(b.points.B.x > a.points.B.x + 20);
  const c = b.drag("P", 12, 20);
  for (const [u, v] of [
    ["B", "P"],
    ["C", "Q"],
    ["D", "R"],
  ]) {
    assert(c.study(v).primary);
    near(diff(c.points[v], c.points.A), scale(diff(c.points[u], c.points.A), 1 / 3));
  }
});

function geometry(exam: string, question = 28): string {
  const file = `examples/reference/${exam}-math_geo-Q${question}-F01.figure.json`;
  return JSON.parse(readFileSync(file, "utf8")).marks[0].dsl;
}

test("moving B on the upper half of the common circle leaves the spheres and chord in place", () => {
  const a = view(geometry("2024-SEP"));
  const b = a.drag("B", 30, 0);
  for (const id of ["A", "M", "P", "Q"]) near(b.points[id], a.points[id]);
  near(diff(b.points.M, b.points.P), diff(b.points.Q, b.points.M));
  assert(b.points.B.x - a.points.B.x > 20);
  assert(b.points.B.y < b.points.M.y);
});

test("moving the ellipse intersection controls the angle, keeps H on FQ and drops P onto H", () => {
  const a = view(geometry("2024-CSAT"));
  const b = a.drag("Q", 0, 10);
  const {A, B, F, G, H, K, P, Q} = b.points;
  near(A, a.points.A);
  near(B, a.points.B);
  near(diff(G, K), diff(K, F));
  assert(Q.y > a.points.Q.y + 6);
  assert(Math.abs(H.x - P.x) < 0.01 && P.y < H.y);
  assert(F.x < H.x && H.x < Q.x);
  near(diff(H, F), scale(diff(Q, F), (H.x - F.x) / (Q.x - F.x)));
});

test("rotating the projected diameter preserves a right angle and the 8 to 6 ratio across visibility changes", () => {
  const dsl = geometry("2025-CSAT");
  const length = (p: Vec) => Math.hypot(p.x, p.y / 0.4196);
  for (const turn of [-30, 0, 65, 90, 150, 180, 225, 270, 315]) {
    const {A, B, C, K} = view(setInputs(dsl, {turn})).points;
    near(diff(A, K), diff(K, C));
    const r = length(diff(A, K));
    assert(Math.abs(length(diff(A, B)) / r - 1.6) < 0.001);
    assert(Math.abs(length(diff(B, C)) / r - 1.2) < 0.001);
  }
});

test("moving the foot of the normal changes the section without shifting the sphere", () => {
  const a = view(geometry("2027-CSAT", 30));
  const {A, B, C, D, H, O} = a.drag("H", 0, -12).points;
  near(O, a.points.O);
  near(diff(H, a.points.H), {x: 0, y: -12});
  near(diff(A, H), diff(H, B));
  near(diff(C, D), scale(diff(H, O), 2));
  assert(Math.abs(B.x - H.x) > Math.abs(a.points.B.x - a.points.H.x));
});
