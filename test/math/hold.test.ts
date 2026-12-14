import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {removeRows, setFrame} from "../../src/math/edit.js";
import {inspectMath} from "../../src/math/inspect.js";
import {mathPresets} from "../../src/math/presets.js";
import {renderMathSync} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";
import {pointMotions} from "../../src/math/motion/inputs.js";
import {controlValues} from "../../src/math/motion/control-values.js";
import {dragInputs, setDragSetting} from "../../src/math/motion/drag-settings.js";
import {heldPoints, setHold, holdName} from "../../src/math/motion/hold.js";
import {pointIntent} from "../../src/math/motion/intent.js";
import {solveMotion, type MotionRequest} from "../../src/math/motion/solve.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {solvedSource} from "../../src/math/relations/solve.js";
import {length} from "../../src/math/coordinates.js";
import type {MathDiagramMark, Vec} from "../../src/math/types.js";

function draw(dsl: string) {
  const m: MathDiagramMark = {type: "mathDiagram", x: 0, y: 0, width: 710, dsl};
  const s = readSource(dsl),
    motions = pointMotions(s);
  const print = renderMathSync(m, true);
  const inspection = inspectMath(m, print),
    frame = inspection.frame!;
  const study = (id: string, zoom?: number) => studyPoint(m, id, frame, zoom ? {zoom} : undefined)!.drives[0];
  const move = (id: string, delta: Vec = {x: 14, y: 16}, extra: Partial<MotionRequest> = {}) =>
    solveMotion(m, {ids: [id], delta, frame, ...extra});
  const hold = (id: string, held?: string[]) => draw(setHold(s, motions, id, held));
  return {s, m, print, study, inspection, motions, move, hold, pts: inspection.points};
}
type View = ReturnType<typeof draw>;
const triangle = mathPresets.mathTriangle.dsl,
  centroid = mathPresets.mathCentroid.dsl,
  circle = mathPresets.mathCircle.dsl;
function shift(a: View, b: View, id: string, x = 0, y = 0, eps = 0.00001) {
  const p = a.pts[id],
    q = b.pts[id];
  const error = Math.hypot(q.x - p.x - x, q.y - p.y - y);
  assert(error < eps, id + " was off by " + error + " px");
}

test("a hold is scoped to the inverse of one point. The saved input selection and print survive switching and release", () => {
  const v = draw(centroid),
    dsl = setDragSetting(v.s, v.motions.get("M")!, ["C.x"]);
  const original = draw(dsl),
    m = original.hold("M", ["G"]);
  assert.equal(m.print.svg, original.print.svg);
  assert.equal(m.hold("M").m.dsl, dsl);
  assert.deepEqual(heldPoints(m.s, "M"), ["G"]);
  assert.equal(m.study("M").name, holdName);
  const changed = setDragSetting(m.s, m.motions.get("M")!, ["B.x"]);
  assert.doesNotMatch(changed, /# hold |C\.x/);
  assert.equal(draw(changed).study("M").inputs[0].owner, "B");
  assert.deepEqual(heldPoints(readSource(setDragSetting(m.s, m.motions.get("M")!)), "M"), ["G"]);
  assert.equal(m.study("G").held, undefined);
  assert.deepEqual(controlValues(m.s, "M", m.study("M")), []);
  assert.deepEqual([...dragInputs(m.motions.get("M")!).keys()].sort(), ["B.x", "B.y", "C.x", "C.y"]);
  assert.equal(m.hold("M", ["B"]).m.dsl.match(/# hold /g)?.length, 1);
  const gone = removeRows(m.m.dsl, ["G"]).dsl;
  assert.doesNotMatch(gone, /# hold /);
  assert.match(gone, /# drag M:/);
  assert.doesNotMatch(removeRows(m.m.dsl, ["M"]).dsl, /# hold /);
  for (const refs of [["M"], [], ["G", "A", "G"], ["AB"], ["missing"]]) assert.throws(() => m.hold("M", refs));
  assert(!pointMotions(readSource("# hold M: Unknown\n" + dsl)).get("M")!.drives[0].held);
});
test("a held centroid recruits the opposite vertex. Moving the centroid with M held only edits A", () => {
  const m = draw(centroid).hold("M", ["G"]);
  const b = draw(m.move("M").dsl);
  shift(m, b, "M", 14, 16);
  shift(m, b, "G");
  shift(m, b, "A", -28, -32);
  shift(m, b, "B", 14, 16);
  shift(m, b, "C", 14, 16);
  for (const line of ["G: Centroid(A, B, C)", "M: MidPoint(B, C)"]) assert(b.m.dsl.includes(line));
  const g = draw(centroid).hold("G", ["M"]);
  assert.deepEqual(g.study("G").contributors, ["A"]);
  const c = draw(g.move("G").dsl);
  shift(g, c, "M");
  shift(g, c, "G", 14, 16);
  shift(g, c, "A", 42, 48);
  shift(g, c, "B");
  shift(g, c, "C");
});
test("a redundant set of constraints is harmless. Insufficient freedom keeps the exact DSL and never edits a held input", () => {
  const a = draw(centroid);
  for (const held of [
    ["G", "A"],
    ["B", "C"],
    ["G", "A", "B", "C"],
  ]) {
    const m = a.hold("M", held);
    assert(m.study("M").inactive);
    const blocked = m.move("M");
    assert.equal(blocked.distance, 0);
    assert.equal(blocked.dsl, m.m.dsl);
  }
  const v = a.hold("N", ["G", "M"]);
  const b = draw(v.move("N").dsl);
  shift(v, b, "N", 14, 16);
  for (const id of ["A", "G", "M"]) shift(v, b, id);
  shift(v, b, "B", -28, -32);
  shift(v, b, "C", 28, 32);
});
test("remaining projection is the reachable axis. A free vertex with a hold uses the same solve as coordinate entry", () => {
  const h = draw(triangle).hold("H", ["B", "C"]);
  assert(Math.abs(h.study("H", 2).axis!.x) > 0.9999);
  const end = draw(h.move("H").dsl);
  shift(h, end, "H", 14, 0, 0.0001);
  shift(h, end, "A", 14, 0, 0.0001);
  const v = draw(triangle).hold("A", ["H", "B", "C"]);
  const from = v.pts.A;
  const req = pointIntent(
    v.s,
    v.motions,
    {...v.print, dsl: v.m.dsl, inspection: v.inspection},
    {id: "A", part: "point"},
    ["A"],
    undefined,
    from,
    {x: from.x + 17, y: from.y - 26},
    false,
    0,
    1,
  );
  assert(typeof req !== "string");
  const next = draw(solveMotion(v.m, req).dsl);
  shift(v, next, "A", 0, -26, 0.0001);
  for (const id of ["H", "B", "C"]) shift(v, next, id);
  const exact = draw(v.move("A", {x: 0, y: 18.214}, {coordinates: "y"}).dsl);
  shift(v, exact, "A", 0, 18.214);
  shift(v, exact, "H");
});
test("supporting line and nonlinear contact point can be held without locking their parents", () => {
  const h = draw(triangle).hold("H", ["A"]);
  const next = draw(h.move("H", {x: -19, y: 7}).dsl);
  shift(h, next, "A");
  shift(h, next, "H", -19, 7);
  assert(length(next.pts.B, h.pts.B) > 2);
  // The left arc sends P past the original right margin. Use the same
  // expanded frame on each side of the position comparison.
  const c = draw(setFrame(circle, {x: -3, y: -4, width: 14, height: 8})).hold("T", ["O", "S"]);
  const d = c.study("T", 1);
  assert(d.axis && d.trajectory?.length === 2);
  const radius = length(c.pts.O, c.pts.S);
  for (const {points} of d.trajectory) for (const p of points) assert(Math.abs(length(p, c.pts.O) - radius) < 0.0001);
  for (const x of [-52, -20, 13, 43, 87]) {
    const moved = draw(c.move("T", {x, y: 3}).dsl);
    assert(length(moved.pts.T, c.pts.T) > 2);
    shift(c, moved, "S");
    shift(c, moved, "O");
    assert(Math.abs(length(moved.pts.T, moved.pts.O) - radius) < 0.0001);
    assert(moved.m.dsl.includes("T: Tangent(P, Circle(center=O, through=R), index=0)"));
  }
});
test("a held point and an equal-length condition are solved together, including after printing and reload", () => {
  const raw = readFileSync("test/math/fixtures/relations.kicedraw", "utf8");
  const a = draw(solvedSource(raw)).hold("D", ["T", "M"]);
  let b = a;
  for (const dx of [13, 9, -15, 1]) {
    const n = draw(b.move("D", {x: dx, y: 4}).dsl);
    shift(a, n, "T");
    shift(a, n, "M");
    shift(b, n, "D", dx, 4);
    assert(Math.abs(length(n.pts.A, n.pts.B) - length(n.pts.C, n.pts.D)) < 1e-6);
    assert(n.m.dsl.includes("eq: EqualLength(A, B, C, D)"));
    b = n;
  }
});
test("an explicit group gesture translates selected points together and retains per-point settings", () => {
  const a = draw(centroid).hold("M", ["G"]);
  const b = draw(a.move("M", {x: 4, y: 9}, {ids: ["M", "G"]}).dsl);
  shift(a, b, "G", 4, 9, 0.001);
  shift(a, b, "M", 4, 9, 0.001);
  assert.deepEqual(b.study("M").held, ["G"]);
});
