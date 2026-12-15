import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {assertFigureSchema, renderSVG, type ExamSpinnerMark as Spinner, type FigureSpec} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import {defaultLabelText, type TextSources} from "../../src/print/text-source.js";
import {divideSpinner, makeSpinner, resizeSpinner, spinnerLayout, turn} from "../../src/diagrams/spinner/geometry.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {objectTurn} from "../../src/assistant/objects.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {expandMark} from "../../src/assistant/patch.js";
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.00002, a + " vs " + b);
function check(mark: unknown) {
  return assertFigureSchema({figureVersion: 1, page: {width: 600, height: 600}, marks: [mark]});
}
test("moving one boundary including the first changes just the two adjacent sectors", () => {
  const m = makeSpinner(280, 280);
  m.slices[2].weight = 1.4;
  const start = spinnerLayout(m);
  for (let i = 0; i < 4; i++) {
    const next = divideSpinner(m, i, 17.5);
    check(next);
    const {sectors, tip} = spinnerLayout(next);
    assert.deepEqual(tip, start.tip);
    for (const s of sectors) {
      near(turn(s.start - start.sectors[s.i].start), s.i === i ? 17.5 : 0);
      assert.equal(s.slice.text, m.slices[s.i].text);
    }
    for (const delta of [999, -999]) {
      const limited = divideSpinner(m, i, delta);
      check(limited);
      assert.ok(spinnerLayout(limited).sectors.every((s) => s.span > 3.99));
    }
  }
  assert.equal(m.angle, -90);
  assert.equal(m.slices[0].weight, undefined);
  for (const weight of [1e-6, 1e6]) check(divideSpinner({...m, slices: [{weight}, {weight}]}, 1, -40));
});
test("the disc, indicator and labels are independent and scale together", async () => {
  const m = makeSpinner(250, 250);
  Object.assign(m, {pointer: 90, rim: 4, fontSize: 16, strokeWidth: 0.95});
  Object.assign(m.slices[1], {dx: -3, dy: 5, text: "특별한 조건을 충족한 후\n두 번째 규칙 적용", fill: "#dddddd"});
  const a = spinnerLayout(m),
    b = spinnerLayout(resizeSpinner(m, 2 * m.radius));
  assert.ok(a.sectors[1].label.scale < 1);
  near(a.tip.y, 0);
  near(a.tip.x, m.radius * 0.754);
  near(b.sectors[1].label.x, 2 * a.sectors[1].label.x);
  near(b.sectors[1].label.y, 2 * a.sectors[1].label.y);
  assert.ok(drawingAnchors(m).some((q) => q.name === "화살촉"));
  assert.ok(!drawingAnchors({...m, showPointer: false}).some((q) => q.name === "화살촉"));
  const labels: TextSources = new Map();
  const svg = await renderSVG(compileFigureInput(check(m), undefined, labels));
  assert.doesNotMatch(svg, /<image\b|data:image|NaN|Infinity|<filter/);
  assert.match(svg, /#dddddd/);
  assert.ok([...labels.values()].some((q) => q.join("/") === "marks/0/slices/1/text"));
  for (const slices of [[], [{}], Array(17).fill({}), [{weight: 0}, {}], [{title: 25}, {}]]) {
    assert.throws(() => check({...m, slices}));
  }
});
test("clockwise classroom print retains all eight original labels across rotation and resequencing", async () => {
  const f = assertFigureSchema(
    JSON.parse(readFileSync("examples/reference/2023-SEP-kyungje-Q10-F01.figure.json", "utf8")),
  );
  const m = f.marks![3] as Spinner;
  function proof() {
    const labels: TextSources = new Map();
    const spec = compileFigureInput(f, undefined, labels);
    return {spec, paths: [...labels.values()].filter((q) => q.includes("slices") && defaultLabelText(q))};
  }
  assert.equal(proof().paths.length, 8);
  m.angle = 35;
  m.slices.reverse();
  m.slices[1].dx = 3;
  const {spec, paths} = proof();
  assert.equal(paths.length, 8);
  assert.equal(defaultLabelText(paths.find((k) => k.join("/") === "marks/3/slices/0/title")!), "(다)");
  assert.doesNotMatch(await renderSVG(spec), /<image\b|data:image|base64|Infinity|NaN/);
  m.slices[2].text = "외식비로 2만 원 지출";
  assert.equal(proof().paths.length, 7);
  m.imprint!.disabled = true;
  assert.equal(proof().paths.length, 0);
});
test("classroom instructions select the labelled wheel and validate the actual model example", () => {
  const task = "선생님이 소득과 지출이 적힌 회전판을 들고 있는 경제 문항을 그려 줘";
  const doc: FigureSpec = {figureVersion: 1, page: {width: 660, height: 580}, marks: []};
  const create = (key: string, at?: {x: number; y: number}) =>
    key === "examSpinner" ? makeSpinner(at?.x ?? 300, at?.y ?? 300) : undefined;
  assert.equal(objectTurn({doc, scope: {}, task}), undefined);
  const presets = relatedPresets(task);
  assert.ok(presets.includes("examSpinner") && presets.includes("examPresenter"));
  const guide = operationGuide({doc, scope: {}, presets: ["examSpinner"], task, create});
  const sample = guide.match(/For a wheel .*?use (.+?)\. Angles/)?.[1];
  assert.ok(sample);
  const value = expandMark(JSON.parse(sample), create) as Spinner;
  check(value);
  assert.equal(value.x, 320);
  assert.equal(value.slices[1].weight, 2);
  assert.ok(value.slices[0].text?.includes("\n"));
});
