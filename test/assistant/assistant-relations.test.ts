import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {mathPresets, isMathPreset, mathMark} from "../../src/math/presets.js";
import {readSource} from "../../src/math/source.js";
import {computedReferences} from "../../src/math/relations/geometry.js";
import {solvedSource} from "../../src/math/relations/solve.js";
import {renderMathSync} from "../../src/math/render.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {mathExample, editMath} from "../../src/assistant/math.js";
import {describeMathGrip} from "../../src/assistant/math-controls.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {parseResult, applyResult, type PresetFactory} from "../../src/assistant/patch.js";
import type {FigureSpec} from "../../src/types.js";

const dsl = solvedSource(readFileSync("test/math/fixtures/relations.kicedraw", "utf8"));
const path = "/marks/0/dsl";
const blank: FigureSpec = {figureVersion: 1, page: {width: 660, height: 440}, marks: []};
const create: PresetFactory = (key) => (isMathPreset(key) ? mathMark(mathPresets[key].dsl, 330, 220) : undefined);
const focus = (ids: string[]) => JSON.stringify({layers: [{editPath: path, mathObjectIds: ids}]});
const mark = (dsl: string) => ({type: "mathDiagram" as const, dsl, x: 0, y: 0, width: 660});
const grip = (dsl: string, id: string) => {
  const s = readSource(dsl);
  return describeMathGrip(s, id, undefined, studyPoint(mark(dsl), id, s.frame!))!;
};
test("blank math guides demonstrate editable constraints that parse and print without collisions", () => {
  for (const task of [
    "수학 작도에서 두 선분 AB와 CD를 평행하게 해 줘",
    "이등변삼각형",
    "정삼각형",
    "직각삼각형",
    "선분 AB와 CD의 길이비를 3:2로",
    "∠BAC를 60도로 고정해줘",
    "두 선분의 길이를 같게",
    "선분 AB와 CD를 수직으로",
  ]) {
    const presets = relatedPresets(task);
    const guide = operationGuide({doc: blank, scope: {}, task, presets, create});
    const row = guide.split("\n").find((l) => l.startsWith("Insert then customize"));
    assert(row && row.includes('"relations"') && guide.length <= 8100, task);
    const r = applyResult(blank, parseResult(row.slice(row.indexOf("{"))), {}, new Map(), create);
    const m = r.doc.marks![0];
    assert(m.type === "mathDiagram" && m.dsl.includes("---constraints---"));
    const result = renderMathSync(m, true);
    assert.deepEqual(result.scene.warnings, [], task);
    for (const b of result.labels)
      assert(
        b.x >= -0.1 &&
          b.y >= -0.1 &&
          b.x + b.width <= result.scene.width + 0.1 &&
          b.y + b.height <= result.scene.height + 0.1,
        task + " " + JSON.stringify(b),
      );
    if (task === "정삼각형") assert.match(m.dsl, /FixedAngle\(B, A, C, deg=60\)/);
    if (task.includes("3:2")) assert.match(m.dsl, /RatioLength\(A, B, C, D, n=3, m=2\)/);
    if (task.includes("∠BAC")) assert.match(m.dsl, /FixedAngle\(B, A, C, deg=60\)/);
  }
});
test("describe the editable directions of the selected endpoint and preserve equations on a numeric patch", () => {
  const g = grip(dsl, "D");
  assert.equal(g.inputs?.["D.bearing"].unit, "°");
  assert.deepEqual(g.relations, [
    {id: "eq", kind: "EqualLength", points: ["A", "B", "C", "D"], target: "D", formula: "AB = CD"},
  ]);
  const pathGrip = describeMathGrip(readSource(dsl), "CD");
  assert.deepEqual(pathGrip?.endpoints, ["C", "D"]);
  assert.equal(pathGrip?.relations?.[0].id, "eq");
  const moved = editMath(dsl, {controls: {D: {"D.bearing": 90}}});
  assert.match(moved, /D: FreePoint\(0, 7\)/);
  assert.equal(solvedSource(moved), moved);
  const release = mathExample(moved, "이 점의 조건을 풀어줘", focus(["D"]), path);
  assert.deepEqual(release, {releaseRelations: ["eq"]});
  const after = editMath(moved, release);
  assert.doesNotMatch(after, /constraints|EqualLength/);
  assert.match(after, /D: FreePoint\(0, 7\)/);
  assert.match(editMath(dsl, {...release, points: {D: [2, 4]}}), /D: FreePoint\(2, 4\)/);
});
test("recover the exact derived reference for a bearing without trusting coordinates in model output", () => {
  const from = solvedSource(dsl.replace("EqualLength(A, B", "EqualLength(A, M"));
  const g = grip(from, "D");
  assert.equal(g.inputs?.["D.bearing"].unit, "°");
  const doc: FigureSpec = {...blank, marks: [mark(from)]};
  const request = {patch: [{op: "replace", path, value: {controls: {D: {"D.bearing": 0}}}}]};
  const scope = {selected: ["0"], mathPositions: (m: {dsl: string}) => computedReferences(readSource(m.dsl))};
  const proposal = applyResult(doc, parseResult(JSON.stringify(request)), scope);
  const m = proposal.doc.marks![0];
  assert(m.type === "mathDiagram");
  assert.match(m.dsl, /D: FreePoint\(2, 3\)/);
  assert.match(m.dsl, /M: MidPoint\(A, B\)/);
  assert.equal(solvedSource(m.dsl), m.dsl);
  const context = JSON.stringify({layers: [{editPath: path, mathObjectIds: ["D"], mathControls: [g]}]});
  const guide = operationGuide({
    doc,
    scope,
    task: "선택한 점의 방향을 조절해 줘",
    focus: context,
    presets: [],
    create,
    review: true,
  });
  assert(guide.includes('"D.bearing"') && guide.length <= 3600);
});
test("recognize path selection, replace or release only the named condition, and keep the guide executable", () => {
  const edit = mathExample(dsl, "이 두 선분의 길이의 비를 3대2로 맞춰 줘", focus(["AB", "CD"]), path);
  assert.deepEqual(edit, {relations: [{id: "eq", kind: "RatioLength", ratio: [3, 2]}]});
  const ratio = editMath(dsl, edit);
  const changed = editMath(ratio, {
    relations: [
      {id: "eq", ratio: [2, 1]},
      {kind: "ParallelConstraint", points: ["A", "B", "C", "D"]},
    ],
  });
  assert.match(changed, /eq: RatioLength\(A, B, C, D, n=2, m=1\)/);
  const final = solvedSource(changed);
  assert.match(final, /D: FreePoint\(2, 3\)/);
  const released = mathExample(final, "평행 조건을 해제", focus(["D"]), path);
  assert.deepEqual(released, {releaseRelations: ["rule"]});
  const result = editMath(final, released);
  assert.match(result, /RatioLength/);
  assert.doesNotMatch(result, /ParallelConstraint/);
  assert.equal(solvedSource(result), result);
  assert.deepEqual(mathExample(mathPresets.mathTriangle.dsl, "∠BAC를 45°로 고정해줘"), {
    relations: [{kind: "FixedAngle", points: ["B", "A", "C"], degrees: 45}],
  });
});
test("reject non-editable targets, bad schemas, untrusted IDs and invalid combinations locally", () => {
  const points = ["A", "B", "C", "D"];
  for (const data of [
    {points: {D: [7, 7]}},
    {rows: ["D: FreePoint(2, 2)"]},
    {rows: ["rule: EqualLength(A, B, C, D)"]},
    {relations: {kind: "EqualLength", points}},
    {relations: [{kind: "NotReal", points}]},
    {relations: [{kind: "__proto__", points}]},
    {relations: [{kind: "RatioLength", points, ratio: [3, -1]}]},
    {relations: [{kind: "EqualLength", points, degrees: 0}]},
    {relations: [{id: "eq", kind: "FixedAngle", points: points.slice(1), degrees: -1}]},
    {relations: [{id: "eq", target: "C"}]},
    {relations: [{id: "eq", ratio: [1, 2]}]},
    {relations: [{id: "AB", kind: "EqualLength", points}]},
    {relations: [{kind: "ParallelConstraint", points: ["A", "B", "C", "D)\nR: FreePoint(2, 2"]}]},
    {releaseRelations: ["D"]},
    {controls: {D: {"D.x": 2}}},
  ])
    assert.throws(() => editMath(dsl, data), Error, JSON.stringify(data));
  assert.throws(
    () => solvedSource(editMath(dsl, {relations: [{kind: "RatioLength", points, ratio: [2, 1]}]})),
    /함께 만족/,
  );
});
