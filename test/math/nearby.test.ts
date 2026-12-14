import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {readSource} from "../../src/math/source.js";
import {inspectMath} from "../../src/math/inspect.js";
import {length} from "../../src/math/coordinates.js";
import {renderMathSync} from "../../src/math/render.js";
import {inputsOf, setInputs} from "../../src/math/parameters.js";
import {nearbyPointEdit} from "../../src/math/motion/nearby.js";
const original = readFileSync("test/math/fixtures/chord.kicedraw", "utf8");
function view(dsl: string) {
  const m = {type: "mathDiagram" as const, width: 709, x: 0, y: 0, dsl};
  return inspectMath(m, renderMathSync(m, true), false);
}

test("a shortened group translation keeps both roots of a secant and one common delta", () => {
  const proposed = original.replaceAll(",0.5)", ",2)");
  assert.throws(() => view(proposed), /교점/);
  const dsl = nearbyPointEdit(original, {ids: ["A", "B"], proposed})!;
  const after = view(dsl);
  const a = readSource(dsl).byId.get("A")!,
    b = readSource(dsl).byId.get("B")!;
  assert.equal(a.positional[1], b.positional[1]);
  assert(+a.positional[1] < 1.25 && +a.positional[1] > 1.23);
  assert(length(after.points.P, after.points.Q) > 9);
  const rest = (v: string) => v.replace(/^[AB]: FreePoint.*$/gm, "");
  assert.equal(rest(dsl), rest(original));
  assert.equal(nearbyPointEdit(original, {ids: ["O"], proposed}), undefined);
  assert.equal(nearbyPointEdit(original, {ids: ["unused"], proposed}), undefined);
});

test("a very large input change near an asymptote can still offer a printable position", () => {
  const {dsl} = JSON.parse(readFileSync("examples/reference/2023-CSAT-math_prob-Q28-F01.figure.json", "utf8")).marks[0];
  const proposed = setInputs(dsl, {cutSq: 2263});
  assert.throws(() => view(proposed));
  const next = nearbyPointEdit(dsl, {ids: ["C"], proposed})!;
  const val = inputsOf(readSource(next)).get("cutSq")!;
  assert(val.value > 5 && val.value < 8);
  assert.equal(next, setInputs(dsl, {cutSq: val.value}));
  assert(length(view(dsl).points.C, view(next).points.C) > 1);
});

test("a circle grip retraces only the short arc across the parameter seam", () => {
  const dsl = original.split("---annotations---")[0] + "R: PointOnPath(c,t=0.98)\n";
  const next = nearbyPointEdit(dsl, {ids: ["R"], proposed: dsl.replace("0.98", "0.01")})!;
  const t = +readSource(next).byId.get("R")!.fields.t;
  assert(t > 0.009 && t < 0.01);
});
