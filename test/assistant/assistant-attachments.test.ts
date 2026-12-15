import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {readSource} from "../../src/math/source.js";
import {inspectMath} from "../../src/math/inspect.js";
import {renderMathSync} from "../../src/math/render.js";
import {linkQuery} from "../../src/math/snapping/link.js";
import {mathBoundaries} from "../../src/math/snapping/boundaries.js";
import {verifiedLinks} from "../../src/math/snapping/verify-links.js";
import {attachmentExample, requestedAttachment} from "../../src/assistant/math-attachments.js";
import {editMath} from "../../src/assistant/math.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {applyResult, parseResult, type EditScope} from "../../src/assistant/patch.js";
import type {FigureSpec} from "../../src/types.js";

const path = "/marks/0/dsl";
const original = readFileSync("test/math/fixtures/snap-axes.kicedraw", "utf8").replace(
  "FreePoint(-1.8, 2.1)",
  "FreePoint(2, 0)",
);
function selection(dsl: string, task: string) {
  const source = readSource(dsl),
    mark = {type: "mathDiagram" as const, dsl, x: 0, y: 0, width: 700};
  const doc: FigureSpec = {figureVersion: 1, page: {width: 730, height: 760}, marks: [mark]};
  const focus = JSON.stringify({
    layers: [{editPath: path, mathObjectIds: ["P"], mathControls: [{id: "P", kind: "FreePoint"}]}],
  });
  const print = renderMathSync(mark, true);
  const view = {scene: print.scene, inspection: inspectMath(mark, print)};
  const q = linkQuery(source, view, "P", 1, () => mathBoundaries(source, view, 1));
  const options = q ? verifiedLinks(dsl, q).filter((t) => t.kind === requestedAttachment(task)) : [];
  const offer = options.length ? {id: "P", options} : undefined;
  const scope: EditScope = {
    selected: ["0"],
    mathAttachments: (m, p) => (m.dsl === dsl && m.width === mark.width && p === path ? offer : undefined),
  };
  const guide = operationGuide({doc, scope, focus, task, presets: [], create: () => undefined});
  return {offer, guide, doc, scope};
}
test("a verified AI patch attaches to the selected intercept and detaches at exactly the same position", () => {
  const {guide, doc, scope} = selection(original, "선택한 자유점 P를 그래프와 t축 교점에 연결해 줘");
  assert(guide.includes("1=intersection f × t축") && !guide.includes("@axis:x") && guide.length <= 8100);
  const edit = guide.split("\n").find((q) => q.startsWith("Verified math edit"))!;
  assert(edit.includes('{"attach":{"P":1}}'), guide.slice(-470));
  const action = parseResult(edit.slice(edit.indexOf("{")));
  const after = applyResult(doc, action, scope).doc.marks![0];
  assert(after.type === "mathDiagram");
  assert.equal(after.dsl, original.replace("FreePoint(2, 0)", "Intersect(f, Axis(x), index=1)"));
  assert.equal(scope.mathAttachments!(after, path), undefined);
  const release = selection(after.dsl, "연결을 풀고 자유점으로 바꿔 줘");
  assert.match(release.guide, /1=detach/);
  assert.equal(editMath(after.dsl, {attach: {P: 1}}, undefined, undefined, release.offer), original);
  assert(!selection(after.dsl, "교점에 연결해 줘").guide.includes("Verified connections"));
});
test("no unverified choices, indices, paths, mixed edits, other targets or stale operations are accepted", () => {
  const {offer, scope, doc} = selection(original, "P를 절편에 붙여");
  assert(offer);
  const edit = (raw: unknown) => editMath(original, raw, undefined, undefined, offer);
  for (const attach of [
    {P: 0},
    {P: 2},
    {P: 1.1},
    {O: 1},
    {P: "1"},
    {P: [1]},
    {P: 1, O: 1},
    {P: {index: 0}},
    [],
    {},
    null,
  ]) {
    assert.throws(() => edit({attach}));
  }
  assert.throws(() => edit({attach: {P: 1}, rows: ["Q: FreePoint(0,0)"]}));
  assert.throws(() => editMath(original, {attach: {P: 1}}));
  const change = {op: "replace" as const, path, value: {attach: {P: 1}}};
  assert.throws(() => applyResult(doc, {done: false, patch: [change, change], summary: ""}, scope));
  const mixed = {...change, value: {...change.value, move: {P: {dx: 1}}}};
  assert.throws(() => applyResult(doc, {done: false, patch: [mixed], summary: ""}, scope), /동시에/);
  assert.equal(
    scope.mathAttachments!(
      {...doc.marks![0], type: "mathDiagram", x: 0, y: 0, dsl: original, width: 700},
      "/marks/1/dsl",
    ),
    undefined,
  );
});
test("only offer requested links and keep labels, alternative roots and coefficient edits out of this mode", () => {
  for (const task of [
    "P의 이름 바꿔 줘",
    "선택한 교점을 오른쪽 교점으로 옮겨",
    "기울기만 바꿔",
    "자유점 P를 왼쪽으로 한 칸",
    "M과 N을 연결해 줘",
    "점 P의 라벨을 떼어 줘",
    "첨부한 사진처럼 분리해 줘",
  ]) {
    assert.equal(requestedAttachment(task), undefined, task);
  }
  const source = readFileSync("test/math/fixtures/snap-sheet.kicedraw", "utf8").replace(
    "FreePoint(-1.8, 2.1)",
    "FreePoint(0, 0.5)",
  );
  assert.equal(requestedAttachment("점을 원 c에 연결해 줘"), "PointOnPath");
  const {offer, guide} = selection(source, "P를 선분 CD 위에 붙여 줘");
  assert(guide.includes('{"attach":{"P":2}}') && !guide.includes('{"attach":{"P":1}}'));
  assert(!selection(source, "라벨은 유지하고 P를 선분 EF 위에 붙여 줘").guide.includes("Verified math edit"));
  assert(offer);
  assert.deepEqual(attachmentExample(readSource(source), "선분 CD 위에 붙여 줘", ["P"], offer), {attach: {P: 2}});
  assert.equal(attachmentExample(readSource(source), "이 선분에 연결", ["P"], offer), null);
  assert.equal(attachmentExample(readSource(source), "선분 CD에 연결", ["Q"], offer), undefined);
});
