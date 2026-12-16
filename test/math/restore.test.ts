import assert from "node:assert/strict";
import test from "node:test";
import {restoreOptions} from "../../src/math/restore.js";
import {readSource, setAnnotation, setFields, setDirective} from "../../src/math/source.js";
import {setAxes, updateLabel} from "../../src/math/edit.js";
import {setInputs, setSlider, inputsOf} from "../../src/math/parameters.js";
import {axesInfo} from "../../src/math/axes.js";

const base = [
  '@version: "1.1.0"',
  "@printWidthMm: 60",
  "@axes: xMin=-3, xMax=4, yMin=-2, yMax=3",
  "# slider a: 1, 5, 0.1",
  "@let: a = 2",
  "A: FreePoint(0,0)",
  "B: FreePoint(1,1)",
  "C: FreePoint(2,1)",
  "D: FreePoint(3,${a})",
  "AB: Segment(A -> B)",
  "BC: Segment(B -> C)",
  "---annotations---",
  "s: Annotation(AB, visible=true, lineWidth=2, lineDash=[5,3]) # ink",
  'caption: Text(x=3, y=${a}, text="A", fontSize=12)',
  'region: FillRegion(seedX=0, seedY=1, pattern="hatch", patternSpacing=6, fillOpacity=1)',
].join("\n");

function reset(dsl: string, ids: string[], name: string) {
  const actions = restoreOptions(readSource(dsl), readSource(base), ids);
  const group = actions.find((q) => q.name === name);
  assert(group, name);
  return group.apply();
}

test("resetting a mixed selection restores each stroke without deleting a new caption or geometry", () => {
  let dsl = setAnnotation(base, "AB", {lineWidth: 6, lineDash: undefined});
  dsl = setAnnotation(dsl, "BC", {lineWidth: 6, lineDash: "[4,3]"});
  dsl = updateLabel(dsl, "BC", "$x$");
  dsl = setFields(dsl, "B", {}, ["1", "3"]);
  dsl = dsl.replace("A: FreePoint", "# reorder\nN: FreePoint(2,0)\nA: FreePoint");
  const ids = ["AB", "BC", "N", "B"];
  const n = reset(dsl, ids, "선 굵기와 점선");
  const s = readSource(n);
  assert.equal(s.notes.get("AB")?.fields.lineWidth, "2");
  assert.equal(s.notes.get("AB")?.fields.lineDash, "[5,3]");
  assert(n.includes("# ink"));
  assert.equal(s.notes.get("BC")?.fields.lineWidth, undefined);
  assert.equal(s.notes.get("BC")?.fields.lineDash, undefined);
  assert.equal(s.notes.get("BC")?.fields.label, '"$x$"');
  assert.equal(s.notes.get("BC")?.fields.labelAnchor, '"middle"');
  assert.deepEqual(s.byId.get("B")?.positional, ["1", "3"]);
  assert(s.byId.has("N"));
  assert.deepEqual(
    restoreOptions(s, readSource(base), ids).map((q) => q.name),
    ["위치"],
  );
  assert(!readSource(reset(setAnnotation(base, "BC", {lineWidth: 7}), ["BC"], "선 굵기와 점선")).notes.has("BC"));
});
test("independent restores keep expressions, caption text and fill seeds and skip replaced rows", () => {
  const ids = ["A", "C", "D", "caption", "region"];
  let dsl = setFields(base, "A", {}, ["1", "1"]);
  dsl = dsl.replace("C: FreePoint(2,1)", "C: MidPoint(A,B)");
  dsl = setFields(dsl, "D", {}, ["4", "${a+1}"]);
  dsl = setFields(dsl, "caption", {x: 9, y: "${a*2}", text: '"B"', fontSize: 18});
  dsl = setFields(dsl, "region", {patternSpacing: 12, fillOpacity: 0.7, seedX: 2});
  const placed = reset(dsl, ids, "위치");
  const next = readSource(placed);
  assert.deepEqual(next.byId.get("A")?.positional, ["0", "0"]);
  assert.equal(next.byId.get("C")?.kind, "MidPoint");
  assert.deepEqual(next.byId.get("D")?.positional, ["4", "${a+1}"]);
  assert.equal(next.byId.get("caption")?.fields.y, "${a*2}");
  assert.equal(next.byId.get("caption")?.fields.x, "3");
  const labels = reset(placed, ids, "점과 라벨 서식");
  assert.equal(readSource(labels).byId.get("caption")?.fields.fontSize, "12");
  assert.equal(readSource(labels).byId.get("caption")?.fields.text, '"B"');
  const fill = readSource(reset(labels, ids, "채우기와 빗금"));
  assert.equal(fill.byId.get("region")?.fields.patternSpacing, "6");
  assert.equal(fill.byId.get("region")?.fields.fillOpacity, "1");
  assert.equal(fill.byId.get("region")?.fields.seedX, "2");
  assert(!restoreOptions(fill, readSource(base), ids).length);
});
test("restore board dimensions, axes and parameters separately and respect narrowed slider bounds", () => {
  const s = readSource(base);
  let dsl = setDirective(base, "frame", "x=-3, y=-3, width=8, height=9");
  dsl = setDirective(dsl, "mathRenderer", '"mathjax"');
  dsl = setDirective(dsl, "printWidthMm", 100);
  dsl = setInputs(dsl, {a: 4});
  dsl = setAxes(dsl, true, {xMin: -7, yMax: 9, xLabel: '"t"'});
  const bounds = reset(dsl, [], "좌표축 범위");
  assert.equal(axesInfo(readSource(bounds), [])?.bounds.xMin, -3);
  assert(bounds.includes('xLabel="t"'));
  const frame = reset(bounds, [], "작도 영역");
  assert.equal(readSource(frame).frame, undefined);
  assert.equal(readSource(frame).mm, 100);
  const print = readSource(reset(frame, [], "인쇄와 수식"));
  assert.equal(print.mm, 60);
  assert(!print.meta.has("mathRenderer"));
  assert.equal(inputsOf(print).get("a")?.value, 4);
  assert.equal(inputsOf(readSource(reset(dsl, [], "문제의 변수"))).get("a")?.value, 2);
  const narrowed = setSlider(print.lines.join("\n"), "a", {lo: 3, hi: 5, step: 0.1});
  assert(!restoreOptions(readSource(narrowed), s, []).length);
});

test("restoring a corrected document never reintroduces a broken geometry constraint", () => {
  const original = readSource(base + "\n---constraints---\nbad: FixedAngle(A,B,missing, deg=90)");
  const edited = readSource(setAnnotation(setFields(base, "A", {}, ["4", "2"]), "AB", {lineWidth: 3}));
  const options = restoreOptions(edited, original, ["A", "AB"]);
  assert.deepEqual(
    options.map((o) => o.name),
    ["선 굵기와 점선"],
  );
  assert.deepEqual(readSource(options[0].apply()).byId.get("A")?.positional, ["4", "2"]);
});
