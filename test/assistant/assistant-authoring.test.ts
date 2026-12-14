import assert from "node:assert/strict";
import test from "node:test";
import {mathMark, mathPresets, isMathPreset} from "../../src/math/presets.js";
import {coordinateLinks} from "../../src/math/coordinate-links.js";
import {readSource} from "../../src/math/source.js";
import {inputsOf} from "../../src/math/parameters.js";
import {renderMathSync} from "../../src/math/render.js";
import {inspectMath} from "../../src/math/inspect.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {editMath, mathExample} from "../../src/assistant/math.js";
import {describeMathGrip} from "../../src/assistant/math-controls.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {applyResult, parseResult, type PresetFactory} from "../../src/assistant/patch.js";
import type {FigureSpec} from "../../src/types.js";

const empty = mathPresets.mathBlank.dsl;
const blank: FigureSpec = {figureVersion: 1, page: {width: 660, height: 440}, marks: []};
const create: PresetFactory = (key) => (isMathPreset(key) ? mathMark(mathPresets[key].dsl, 330, 220) : undefined);
const show = (dsl: string) => {
  const mark = {type: "mathDiagram" as const, x: 0, y: 0, width: 710, dsl};
  const ins = inspectMath(mark, renderMathSync(mark, true));
  return {
    ins,
    mark,
    source: readSource(dsl),
    at: (id: string) => ins.points[id],
    move: (id: string, x: number, y: number) =>
      show(solveMotion(mark, {ids: [id], delta: {x, y}, frame: ins.frame!}).dsl),
    grip: (id: string) => describeMathGrip(readSource(dsl), id, undefined, studyPoint(mark, id, ins.frame!))!,
  };
};

test("a blank canvas guide has an executable, movable slider with bounded geometry", () => {
  const task = "수학 작도에서 슬라이더로 높이를 조절할 수 있는 수평 선분 AB를 그려 줘";
  const presets = relatedPresets(task);
  assert(presets.includes("mathAxes"));
  const guide = operationGuide({doc: blank, scope: {}, task, presets, create});
  assert(guide.includes('"variables"') && guide.length <= 8100);
  const example = guide.split("\n").find((l) => l.startsWith("Insert then customize"))!;
  assert(example?.includes('"drag":{"A":["h"]'));
  const result = applyResult(blank, parseResult(example.slice(example.indexOf("{"))), {}, new Map(), create);
  const m = result.doc.marks![0];
  assert(m.type === "mathDiagram");
  const a = show(m.dsl);
  assert.equal(a.grip("A").saved, true);
  assert.equal(a.grip("A").inputs?.h.label, "높이");
  const b = a.move("A", 31, 240);
  assert.deepEqual(inputsOf(b.source).get("h")?.slider, {lo: -2, hi: 2, step: 0.05});
  assert.equal(inputsOf(b.source).get("h")?.value, -2);
  assert.equal(a.at("A").x, b.at("A").x);
  assert.equal(b.at("A").y, b.at("B").y);
  const next = editMath(m.dsl, {variables: {h: {min: 0, max: 4, step: 0.1, value: 3, title: "새 높이"}}});
  const c = show(next);
  assert.equal(c.grip("A").inputs?.h.value, 3);
  assert.equal(c.grip("A").inputs?.h.label, "새 높이");
  assert.equal(next.match(/@let: h =/g)?.length, 1);
  assert.equal(next.match(/# slider h:/g)?.length, 1);
});

test("set a centroid's drag controls, link several points by axis, edit then release in one native sheet", () => {
  const base = mathPresets.mathCentroid.dsl;
  const focus = JSON.stringify({layers: [{editPath: "/marks/0/dsl", mathObjectIds: ["G"]}]});
  const cmd = mathExample(base, "끌 때 B의 X좌표와 C의 X좌표만 바꿔 줘", focus, "/marks/0/dsl");
  assert.deepEqual(cmd, {drag: {G: ["B.x", "C.x"]}});
  const changed = editMath(base, cmd);
  assert.equal(editMath(changed, {drag: {G: null}}), base);
  const link = mathExample(base, "B와 C가 X좌표를 함께 움직이게 연결해 줘");
  assert.deepEqual(link, {links: [{points: ["B", "C"], axis: "x"}]});
  const a = show(editMath(base, {...link, ...cmd}));
  assert.equal(coordinateLinks(a.source).length, 1);
  assert.deepEqual(a.grip("B").linkedAxes, {shiftX: {axis: "x", points: ["B", "C"]}});
  const b = a.move("G", 14, 8);
  assert.equal(b.at("G").y, a.at("G").y);
  assert(Math.abs(b.at("B").x - a.at("B").x - 21) < 0.01);
  assert(Math.abs(b.at("C").x - a.at("C").x - 21) < 0.01);
  const revert = mathExample(b.mark.dsl, "B 좌표 연결 해제");
  assert.deepEqual(revert, {unlink: ["shiftX"]});
  const back = editMath(b.mark.dsl, revert);
  assert.doesNotMatch(back, /shiftX/);
  assert.match(back, /# drag G: \[B.x, C.x\]/);
  assert.equal(show(back).at("C").y, b.at("C").y);
});

test("a compact AI edit can create a shared slider and intersection, then adjust it using the measured input", () => {
  const initial = editMath(empty, {
    axes: true,
    variables: {a: {value: 0.5, title: "직선 기울기", min: 0.2, max: 1.2, step: 0.02}},
    rows: [
      'f: Function("x^2", xMin=-1.5, xMax=1.5)',
      'g: Function("${a}*x", xMin=-2, xMax=2)',
      "P: Intersect(f, g, index=1)",
    ],
    labels: {P: "P"},
    drag: {P: "a"},
  });
  const a = show(initial),
    b = show(editMath(initial, {controls: {P: {a: 1}}}));
  assert(b.at("P").x > a.at("P").x + 30);
  assert(b.at("P").y < a.at("P").y - 40);
  assert.equal(b.mark.dsl.replace("@let: a = 1", "@let: a = 0.5"), initial);
  assert.throws(() => editMath(initial, {parameters: {a: -1}}), /0.2/);
  const named = editMath(initial, {variables: {b: 2}, rows: ["H: FreePoint(${b}, ${a})"]});
  assert.equal(inputsOf(readSource(named)).size, 2);
  assert.equal(show(named).grip("H").inputs?.b.value, 2);
  assert.equal(show(named).grip("P").inputs?.a.label, "직선 기울기");
});

test("malformed variable and linking commands fail before a partial source can be installed", () => {
  const original = mathPresets.mathArea.dsl;
  for (const raw of [
    {variables: {midX: 0}},
    {variables: {Q: 1}},
    {variables: {"bad id": 1}},
    {variables: {a: {value: 1, title: "x\n@let: k=5"}}},
    {variables: {a: {value: 10, min: 1, max: 2}}},
    {variables: {a: {value: 1, step: 0.01}}},
    {variables: {a: {value: 2, min: 1, max: 3, step: -1}}},
    {variables: {a: "1"}},
    {variables: {slope: {value: null}}},
    {variables: {a: {value: 0, formula: "z"}}},
    {drag: {Q: ["@nope"]}},
    {drag: {f: "slope"}},
    {drag: {Q: []}},
    {links: [{points: ["Q", "g"], axis: "x"}]},
    {links: [{points: ["A", "B"], axis: "x", align: "no"}]},
    {unlink: ["slope"]},
    {links: [{axis: "x", points: ["A", "B"], drop: true}]},
    {drag: {Q: ["slope", "bad"]}},
    {variables: {slope: {value: Infinity}}},
  ])
    assert.throws(() => editMath(original, raw), Error, JSON.stringify(raw));
  assert.equal(editMath(original, {drag: {Q: null}}), original);
});
