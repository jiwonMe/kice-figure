import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {mathPresets} from "../../src/math/presets.js";
import {readSource} from "../../src/math/source.js";
import {renderMathSync} from "../../src/math/render.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {verifyBranches} from "../../src/math/branches/verify.js";
import {describeMathGrip} from "../../src/assistant/math-controls.js";
import {editMath, mathExample} from "../../src/assistant/math.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {parseResult, applyResult, type EditScope} from "../../src/assistant/patch.js";
import type {FigureSpec} from "../../src/types.js";

const exam = (key: string) =>
  JSON.parse(readFileSync("examples/reference/" + key + ".figure.json", "utf8")).marks[0].dsl as string;
const dsl = exam("2024-JUN-math_common-Q10-F01");
const path = "/marks/0/dsl";
const swap = {locations: {P: {number: 3, swap: "Q"}}};

function selection(dsl: string, id: string) {
  const s = readSource(dsl),
    mark = {type: "mathDiagram" as const, dsl, width: 918, x: 0, y: 0};
  const motion = studyPoint(mark, id, s.frame!, undefined, true)!;
  const sites = verifyBranches(mark, id, motion.branches!);
  const known = new Map([[id, sites]]);
  const grip = describeMathGrip(s, id, undefined, {...motion, branches: sites})!;
  const doc: FigureSpec = {figureVersion: 1, page: {width: 918, height: 776}, marks: [mark]};
  const scope: EditScope = {selected: ["0"], mathBranches: (m, p) => (m.dsl === dsl && p === path ? known : undefined)};
  const focus = JSON.stringify({layers: [{editPath: path, mathObjectIds: [id], mathControls: [grip]}]});
  const guide = (task: string, review = false) =>
    operationGuide({doc, scope, focus, task, review, presets: [], create: () => undefined});
  const example = (task: string) => mathExample(dsl, task, focus, path, undefined, known);
  const edit = (raw: unknown) => editMath(dsl, raw, undefined, known);
  return {known, doc, scope, grip, guide, example, edit, mark};
}
test("use the visible 1-based intersection numbers in the current selection and verified guide", () => {
  const {grip, guide, example, scope, doc, mark} = selection(dsl, "P");
  assert.deepEqual(JSON.parse(JSON.stringify(grip.location)), {
    label: "교점",
    current: 2,
    options: [
      {number: 1, world: [0, 0]},
      {number: 2, world: [2, 0]},
      {number: 3, world: [3, 0], swap: "Q"},
    ],
  });
  for (const task of [
    "P를 세 번째 교점으로",
    "Q와 맞바꿔",
    "오른쪽 교점으로 바꿔 줘",
    "move to the right intersection",
    "P를 교점 3번으로",
  ]) {
    assert.deepEqual(example(task), swap, task);
    const prompt = guide(task);
    assert(prompt.includes(JSON.stringify(swap)), prompt.slice(-430));
    assert(prompt.includes("one-based") && prompt.length <= 8100);
    const line = prompt.split("\n").find((v) => v.startsWith("Verified math edit"))!;
    const result = applyResult(doc, parseResult(line.slice(line.indexOf("{"))), scope);
    const after = result.doc.marks![0];
    assert(after.type === "mathDiagram");
    assert.match(after.dsl, /P: Intersect\(.+index=2\)/);
    assert.match(after.dsl, /Q: Intersect\(.+index=1\)/);
    assert.deepEqual(renderMathSync({...mark, dsl: after.dsl}).scene.warnings, []);
    assert.equal(scope.mathBranches!(after, path), undefined);
    const review = selection(after.dsl, "P");
    assert.equal(review.grip.location?.current, 3);
    assert.equal(review.grip.inputs?.right.label, "오른쪽 교점 X");
    assert.equal(review.example("P를 세 번째 교점으로"), null);
    assert.equal(review.edit({locations: {P: {number: 2, swap: "Q"}}}), dsl);
  }
  assert.deepEqual(example("P를 첫 번째 교점으로"), {locations: {P: 1}});
  assert.equal(example("P를 4번으로"), null);
  const atOrigin = selection(dsl, "P").edit({locations: {P: 1}});
  assert.equal(readSource(atOrigin).notes.get("P")?.fields.labelPosition, '"bottom-right"');
  assert.deepEqual(renderMathSync({...mark, dsl: atOrigin}).scene.warnings, []);
  const review = guide("왼쪽 교점으로", true);
  assert(review.length <= 3600 && review.includes("one-based"));
});
test("retain a choice for an otherwise stationary point, and preserve the numeric input for a slope edit", () => {
  const initial = mathPresets.mathArea.dsl;
  const x = selection(initial, "Q");
  const first = {locations: {Q: 1}};
  const at = selection(x.edit(first), "Q");
  assert.equal(at.grip.fixed, undefined);
  assert.equal(at.grip.location?.current, 1);
  assert.equal(at.grip.inputs, undefined);
  assert.deepEqual(at.example("다른 교점을 선택해 줘"), {locations: {Q: 2}});
  assert.equal(at.edit({locations: {Q: 2}}), initial);
  assert(!("locations" in x.example("선택한 교점을 직선의 기울기만 0.75로 바꿔 옮겨 줘")!));
  const c = selection(mathPresets.mathCircle.dsl, "T");
  assert.equal(c.grip.location?.label, "접점");
  assert.deepEqual(c.example("다른 접점으로 옮겨"), {locations: {T: {number: 2, swap: "S"}}});
});
test("reject unmeasured, stale or ambiguous branch changes, including via raw rows", () => {
  const x = selection(dsl, "P");
  assert.throws(() => editMath(dsl, swap), /위치 후보/);
  assert.throws(() => editMath(x.edit(swap), {locations: {P: 1}}, undefined, x.known), /다시 선택/);
  for (const v of [
    null,
    {},
    1.1,
    -1,
    0,
    4,
    NaN,
    Infinity,
    "1",
    true,
    {number: 3},
    {number: 3, swap: "T"},
    {number: 1, swap: "Q"},
    {number: 1, world: [3, 1]},
  ])
    assert.throws(() => x.edit({locations: {P: v}}));
  assert.throws(() => x.edit({locations: {Q: 1}}), /위치 후보/);
  const original = readSource(dsl).byId.get("P")!;
  assert.throws(
    () => x.edit({rows: [readSource(dsl).lines[original.index].replace("index=1", "index=0")]}),
    /locations/,
  );
  const both = new Map([...x.known, ...selection(dsl, "Q").known]);
  assert.throws(
    () => editMath(dsl, {locations: {P: swap.locations.P, Q: {number: 2, swap: "P"}}}, undefined, both),
    /확인|한 번/,
  );
});
test("remove invalid choices before sending a request without renumbering the remaining roots", () => {
  const broken = selection(exam("2023-SEP-math_common-Q12-F01"), "A");
  const g = broken.grip.location!;
  assert.deepEqual(g.unavailable, [1]);
  assert.equal(g.current, 2);
  assert.deepEqual(
    g.options.map((v) => v.number),
    [2],
  );
  assert.throws(() => broken.edit({locations: {A: {number: 1, swap: "B"}}}), /연결된 작도/);
  assert.equal(broken.example("A를 첫 번째 교점으로"), null);
  assert(!broken.guide("A를 첫 번째 교점으로").includes('"locations":'));
});
