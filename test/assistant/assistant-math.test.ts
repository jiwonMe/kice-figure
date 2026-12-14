import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {mathPresets, mathMark, isMathPreset} from "../../src/math/presets.js";
import {mathLibrary} from "../../src/math/library.js";
import {readSource} from "../../src/math/source.js";
import {renderMathSync} from "../../src/math/render.js";
import {inspectMath} from "../../src/math/inspect.js";
import {mathSources} from "../../scripts/references/math.js";
import {referenceIndex, figureTerms} from "../../src/assistant/references.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {editMath} from "../../src/assistant/math.js";
import {relatedConstruction, createConstruction} from "../../src/assistant/constructions.js";
import {operationGuide, renamePaths} from "../../src/assistant/guide.js";
import {applyResult, parseResult, type PresetFactory} from "../../src/assistant/patch.js";
import type {FigureSpec} from "../../src/types.js";

const page = {width: 660, height: 353};
const blank: FigureSpec = {figureVersion: 1, page, marks: []};
const create: PresetFactory = (kind, at) =>
  isMathPreset(kind) ? mathMark(mathPresets[kind].dsl, 330, 176) : createConstruction(kind, at, page);
const sheet = mathMark(mathPresets.mathTriangle.dsl, 310, 170);
function inspect(dsl: string) {
  const mark = {...sheet, dsl};
  const result = renderMathSync(mark, true);
  return inspectMath(mark, result);
}
test("AI edits only the requested independent points and keeps solver dependencies and label IDs", () => {
  const before = sheet.dsl,
    after = editMath(before, {
      points: {A: [1, 4]},
      labels: {H: "D"},
      style: {H: {labelPosition: "bottom-right", labelDistance: 14}, AH: {lineDash: [5, 2]}},
    });
  const a = inspect(before),
    b = inspect(after);
  assert.equal(a.points.H.x, a.points.A.x);
  assert.equal(b.points.H.x, b.points.A.x);
  assert.notEqual(b.points.H.x, a.points.H.x);
  assert.deepEqual(b.points.B, a.points.B);
  assert.equal(readSource(after).notes.get("H")!.fields.label, '"' + String.raw`$\mathrm{D}$` + '"');
  assert.match(after, /H: Projection\(A onto B -> C\)/);
  assert.throws(() => editMath(before, {points: {H: [2, 0]}}), /기준점 A/);
  assert.throws(() => editMath(before, {remove: ["A"]}), /종속 객체/);
  assert.throws(() => editMath(before, {rows: ["A: MidPoint(B, C)"]}), /기존 작도/);
  assert.throws(() => editMath(before, {rows: ["P: FreePoint(2, 2)\nQ: FreePoint(1, 1)"]}), /한 줄/);
  assert.throws(() => editMath(before, {style: {A: {bad: true}}}), /서식/);
});
test("apply compact linked geometry and formulas on a blank sheet and re-open it without a detached representation", () => {
  const value = {
    preset: "mathAxes",
    set: {
      dsl: {
        axes: false,
        points: {A: [-3, 0], B: [3, 1]},
        rows: ["M: MidPoint(A, B)", "AB: Segment(A -> B)"],
        labels: {M: "M", A: "P", B: "Q"},
        style: {M: {pointSize: 3}},
      },
    },
  };
  const run = applyResult(
    blank,
    parseResult(JSON.stringify({patch: [{op: "add", path: "/marks/-", value}]})),
    {},
    new Map(),
    create,
  );
  const m = run.doc.marks![0];
  assert(m.type === "mathDiagram");
  assert(!m.dsl.includes("@axes"));
  assert(!m.dsl.includes("rows"));
  const ins = inspect(m.dsl);
  assert(Math.abs((ins.points.A.y + ins.points.B.y) / 2 - ins.points.M.y) < 1e-4);
  const updated = editMath(m.dsl, {
    axes: true,
    functions: {f: {formula: "y=x²/3+1", xMin: -3, xMax: 3}},
    frame: [-5, -3, 10, 8],
  });
  assert.match(updated, /f: Function\("x\^2\/3\+1"/);
  assert(inspect(updated).paths.f);
});
test("a named edit in the actual 2028 Q17 source preserves computed domains and points on curves", () => {
  const m = JSON.parse(readFileSync("examples/reference/2028-SAMPLE-math_sample-Q17-F01.figure.json", "utf8")).marks[0];
  const next = editMath(m.dsl, {parameters: {a: 1.9}, functions: {f: "x^2*(x+1)/2"}});
  assert.equal(next, m.dsl.replace("@let: a = 2", "@let: a = 1.9"));
  assert.notEqual(inspect(m.dsl).points.P.y, inspect(next).points.P.y);
  assert.throws(() => editMath(next, {parameters: {M: 42}}), /독립 변수/);
});
test("math guidance respects selected and locked paths, avoids label-only mode and validates recipes with the actual sheet", () => {
  const doc: FigureSpec = {...blank, marks: [{...sheet, name: "선택 밖"}, sheet]};
  const scope = {selected: ["1"]};
  const task = "A의 라벨을 P로 바꿔 줘";
  const guide = operationGuide({doc, task, scope, presets: [], create});
  assert.equal(renamePaths(doc, task, scope), undefined);
  assert(!guide.includes("선택 밖") && !guide.includes("/marks/0/"));
  const line = guide.split("\n").find((s) => s.startsWith("Verified math"))!;
  const reply = parseResult(line.slice(line.indexOf("{")));
  const res = applyResult(doc, reply, scope);
  assert.deepEqual(res.doc.marks![0], sheetWithName());
  assert(res.doc.marks![1].type === "mathDiagram");
  inspect(res.doc.marks![1].dsl);
  assert.throws(() => applyResult(doc, reply, {selected: ["0"]}), /선택한 레이어/);
  assert.throws(() => applyResult(doc, reply, {hidden: new Set(["1"])}), /숨|잠|보호|편집/);
  function sheetWithName() {
    return {...sheet, name: "선택 밖"};
  }
});
test("explicit Korean subject, exam, year and problem number win over the nearest diagram", () => {
  const rows = mathSources(process.cwd()).map((r) => ({...r, editable: false, evidence: r.evidence ?? ""}));
  const search = referenceIndex(rows);
  for (const [q, id] of [
    ["2028학년도 수능 예비문항 수학 17번", "2028-SAMPLE-math_sample-Q17-F01"],
    ["2028 수능 예시문항 19번", "2028-SAMPLE-math_sample-Q19-F01"],
    ["2027학년도 수능 수학 14번", "2027-CSAT-math_common-Q14-F01"],
    ["2027 수능 기하 29번", "2027-CSAT-math_geo-Q29-F01"],
    ["2027학년도 수능 미적분 26번", "2027-CSAT-math_calc-Q26-F01"],
    ["2023 수능 확통 28번", "2023-CSAT-math_prob-Q28-F01"],
  ]) {
    const a = search(q, 1)[0];
    assert.equal(a.item.id, id, q);
    assert.equal(a.reason, "지정한 기출", q);
  }
  assert(figureTerms([sheet]).includes("수선의 발"));
  assert(!figureTerms([sheet]).includes("FreePoint("));
  assert.equal(relatedPresets("포물선 운동을 점선으로 그려 줘")[0], undefined);
  assert.equal(relatedPresets("두 곡선 사이의 넓이")[0], "mathArea");
  assert.equal(relatedPresets("삼각형과 수선의 발")[0], "mathTriangle");
});
test("each KICEDraw catalogue construction can be retrieved by name, instantiated and re-opened", () => {
  assert.equal(relatedConstruction("삼차함수 그래프의 변곡점"), "math.CAL-07");
  assert.equal(relatedConstruction("기하 정육면체의 단면을 그려줘"), "math.SPC-02");
  for (const q of mathLibrary.filter((q) => q.category === "catalogue")) {
    const key = relatedConstruction(q.code)!;
    assert.equal(key, "math." + q.code);
    const mark = createConstruction(key, undefined, page)!;
    assert.equal(mark.dsl, q.dsl);
    const guide = operationGuide({doc: blank, scope: {}, task: q.title, create, presets: [key]});
    assert(guide.includes(key + " → "), key);
    assert(guide.includes("KICEDraw."), key);
    const cmd = guide.split("\n").find((line) => line.startsWith(key + " → "))!;
    const result = applyResult(blank, parseResult(cmd.split(" → ")[1]), {}, new Map(), create);
    assert.deepEqual(result.doc.marks, [mark]);
  }
});
