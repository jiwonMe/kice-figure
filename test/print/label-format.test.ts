import assert from "node:assert/strict";
import {test} from "node:test";
import {formatSelection, nextOperand} from "../../src/print/label-format.js";

test("label decoration preserves adjacent Korean and the selected variable, and toggles off", () => {
  const first = formatSelection("속도 v", {start: 3, end: 4}, "italic");
  assert.deepEqual(first, {value: "속도 *v*", start: 4, end: 5});
  assert.deepEqual(formatSelection(first.value, first, "italic"), {value: "속도 v", start: 3, end: 4});
  assert.equal(formatSelection("H2O", {start: 1, end: 2}, "sub").value, "H_{2}O");
  assert.equal(formatSelection("x^{12}", {start: 1, end: 6}, "sup").value, "x12");
  assert.equal(formatSelection("속력 ", {start: 3, end: 3}, "vector").value, "속력 \\vec{v}");
});
test("fraction placeholders and a/b conversion use textarea offsets", () => {
  const result = formatSelection("v=", {start: 2, end: 2}, "fraction");
  assert.equal(result.value, "v=\\frac{a}{b}");
  assert.equal(result.value.slice(result.start, result.end), "a");
  const second = nextOperand(result.value, result)!;
  assert.equal(result.value.slice(second.start, second.end), "b");
  assert.deepEqual(nextOperand(result.value, second, true), {start: result.start, end: result.end});
  assert.equal(nextOperand(result.value, second)?.end, result.value.length);
  assert.equal(formatSelection("1/10", {start: 0, end: 4}, "fraction").value, "\\frac{1}{10}");
  assert.equal(nextOperand("hello", {start: 1, end: 3}), undefined);
});

test("a braced script can be pasted, edited and typeset inside either operand", async () => {
  const raw = "v_{A}/10^{−3}";
  const q = formatSelection(raw, {start: 0, end: raw.length}, "fraction");
  assert.equal(q.value, "\\frac{v_{A}}{10^{−3}}");
  const to = nextOperand(q.value, {start: 7, end: 11})!;
  assert.equal(q.value.slice(to.start, to.end), "10^{−3}");
  const back = nextOperand(q.value, to, true)!;
  assert.equal(q.value.slice(back.start, back.end), "v_{A}");
  const {DiagramPainter} = await import("../../src/graphics/diagram.js");
  const {diagramText} = await import("../../src/graphics/diagram-text.js");
  const p = new DiagramPainter(1);
  diagramText(p, 72, 60, q.value, 18);
  assert.equal(p.marks.filter((m) => m.type === "text").length, 2);
  assert.equal(p.marks.filter((m) => m.type === "path").length, 1);
  assert(!JSON.stringify(p.marks).includes("frac"));
  const many = new DiagramPainter(1);
  diagramText(many, 40, 50, q.value + " + \\frac{*E*_a}{*Z*^{∗}}", 18);
  assert.equal(many.marks.filter((m) => m.type === "path").length, 2);
  assert(!JSON.stringify(many.marks).includes("frac"));
});
