import test from "node:test";
import assert from "node:assert/strict";
import {mathPresets} from "../../src/math/presets.js";
import {mathEntry} from "../../src/math/library.js";
import {readSource} from "../../src/math/source.js";
import {renderMathSync} from "../../src/math/render.js";
import {inspectMath} from "../../src/math/inspect.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {coordinates} from "../../src/math/coordinates.js";
import {editMath, mathExample} from "../../src/assistant/math.js";
import {describeMathGrip, mathSelection} from "../../src/assistant/math-controls.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {applyResult, parseResult} from "../../src/assistant/patch.js";
import type {FigureSpec} from "../../src/types.js";

const path = "/marks/0/dsl";
function inspect(dsl: string, id: string, drive?: string) {
  const mark = {type: "mathDiagram" as const, x: 0, y: 0, width: 620, dsl};
  const result = renderMathSync(mark, true);
  const {points, frame} = inspectMath(mark, result);
  const world = coordinates(frame!, result.scene).world(points[id]);
  const motion = studyPoint(mark, id, frame!);
  const grip = describeMathGrip(readSource(dsl), id, world, motion, drive)!;
  const focus = JSON.stringify({layers: [{mathObjectIds: [id], editPath: path, mathControls: [grip]}]});
  return {mark, grip, focus};
}
test("AI guidance reflects the effective driver chosen on the point instead of suggesting an unrelated formula", () => {
  const dsl = mathPresets.mathArea.dsl;
  const {mark, grip, focus} = inspect(dsl, "Q", "변수 slope");
  assert.deepEqual(grip.world, [3.5, 1.75]);
  assert.deepEqual(Object.keys(grip.inputs!), ["slope"]);
  const doc: FigureSpec = {figureVersion: 1, page: {width: 660, height: 540}, marks: [mark]};
  const scope = {selected: ["0"]};
  const guide = operationGuide({
    doc,
    scope,
    task: "선택한 교점을 오른쪽으로 옮겨 줘",
    presets: [],
    focus,
    create: () => undefined,
  });
  const sample = guide.split("\n").find((line) => line.startsWith("Verified math"))!;
  assert.match(sample, /"controls":\{"Q":\{"slope":/);
  const result = applyResult(doc, parseResult(sample.slice(sample.indexOf("{"))), scope);
  const next = result.doc.marks![0];
  assert(next.type === "mathDiagram");
  assert.notEqual(next.dsl, dsl);
  assert.equal(next.dsl.replace(/^@let: slope = .*$/m, "@let: slope = 0.5"), dsl);
  assert.deepEqual(mathSelection(focus, "/marks/1/dsl").ids, []);
  assert.deepEqual(mathSelection("legacy context").grips, []);
  assert.deepEqual(mathExample(dsl, "Q의 라벨을 바꿔", focus, path), {labels: {Q: "P"}});
});

test("derived edits keep exact branches, bounds and formulas, including on follow-up reviews", () => {
  const dsl = mathEntry("CAL-03")!.dsl;
  const {grip, focus} = inspect(dsl, "A");
  assert.deepEqual(grip.inputs?.leftRoot, {label: "왼쪽 근", value: -1, min: -1.65, max: -0.7, step: 0.01});
  const moved = editMath(dsl, {controls: {A: {leftRoot: -0.7}}});
  assert.equal(moved, dsl.replace("@let: leftRoot = -1", "@let: leftRoot = -0.7"));
  const example = mathExample(moved, "이 점을 왼쪽으로", focus, path);
  assert.deepEqual(example, {controls: {A: {leftRoot: -0.71}}});
  assert.throws(() => editMath(dsl, {controls: {A: {leftRoot: 3}}}), /이하/);
  assert.throws(() => editMath(dsl, {controls: {A: {"A.x": 2}}}), /이동 기준/);
  assert.throws(() => editMath(dsl, {controls: {A: {leftRoot: "3"}}}), /숫자/);
});

test("two selected midpoints can edit their common support once", () => {
  const dsl = mathPresets.mathCentroid.dsl;
  const {grip} = inspect(dsl, "M", "C");
  assert.deepEqual(Object.keys(grip.inputs!), ["C.x", "C.y"]);
  const after = editMath(dsl, {controls: {M: {"C.x": 4.5}, N: {"C.x": 4.5, "C.y": 0.2}}});
  assert.equal(after, dsl.replace("C: FreePoint(4.4, 0)", "C: FreePoint(4.5, 0.2)"));
  assert.throws(() => editMath(dsl, {controls: {M: {"C.x": 1}, N: {"C.x": 2}}}), /여러 값/);
});
test("control recipes use the same degree, ratio and coordinate conventions as exact input", () => {
  const dsl =
    mathPresets.mathBlank.dsl +
    [
      "",
      "A: FreePoint(0, 0)",
      "B: FreePoint(2, 0)",
      "arc: ArcEnd(center=A,radiusPoint=B,angle=1.5707963267948966)",
      "D: Division(A,B,m=2,n=1,kind=external)",
    ].join("\n");
  const after = editMath(dsl, {controls: {arc: {"arc.angle": 45}, D: {"D.n": 3, "D.m": 5}}});
  {
    const s = readSource(after);
    assert.equal(+s.byId.get("arc")!.fields.angle, Math.PI / 4);
    assert.equal(s.byId.get("D")!.fields.m, "5");
    assert.equal(s.byId.get("D")!.fields.n, "3");
  }
  assert.throws(() => editMath(dsl, {controls: {D: {"D.n": 2}}}), /외분비/);
  assert.throws(() => editMath(dsl, {controls: {arc: {"arc.angle": Infinity}}}), /숫자/);
  assert.throws(() => editMath(dsl, {controls: {missing: {x: 1}}}), /연결값/);
});
test("a literal in an English word cannot select an unrelated single-letter input", () => {
  const dsl = "@let: a = 2\n@let: b = 7\nA: FreePoint(${b}, ${a})";
  assert.deepEqual(mathExample(dsl, "change b"), {parameters: {b: 7.1}});
});
