import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {dialsFor, labelPt, resizeLabel} from "../../src/math/dials.js";
import {inputsOf, setInputs, setSlider, sliderValue} from "../../src/math/parameters.js";
import {pointMotions} from "../../src/math/motion/inputs.js";
import {controlValues, writeControlValues} from "../../src/math/motion/control-values.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {readSource} from "../../src/math/source.js";
import {inspectMath} from "../../src/math/inspect.js";
import {renderMathSync} from "../../src/math/render.js";
import {coordinates} from "../../src/math/coordinates.js";

const dsl: string = JSON.parse(readFileSync("examples/reference/2023-CSAT-math_common-Q10-F01.figure.json", "utf8"))
  .marks[0].dsl;
const limits = {lo: 1.25, hi: 3.5, step: 0.01};
function open(dsl: string) {
  const m = {type: "mathDiagram" as const, x: 0, y: 0, width: 838, dsl};
  const out = renderMathSync(m, true),
    ins = inspectMath(m, out);
  const frame = ins.frame!,
    coords = coordinates(frame, out.scene);
  const slide = (id: string, dist: number, exact = false) =>
    solveMotion(m, {ids: [id], frame, delta: {x: dist * coords.scale, y: 0}, coordinates: exact ? "x" : undefined});
  return {m, out, ins, coords, slide};
}

test("a parameter can have an editable bounded slider without changing the print or losing its title", () => {
  const s = readSource(dsl),
    p = inputsOf(s).get("R")!;
  assert.equal(p.title, "경계선 위치");
  assert.deepEqual(p.slider, limits);
  assert.deepEqual(dialsFor(dsl, ["S"]).numbers.find((q) => q.name === "변수 R")?.bounds, [1.25, 3.5, 0.01]);
  const plain = setSlider(dsl, "R");
  assert.equal(setSlider(plain, "R", limits), dsl);
  assert.equal(open(plain).out.svg, open(dsl).out.svg);
  assert.throws(() => setInputs(dsl, {R: 4}), /3\.5/);
  assert.throws(() => setSlider(dsl, "R", {...limits, lo: 2.2}), /포함/);
  assert.throws(() => setSlider(dsl, "R", {...limits, step: 0}), /간격/);
  assert.throws(() => setSlider(dsl, "k", limits), /독립 변수/);
  for (const bad of ["4, 7, 1", "-a, 3, .5", "0,3,0", "-4,,1", "4,2,0.5"])
    assert.equal(inputsOf(readSource("# slider R: " + bad + "\n" + plain)).get("R")?.slider, undefined);
  assert.equal(sliderValue(2.239, limits), 2.24);
  assert.equal(sliderValue(3.49, {...limits, step: 0.1}), 3.5);
  const fields = controlValues(s, "S", pointMotions(s).get("S")!.drives[0]);
  assert.equal(fields[0].name, "경계선 위치");
  assert.equal(fields[0].step, 0.01);
  assert.throws(() => writeControlValues(s, fields, ["1.24"]), /1.25/);
  assert.equal(writeControlValues(s, fields, ["17/8"]), setInputs(dsl, {R: 2.125}));
});

test("both ends of the exam boundary move the wall, labels and fill anchors without losing the area relation", () => {
  const {ins, coords, slide} = open(dsl);
  for (const [id, delta, value] of [
    ["S", 0.168, 2.17],
    ["E", -0.431, 1.57],
    ["S", -6, 1.25],
    ["E", 6, 3.5],
  ] as const) {
    const next = slide(id, delta);
    assert.equal(next.dsl, setInputs(dsl, {R: value}));
    assert(Math.abs(next.distance - Math.abs(value - 2) * coords.scale) < 0.002);
    assert(Math.abs(next.error - Math.abs(value - 2 - delta) * coords.scale) < 0.002);
    const b = open(next.dsl);
    for (const name of ["S", "E"]) {
      assert(Math.abs(b.coords.world(b.ins.points[name]).x - value) < 0.00001);
      assert.equal(b.ins.points[name].y, ins.points[name].y);
    }
    for (const name of ["rightEdge", "textA", "textB"]) assert.notDeepEqual(b.ins.labels[name], ins.labels[name]);
    for (const name of ["left", "right"]) assert.notDeepEqual(b.ins.seeds![name], ins.seeds![name]);
    assert.match(next.dsl, /k = R\^3\/4\+2\*R\^2\/3/);
  }
  const exact = slide("E", 0.125, true);
  const v = inputsOf(readSource(exact.dsl)).get("R")!.value;
  assert(Math.abs(v - 2.125) < 1e-6);
  assert.equal(slide("S", 0.002).dsl, dsl);
});

function oneParameter(expr: string, initial: number, slider: string) {
  return open(
    [
      '@version: "1.1.0"',
      "@printWidthMm: 60",
      "@frame: x=-2, y=-2, width=6, height=5",
      "# slider a: " + slider,
      "@let: a = " + initial,
      "P: FreePoint(${" + expr + "}, ${0})",
      "A: FreePoint(0,1)",
      "S: Segment(A -> P)",
      "---annotations---",
      "pa: Annotation(P, visible=true, pointSize=2.5)",
    ].join("\n"),
  );
}

test("a very narrow parameter interval still has two directions and two endpoints", () => {
  for (const base of [0, 1]) {
    const f = "(a-" + base + ")*1000000";
    const range = [base, base + 0.000002, 0.00000001].join(", ");
    const a = oneParameter(f, base + 0.000001, range);
    const track = studyPoint(a.m, "P", a.ins.frame!, {zoom: 1})!.drives[0];
    assert(track.axis && Math.abs(track.axis.x) > 0.999);
    assert.equal(track.locus?.arms.length, 2);
    for (const [dx, x] of [
      [-3, 0],
      [-0.142, 0.86],
      [0.142, 1.14],
      [3, 2],
    ]) {
      const moved = a.slide("P", dx);
      const b = open(moved.dsl);
      assert(Math.abs(b.coords.world(b.ins.points.P).x - x) < 1e-6);
      if (x !== 0) assert.notEqual(moved.detail, "a " + base);
      if (!x || x === 2) {
        const guide = studyPoint(b.m, "P", b.ins.frame!, {zoom: 1})!.drives[0].locus;
        assert.equal(guide?.arms.length, 1);
        assert.equal(b.slide("P", Math.sign(dx)).dsl, moved.dsl);
        assert(b.slide("P", -Math.sign(dx)).distance > 80);
      }
    }
    const precise = open(a.slide("P", 0.345678, true).dsl);
    assert(Math.abs(precise.coords.world(precise.ins.points.P).x - 1.345678) < 1e-6);
  }
});
test("zero derivative at a stationary inflection does not lock the point or route the drag to its support", () => {
  for (const n of [3, 4]) {
    const a = oneParameter("a^" + n, 0, "-2, 2, 0.001");
    const motion = studyPoint(a.m, "P", a.ins.frame!, {zoom: 1})!;
    assert(!motion.fixed);
    assert.equal(motion.drives[0].locus?.arms.length, 2);
    for (const x of [-0.5, 0.5]) {
      const result = a.slide("P", x, true);
      if (n === 4 && x < 0) assert.equal(result.dsl, a.m.dsl);
      else {
        const b = open(result.dsl);
        assert(Math.abs(b.coords.world(b.ins.points.P).x - x) < 0.000001);
        assert.equal(b.ins.points.A.x, a.ins.points.A.x);
      }
    }
  }
});

test("label grips change the base point size without unlinking the responsive factor", () => {
  const s = readSource(dsl),
    q = s.byId.get("textA")!;
  assert.equal(labelPt(s, q), 10.285714);
  const after = resizeLabel(dsl, q, 9);
  assert.equal(readSource(after).byId.get(q.id)?.fields.fontSize, "${14*areaScale}");
  const small = setInputs(after, {R: 1.25});
  assert(open(small).ins.labels.textA.width < open(after).ins.labels.textA.width);
  const sym = dsl.replace("${16*areaScale}", "${areaScale+10}");
  const linked = readSource(sym);
  assert.equal(resizeLabel(sym, linked.byId.get(q.id)!, 9), sym);
});
