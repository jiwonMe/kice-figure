import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {coordinates} from "../../src/math/coordinates.js";
import {inspectMath} from "../../src/math/inspect.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {reachedTarget, targetForPoint} from "../../src/math/motion/target.js";
import {mathPresets} from "../../src/math/presets.js";
import {renderMathSync} from "../../src/math/render.js";
import type {MathDiagramMark} from "../../src/math/types.js";

function load(dsl: string, width = 683) {
  const mark: MathDiagramMark = {type: "mathDiagram", x: 179, y: 87, dsl, width};
  const print = renderMathSync(mark, true);
  const {frame, points} = inspectMath(mark, print);
  const c = coordinates(frame!, print.scene);
  const point = (id: string) => c.world(points[id]);
  const propose = (id: string, x: string, y: string, drive?: string) =>
    targetForPoint(id, points[id], frame!, print.scene, {x, y}, drive);
  function move(id: string, x: string, y: string, drive?: string) {
    const {goal, request} = propose(id, x, y, drive)!;
    const moved = solveMotion(mark, request);
    const next = load(moved.dsl, width);
    const here = next.point(id);
    return {next, here, reached: reachedTarget(goal, here)};
  }
  return {point, move, propose, dsl};
}
test("one coordinate on a parabola leaves the other coordinate free and both projections follow", () => {
  for (const width of [280.5, 823]) {
    const v = load(mathPresets.mathFunction.dsl, width);
    const {next, here, reached} = v.move("P", "3/2", "");
    assert(reached);
    assert.deepEqual(here, {x: 1.5, y: 1.75});
    assert.deepEqual(next.point("H"), {x: 1.5, y: 0});
    assert.deepEqual(next.point("K"), {x: 0, y: 1.75});
    const rise = next.move("P", "", "1+3");
    assert(rise.reached);
    assert.deepEqual(rise.here, {x: 3, y: 4});
    const both = next.move("P", "1.5", "4");
    assert(!both.reached);
    assert(Math.abs(both.here.x ** 2 / 3 + 1 - both.here.y) < 2e-6);
  }
});
test("the selected parent, anchor, and immutable axes survive an exact midpoint request", () => {
  const v = load(mathPresets.mathCentroid.dsl);
  const change = v.move("M", "1/3", "−0.25", "B");
  assert(change.reached);
  assert.equal(change.here.x, 0.333333);
  assert.equal(change.here.y, -0.25);
  assert.deepEqual(change.next.point("C"), v.point("C"));
  assert.notDeepEqual(change.next.point("B"), v.point("B"));
  const slider = load(readFileSync("test/math/fixtures/projected-slider.kicedraw", "utf8"));
  const up = slider.move("T", "", "2.875", "A · B");
  assert(up.reached);
  for (const id of ["A", "B", "P", "T"]) assert.equal(up.next.point(id).y, 2.875);
  const across = slider.move("T", "2", "", "A · B");
  assert(!across.reached);
  assert.equal(across.next.dsl, slider.dsl);
});
test("only the requested coordinate moves along a curve, even when its support has other controls", () => {
  const v = load(readFileSync("test/math/fixtures/projected-slider.kicedraw", "utf8"));
  const off = v.move("P", "", "3");
  assert(!off.reached);
  assert.equal(off.next.dsl, v.dsl);
  const far = v.move("P", "8", "");
  assert(!far.reached);
  assert.deepEqual(far.here, v.point("B"));
  assert.throws(() => v.propose("P", "1/0", ""), /X/);
  assert.throws(() => v.propose("P", "2", "foo"), /Y/);
  assert.equal(v.propose("P", " ", ""), undefined);
});
test("a named coordinate on an exam curve changes its input but preserves the branch, frame and functions", () => {
  const a = JSON.parse(readFileSync("examples/reference/2028-SAMPLE-math_sample-Q17-F01.figure.json", "utf8")).marks[0];
  const v = load(a.dsl);
  const b = v.move("P", "7/4", "", "변수 a");
  assert(b.reached);
  assert.equal(b.here.x, 1.75);
  assert.equal(b.next.dsl.replace(/^@let: a = .*/m, "@let: a = 2"), a.dsl);
});

test("entering coordinates across a full turn resolves both extrema and the seam in either direction", () => {
  const v = load(
    mathPresets.mathBlank.dsl +
      "\nC: FreePoint(0,0)\nc: Circle(center=C, radius=2)\nP: PointOnPath(c,t=0)\nT: Projection(P onto Axis(y))",
  );
  for (const [x, y, expected] of [
    ["0", "-2", {x: 0, y: -2}],
    ["", "-2", {x: 0, y: -2}],
    ["-2", "", {x: -2, y: 0}],
    ["", "2", {x: 0, y: 2}],
  ] as const) {
    const m = v.move("P", x, y);
    assert(m.reached);
    assert.deepEqual(m.here, expected);
    assert.deepEqual(m.next.point("C"), v.point("C"));
  }
  const below = v.move("P", "0", "-2").next;
  assert.equal(below.move("P", "1", "").here.y, -1.732051);
  assert.equal(v.move("P", "1", "").here.y, 1.732051);
  const far = v.move("P", "6", "");
  assert(!far.reached);
  assert.deepEqual(far.here, v.point("P"));
  const projected = v.move("T", "", "-1");
  assert(projected.reached);
  assert.deepEqual(projected.next.point("P"), {x: 1.732051, y: -1});
  assert.match(projected.next.dsl, /PointOnPath\(c, t=0\.91/);
});
test("the angular drive keeps its centre, full turns and near branch when only one coordinate is specified", () => {
  const v = load(mathPresets.mathSemicircle.dsl.replace("angle=114", "angle=474"));
  const top = v.move("P", "0", "");
  assert(top.reached);
  assert.deepEqual(top.here, {x: 0, y: 3});
  assert.match(top.next.dsl, /P: RotatePoint\(A about O, angle=450\)/);
  assert.deepEqual(top.next.point("A"), v.point("A"));
  assert.deepEqual(top.next.point("O"), v.point("O"));
  const left = v.move("P", "", "0.5");
  assert(left.reached);
  assert.deepEqual(left.here, {x: -2.95804, y: 0.5});
});
