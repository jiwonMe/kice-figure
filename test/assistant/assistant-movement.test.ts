import assert from "node:assert/strict";
import test from "node:test";
import {renderMathSync} from "../../src/math/render.js";
import {inspectMath} from "../../src/math/inspect.js";
import {mathPresets} from "../../src/math/presets.js";
import {readSource} from "../../src/math/source.js";
import {coordinates} from "../../src/math/coordinates.js";
import {solveMotion, type MotionRequest} from "../../src/math/motion/solve.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {describeMathGrip} from "../../src/assistant/math-controls.js";
import {resolveMovement} from "../../src/assistant/math-movement.js";
import {editMath, mathExample} from "../../src/assistant/math.js";
import {applyResolvedResult, applyResult, type EditScope, type Result} from "../../src/assistant/patch.js";
import type {MathDiagramMark, Frame} from "../../src/math/types.js";
import type {FigureSpec} from "../../src/types.js";

const mark = (dsl = mathPresets.mathCentroid.dsl): MathDiagramMark => ({
  type: "mathDiagram",
  x: 0,
  y: 0,
  width: 710,
  dsl,
});
const doc = (m = mark()): FigureSpec => ({figureVersion: 1, marks: [m]});
const path = "/marks/0/dsl";
const patch = (...values: unknown[]): Result => ({
  summary: "",
  done: false,
  patch: values.map((value) => ({op: "replace", path, value})),
});
function show(m: MathDiagramMark) {
  const print = renderMathSync(m, true);
  const inspection = inspectMath(m, print),
    frame = inspection.frame!;
  const point = (k: string) => coordinates(frame, print.scene).world(inspection.points[k]);
  return {dsl: m.dsl, scene: print.scene, inspection, frame, point};
}
const host = {
  async inspect(m: MathDiagramMark, request?: MotionRequest) {
    return show(request ? {...m, dsl: solveMotion(m, request).dsl} : m);
  },
  async study(m: MathDiagramMark, frame: Frame, id: string) {
    return studyPoint(m, id, frame);
  },
};
const scope: EditScope = {mathMotion: (m, op) => resolveMovement(m, op, host)};
const result = async (m: MathDiagramMark, ...values: unknown[]) => {
  const out = await applyResolvedResult(doc(m), patch(...values), scope);
  return show(out.doc.marks![0] as MathDiagramMark);
};

test("a hold and a world move solve together. Subsequent steps use the solved geometry and keep the construction", async () => {
  const before = mark();
  const step = {hold: {M: ["G"]}, move: {M: {x: 0.6}}};
  const after = await result(before, step, {move: {M: {dy: -0.15}}});
  assert.deepEqual(after.point("M"), {x: 0.6, y: -0.15});
  assert.deepEqual(after.point("G"), show(before).point("G"));
  assert.deepEqual(after.point("A"), {x: -1.3, y: 4.6});
  assert.match(after.dsl, /# hold M: G\nM: MidPoint\(B, C\)/);
  assert.equal(before.dsl, mathPresets.mathCentroid.dsl);
  const m = mark(after.dsl);
  const motion = studyPoint(m, "M", after.frame);
  const grip = describeMathGrip(readSource(m.dsl), "M", after.point("M"), motion);
  assert.deepEqual(grip?.held, ["G"]);
  assert.equal(grip?.degrees, 2);
  assert.equal(grip?.inputs, undefined);
  assert.deepEqual(mathExample(m.dsl, "중점 M의 고정을 해제"), {hold: {M: null}});
  const free = await result(m, {hold: {M: null}, move: {M: {dx: -0.2}}});
  assert.doesNotMatch(free.dsl, /# hold/);
  assert.deepEqual(free.point("A"), after.point("A"));
  assert.deepEqual(free.point("M"), {x: 0.4, y: -0.15});
});

test("programmable movement does not override fixed locations, labels, layer selection or rollback on an unreachable target", async () => {
  const m = mark(mathPresets.mathTriangle.dsl);
  const hold = {hold: {H: ["B", "C"]}};
  assert.deepEqual(mathExample(m.dsl, "B와 C는 고정하고 H를 옮겨 줘"), hold);
  assert.equal((await result(m, hold, {move: {H: {x: 0.1}}})).point("H").x, 0.1);
  await assert.rejects(result(m, hold, {move: {H: {y: 1}}}), /2번째.*도달.*marks\/0\/dsl/);
  await assert.rejects(result(mark(), {hold: {M: ["G", "A"]}}), /옮길 수 없/);
  assert.throws(() => editMath(mark().dsl, {hold: {M: ["M"]}}), /연결값/);
  const command = patch({move: {H: {x: 0.1}}});
  assert.throws(() => applyResult(doc(m), command, scope), /엔진/);
  await assert.rejects(applyResolvedResult(doc(m), command, {...scope, selected: ["1"]}), /선택한 레이어/);
  await assert.rejects(applyResolvedResult(doc(m), command, {...scope, hidden: new Set(["0"])}), /잠겼/);
  for (const move of [
    {},
    {H: {}},
    {H: {x: 0, dy: 0}},
    {H: {y: "3"}},
    {H: {x: 0}, B: {x: 1}},
    {missing: {x: 2}},
    {H: {d: 2}},
  ])
    await assert.rejects(result(m, {move}), /1번째 수정/);
  assert.equal(m.dsl, mathPresets.mathTriangle.dsl);
});
test("the same movement command can be applied to a new native preset or a selected alternate drive", async () => {
  const recipe = {hold: {M: ["G"]}, move: {M: {dx: 0.1}}};
  const blank: FigureSpec = {figureVersion: 1, marks: []};
  const preset = {preset: "mathCentroid", set: {dsl: recipe}};
  const reply = {...patch(), figure: {marks: [preset]}};
  const out = await applyResolvedResult(blank, reply, scope, undefined, () => mark());
  const done = show(out.doc.marks![0] as MathDiagramMark);
  assert.equal(done.point("M").x, 0.5);
  assert.deepEqual(done.point("G"), show(mark()).point("G"));
  assert.deepEqual(preset.set.dsl, recipe);
  const before = show(mark());
  const drive = studyPoint(mark(), "M", before.frame)!.drives.find((d) => d.inputs.every((i) => i.owner === "B"))!.name;
  const next = await resolveMovement(
    mark(),
    {move: {id: "M", relative: true, goal: {x: 0.1}}, verify: []},
    host,
    drive,
  );
  assert.deepEqual(show(mark(next)).point("B"), {x: -3.4, y: 0});
  assert.deepEqual(show(mark(next)).point("C"), before.point("C"));
});
