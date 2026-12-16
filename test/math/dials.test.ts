import test from "node:test";
import assert from "node:assert/strict";
import {dialsFor, labelPt} from "../../src/math/dials.js";
import {automaticLength, updateLabel} from "../../src/math/edit.js";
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

test("segment and vector labels can switch between hidden, manual and measured on the printed sheet", () => {
  for (const kind of ["Segment", "Vector"]) {
    const dsl = mathPresets.mathTriangle.dsl.replace("AB: Segment", "AB: " + kind);
    const manual = updateLabel(dsl, "AB", "7");
    assert(output(manual).inspection.labels.AB);
    const moved = setAnnotation(manual, "AB", {
      labelAnchor: '"end"',
      labelSide: '"right"',
      labelOffset: 0,
      lineWidth: 2,
    });
    const next = updateLabel(moved, "AB", "$x$");
    assert.deepEqual({...readSource(next).notes.get("AB")!.fields}, {
      ...readSource(moved).notes.get("AB")!.fields,
      label: '"$x$"',
    });
    assert(output(next).inspection.labels.AB);
    const off = updateLabel(next, "AB", "");
    assert(!output(off).inspection.labels.AB);
    assert.equal(readSource(off).notes.get("AB")?.fields.lineWidth, "2");
    const measured = updateLabel(off, "AB", "", true);
    const s = readSource(measured);
    assert(automaticLength(s, s.byId.get("AB")!));
    assert(output(measured).inspection.labels.AB);
    const sized = dialsFor(measured, ["AB"])
      .numbers.find((n) => n.name === "글자 크기 pt")!
      .set(11);
    assert(output(sized).inspection.labels.AB.width > output(measured).inspection.labels.AB.width);
    assert(!output(updateLabel(sized, "AB", "")).inspection.labels.AB);
  }
});

test("default hatch settings, angles, spacing and opacity all affect printed vector strokes", () => {
  const dsl = mathPresets.mathArea.dsl;
  const solid = dialsFor(dsl, ["shade"]);
  assert(!solid.numbers.some((n) => n.name === "빗금 각도"));
  const hatch = solid.switches.find((sw) => sw.name === "빗금")!.set(true);
  const numbers = dialsFor(hatch, ["shade"]).numbers;
  const get = (name: string) => numbers.find((n) => n.name === name)!;
  const stroke = (dsl: string) => {
    const item = output(dsl).scene.items[0];
    assert(item.kind === "path");
    return item;
  };
  assert.equal(get("빗금 각도").value, 45);
  assert.equal(get("빗금 간격").value, 6);
  const line = stroke(hatch);
  assert.notEqual(stroke(get("빗금 각도").set(0)).d, line.d);
  assert.notEqual(stroke(get("빗금 간격").set(4)).d, line.d);
  assert.equal(line.stroke, "#000000");
  const half = get("불투명도").set(0.5);
  assert.equal(stroke(half).stroke, "#808080");
  assert.equal(stroke(half).d, line.d);
  assert.match(half, /fillColor=0, fillOpacity=0.5/);
  const expression = hatch.replace('pattern="hatch"', 'pattern="hatch", patternSpacing=$' + "{rootX}");
  assert(!dialsFor(expression, ["shade"]).numbers.some((n) => n.name === "빗금 간격"));
});
