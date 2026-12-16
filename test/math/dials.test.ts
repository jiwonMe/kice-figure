import test from "node:test";
import assert from "node:assert/strict";
import {dialsFor, labelPt} from "../../src/math/dials.js";
import {mathPresets} from "../../src/math/presets.js";
import {renderMathSync} from "../../src/math/render.js";
import {inspectMath} from "../../src/math/inspect.js";
import {readSource, setAnnotation} from "../../src/math/source.js";
import {moveHandle} from "../../src/math/manipulate.js";
import {coordinates} from "../../src/math/coordinates.js";
import {inputsOf, setInputs} from "../../src/math/parameters.js";

test("dimension labels use only the preceding matching comment and survive numeric edits", () => {
  const dsl = [
    "# width: 가로 길이",
    "@let: width = 8",
    "# old: unrelated",
    "@let: height = 3",
    "# u: 길이",
    "@let: u = 4",
    "# v: 길이",
    "@let: v = 9",
  ].join("\n");
  const values = inputsOf(readSource(dsl));
  assert.deepEqual(
    [...values.values()].map((q) => q.title),
    ["가로 길이", "height", "u", "v"],
  );
  assert.equal(setInputs(dsl, {width: 2}), dsl.replace("= 8", "= 2"));
});

function output(dsl: string) {
  const m = {type: "mathDiagram" as const, x: 0, y: 0, width: 620, dsl};
  const r = renderMathSync(m, true);
  return {dsl, ...r, inspection: inspectMath(m, r)};
}
test("math properties expose only independent inputs, and apply to the complete selection", () => {
  const dsl = mathPresets.mathTriangle.dsl.replace(
    "A: FreePoint(-0.8, 4.3)",
    "@let: a = -0.8 # 높이의 발\n@let: b = 4.3\nA: FreePoint(%{a}, %{b})".replaceAll("%{", "$" + "{"),
  );
  const d = dialsFor(dsl, ["A"]);
  assert(!d.numbers.some((q) => q.name === "점 X"));
  assert.equal(d.numbers.find((q) => q.name === "변수 a")!.set(1), dsl.replace("-0.8 #", "1 #"));
  const both = dialsFor(dsl, ["B", "H"]);
  const size = both.numbers.find((q) => q.name === "글자 크기 pt")!.set(12);
  const s = readSource(size);
  for (const id of ["B", "H"]) assert(Math.abs(labelPt(s, s.byId.get(id)!) - 12) < 1e-5);
  assert.equal(labelPt(s, s.byId.get("C")!), 9);
  const dashed = dialsFor(dsl, ["BC", "AB"]).switches[0].set(true);
  assert.match(dashed, /Annotation\(AB, .*lineDash=\[4,3\]/);
  assert.match(dashed, /Annotation\(BC, .*lineDash=\[4,3\]/);
  output(dashed);
});
test("division, homothety and arc endpoints retain their construction under a pointer gesture", () => {
  const dsl =
    mathPresets.mathBlank.dsl +
    "\nO: FreePoint(0,0)\nB: FreePoint(3,0)\nM: Division(O, B, m=2, n=1, kind=internal)\nP: DilatePoint(B about O, factor=0.7)\nT: ArcEnd(center=O, radiusPoint=B, angle=0.2)";
  const r = output(dsl),
    c = coordinates(r.inspection.frame!, r.scene);
  for (const [id, x, y] of [
    ["M", 1, 0],
    ["P", -2, 0],
    ["T", 0, 3],
  ] as const) {
    const next = moveHandle(r, {id, part: "point"}, [id], r.inspection.points[id], c.canvas({x, y}), false, 0);
    const after = output(next);
    const pos = c.world(after.inspection.points[id]);
    assert(Math.abs(pos.x - x) + Math.abs(pos.y - y) < 1e-3, id + " " + JSON.stringify(pos));
    assert.equal(readSource(dsl).byId.get(id)?.kind, readSource(next).byId.get(id)?.kind);
    assert.deepEqual(after.inspection.points.B, r.inspection.points.B);
  }
});

test("scrubbing different stroke widths preserves their offsets even at a limit; entry unifies them", () => {
  const dsl = setAnnotation(setAnnotation(mathPresets.mathTriangle.dsl, "AB", {lineWidth: 1}), "AH", {lineWidth: 3});
  const d = dialsFor(dsl, ["AB", "AH"]);
  const widths = d.numbers.find((q) => q.name === "선 굵기")!;
  assert.deepEqual(widths.mixed?.range, [1, 3]);
  assert.equal(d.switches.find((q) => q.name === "점선")?.mixed, true);
  const read = (dsl: string) => {
    const s = readSource(dsl);
    return ["AB", "AH"].map((k) => Number(s.notes.get(k)!.fields.lineWidth));
  };
  assert.equal(widths.mixed!.shift(0), dsl);
  assert.deepEqual(read(widths.mixed!.shift(-100)), [0.05, 2.05]);
  assert.deepEqual(read(widths.mixed!.shift(0.5)), [1.5, 3.5]);
  assert.deepEqual(read(widths.mixed!.shift(99)), [48, 50]);
  assert.deepEqual(read(widths.set(2.25)), [2.25, 2.25]);
  assert.deepEqual(dialsFor(dsl, ["AH", "AB"]).numbers[0].mixed?.range, [1, 3]);
  output(widths.mixed!.shift(0.5));
});

test("multi-selection cannot replace a dependent style with a number, regardless of selection order", () => {
  const formula = "$" + "{x}";
  const dsl = setAnnotation(mathPresets.mathTriangle.dsl, "B", {
    pointSize: formula,
    labelDistance: formula,
    labelSize: formula,
  });
  for (const ids of [
    ["A", "B"],
    ["B", "A"],
  ]) {
    const d = dialsFor(dsl, ids);
    for (const name of ["점 크기", "라벨 간격", "글자 크기 pt"]) assert(!d.numbers.some((q) => q.name === name));
  }
  const line = setAnnotation(dsl, "AB", {lineWidth: formula});
  const edges = dialsFor(line, ["BC", "AB"]);
  assert(!edges.numbers.some((q) => q.name === "선 굵기"));
  assert.equal(readSource(edges.switches[0].set(true)).notes.get("AB")?.fields.lineWidth, formula);
});
