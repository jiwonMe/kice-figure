import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {dialsFor} from "../../src/math/dials.js";
import {coordinates, length} from "../../src/math/coordinates.js";
import {inspectMath} from "../../src/math/inspect.js";
import {renderMathSync} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";
import {linkableAxes} from "../../src/math/coordinate-links.js";
import {controlValues, writeControlValues} from "../../src/math/motion/control-values.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {solvedSource} from "../../src/math/relations/solve.js";
import {relations} from "../../src/math/relations/spec.js";
import type {MathDiagramMark, Vec} from "../../src/math/types.js";

const input = readFileSync("test/math/fixtures/relations.kicedraw", "utf8");
const original = "eq: EqualLength(A, B, C, D)";
const make = (...rules: string[]) => input.replace(original, rules.map((r, i) => "eq" + i + ": " + r).join("\n"));
const mark = (dsl: string): MathDiagramMark => ({type: "mathDiagram", x: 0, y: 0, width: 840, dsl});
function points(dsl: string) {
  const m = mark(dsl);
  const print = renderMathSync(m, true);
  const ins = inspectMath(m, print, false);
  const c = coordinates(ins.frame!, print.scene);
  return Object.fromEntries(Object.entries(ins.points).map(([id, p]) => [id, c.world(p)]));
}
function close(n: number, x: number, eps = 2e-6) {
  assert(Math.abs(n - x) < eps, n + " ≠ " + x);
}
function angle(a: Vec, v: Vec, b: Vec) {
  const u = {x: a.x - v.x, y: a.y - v.y},
    w = {x: b.x - v.x, y: b.y - v.y};
  return (Math.atan2(Math.abs(u.x * w.y - u.y * w.x), u.x * w.x + u.y * w.y) * 180) / Math.PI;
}
const frame = readSource(input).frame!;
test("resolve equal lengths before printing and inspecting. Keep equations, comments and intermediate objects", () => {
  const m = mark(input);
  const print = renderMathSync(m, true);
  assert(print.solvedDsl);
  assert.equal(print.solvedDsl, solvedSource(input));
  assert.equal(print.svg, renderMathSync(mark(print.solvedDsl), true).svg);
  assert.equal(solvedSource(print.solvedDsl), print.solvedDsl);
  assert.equal(print.solvedDsl.replace(/^D: FreePoint\([^)]+\)/m, "D: FreePoint(3, 4)"), input);
  const {A, B, C, D, T, H} = points(input);
  close(length(A, B), length(C, D));
  close(T.x, D.x / 2);
  close(T.y, (D.y + 3) / 2);
  close(H.x, D.x);
  close(H.y, 0);
  const plain = make();
  assert.equal(solvedSource(plain), plain);
  assert.equal(renderMathSync(mark(plain), true).solvedDsl, undefined);
});
test("the last independent endpoint follows both ratio syntaxes and either direction of a line", () => {
  for (const suffix of ["n=3, m=2", "r=1.5"]) {
    const {A, B, C, D} = points(make("RatioLength(A,B,C,D," + suffix + ")"));
    close(length(A, B) / length(C, D), 1.5);
    assert.deepEqual(C, {x: 0, y: 3});
  }
  assert.deepEqual(points(make("ParallelConstraint(A,B,C,D)")).D, {x: 3, y: 3});
  assert.deepEqual(points(make("PerpendicularConstraint(A,B,C,D)")).D, {x: 0, y: 4});
  const p = points(make("EqualLength(A,B,C,B)"));
  close(length(p.A, p.B), length(p.C, p.B));
  assert.deepEqual(p.B, {x: 4, y: 0});
});
test("fixed and equal angles preserve their original half-plane", () => {
  for (const unit of ["deg=30", "rad=" + Math.PI / 6]) {
    const {A, B, D} = points(make("FixedAngle(B,A,D," + unit + ")"));
    close(angle(B, A, D), 30, 1e-5);
    assert(D.y > 0);
    const other = points(make("FixedAngle(B,A,D," + unit + ")").replace("Point(3, 4)", "Point(3, -1)"));
    assert(other.D.y < 0);
  }
  const v = points(make("EqualAngle(A,B,C,B,C,D)"));
  close(angle(v.A, v.B, v.C), angle(v.B, v.C, v.D), 1e-5);
});
test("combine independent circles, lines and rays at their nearest common point and reject contradictions", () => {
  const width = "EqualLength(A,B,C,D)";
  assert.deepEqual(points(make(width, "ParallelConstraint(A,B,C,D)")).D, {x: 4, y: 3});
  assert.deepEqual(points(make(width, "PerpendicularConstraint(A,B,C,D)")).D, {x: 0, y: 7});
  const p = points(make(width, "EqualLength(A,B,A,D)"));
  assert(p.D.x > 0);
  close(p.D.y, 1.5);
  close(length(p.A, p.D), 4);
  const q = points(make(width, "FixedAngle(A,C,D,deg=40)"));
  close(angle(q.A, q.C, q.D), 40, 1e-5);
  close(length(q.C, q.D), 4);
  const cross = points(make("ParallelConstraint(A,B,C,D)", "FixedAngle(B,A,D,deg=45)"));
  assert.deepEqual(cross.D, {x: 3, y: 3});
  assert.throws(() => solvedSource(make(width, "RatioLength(A,B,C,D,r=2)")), /eq0.*함께/);
  assert.throws(() => solvedSource(make("RatioLength(A,B,C,D,n=0,m=4)")), /양수/);
  assert.throws(() => solvedSource(make("FixedAngle(A,B,C,deg=200)")), /180/);
  assert.throws(() => solvedSource(make("EqualAngle(A,B,C,A,B,G)")), /점 G/);
});
test("a linked endpoint gets an angle or length control. Drag to the antipode or edit a dependent midpoint", () => {
  const before = solvedSource(input);
  const s = readSource(before);
  assert.deepEqual(linkableAxes(s, ["C", "D"]), []);
  assert.deepEqual(linkableAxes(s, ["A", "B"]), ["x", "y"]);
  const first = studyPoint(mark(before), "D", frame, {zoom: 1})!.drives[0];
  const controls = controlValues(s, "D", first);
  assert.equal(controls[0].unit, "°");
  const dials = dialsFor(before, ["D"]);
  assert.equal(
    dials.numbers.some((q) => q.name === "점 X" || q.name === "점 Y"),
    false,
  );
  assert.equal(dials.numbers[0].name, "C 중심 방향각");
  close(dials.numbers[0].value, (Math.atan(1 / 3) * 180) / Math.PI);
  const right = writeControlValues(s, controls, ["0"])!;
  const {C, D} = points(right);
  assert.deepEqual(D, {x: 4, y: 3});
  const next = solveMotion(mark(right), {ids: ["D"], frame, delta: {x: -480, y: 0}});
  assert.deepEqual(points(next.dsl).D, {x: -4, y: 3});
  assert.equal(next.dsl, solvedSource(next.dsl));
  const reach = make("FixedAngle(B,A,D,deg=60)");
  const g = studyPoint(mark(reach), "D", frame)!.drives[0];
  assert.equal(g.inputs[0].field, "reach");
  const linked = solveMotion(mark(before), {ids: ["T"], frame, delta: {x: -22, y: 18}});
  assert(linked.distance > 24);
  const p = points(linked.dsl);
  close(length(p.C, p.D), length(p.A, p.B));
  close(length(p.T, p.D), 2);
  assert.deepEqual(C, {x: 0, y: 3});
});
test("conditions on constructed endpoints preserve shared anchors and avoid replacing constructors", () => {
  const t = make("EqualLength(A,B,C,T)");
  const solved = solvedSource(t);
  const p = points(solved);
  close(length(p.C, p.T), 4);
  assert.equal(solved, solvedSource(solved));
  const after = solveMotion(mark(solved), {ids: ["T"], frame, delta: {x: -32, y: -28}});
  const q = points(after.dsl);
  close(length(q.C, q.T), 4);
  assert(length(q.T, p.T) > 0.2);
  assert.deepEqual(q.C, p.C);
  assert.match(after.dsl, /T: MidPoint\(C, D\)/);
  assert.match(after.dsl, /eq0: EqualLength\(A,B,C,T\)/);
  assert.equal(relations(readSource(after.dsl))[0].target, "T");
  const derived = make("EqualLength(A,M,C,D)");
  close(length(points(derived).D, p.C), 2);
  assert.equal(studyPoint(mark(derived), "D", frame)!.drives[0].inputs[0].field, "bearing");
});
test("intersect a constrained segment with a circle using the path's own parameter", () => {
  const path = make("EqualLength(A,B,A,P)").replace(
    "---constraints---",
    "P: PointOnPath(CD, t=0.2)\n---constraints---",
  );
  const solved = solvedSource(path);
  assert.equal(solved.replace(/P: PointOnPath\(.+$/m, "P: PointOnPath(CD, t=0.2)"), path);
  const {A, B, P} = points(solved);
  close(length(A, B), length(A, P));
  const outside = path.replace("Point(4, 0)", "Point(8, 0)");
  assert.throws(() => solvedSource(outside), /조건/);
});
