import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {readSource} from "../../src/math/source.js";
import {mathPresets} from "../../src/math/presets.js";
import {renderMathSync} from "../../src/math/render.js";
import {inspectMath} from "../../src/math/inspect.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {coordinates, length} from "../../src/math/coordinates.js";
import {branchSpec, chooseBranch} from "../../src/math/branches/edit.js";
import {construct, canPick} from "../../src/math/construction.js";
import {chooseIntersection, locateBranches} from "../../src/math/branches/probe.js";

const mark = (dsl: string) => ({type: "mathDiagram" as const, x: 0, y: 0, dsl, width: 720});
function show(dsl: string) {
  const m = mark(dsl);
  const print = renderMathSync(m, true);
  const ins = inspectMath(m, print, false);
  const view = coordinates(ins.frame!, print.scene);
  return {warnings: print.scene.warnings, point: (id: string) => view.world(ins.points[id])};
}
function exam(code: string) {
  return JSON.parse(readFileSync("examples/reference/" + code + ".figure.json", "utf8")).marks[0].dsl as string;
}
test("expose distinct, engine-measured intersections on request. Retain the control even at a stationary root", () => {
  const {dsl} = mathPresets.mathArea;
  const s = readSource(dsl);
  const study = (value: string, extra: boolean) => studyPoint(mark(value), "Q", s.frame!, undefined, extra)!;
  assert.equal(study(dsl, false).branches, undefined);
  const {current, options} = study(dsl, true).branches!;
  assert.equal(current, 1);
  assert.deepEqual(
    options.map((p) => p.index),
    [0, 1],
  );
  assert(length(options[0], {x: 0, y: 0}) < 1e-6);
  assert(length(options[1], show(dsl).point("Q")) < 1e-6);
  const next = chooseBranch(s, "Q", 0);
  assert.equal(next, dsl.replace("Intersect(f, g, index=1)", "Intersect(f, g, index=0)"));
  assert(length(show(next).point("Q"), options[0]) < 1e-6);
  assert.equal(study(next, true).branches?.options.length, 2);
  assert.equal(chooseBranch(readSource(next), "Q", 1), dsl);
});
test("exchange the two tangent points and preserve names, connected segments, clear label positions and comments", () => {
  const dsl = mathPresets.mathCircle.dsl.replace("index=0)", "index=0) # lower");
  const s = readSource(dsl);
  const b = locateBranches(s, "T")!;
  assert.equal(b.label, "접점");
  assert.equal(b.options[1].peer, "S");
  assert.throws(() => chooseBranch(s, "T", 1), /맞바꿀/);
  assert.throws(() => chooseBranch(s, "T", 1, "P"), /맞바꿀/);
  const next = chooseBranch(s, "T", 1, "S");
  const a = show(dsl),
    z = show(next);
  assert.deepEqual(z.warnings, []);
  assert.deepEqual(z.point("T"), a.point("S"));
  assert.deepEqual(z.point("S"), a.point("T"));
  assert.deepEqual(z.point("P"), a.point("P"));
  assert.match(next, /T: Tangent\(.+index=1\) # lower/);
  assert.equal(chooseBranch(readSource(next), "S", 1, "T"), dsl);
});
test("preserve the zero-based three-root ordering of 2024 June Q10. Unused and named roots work independently", () => {
  const dsl = exam("2024-JUN-math_common-Q10-F01");
  const s = readSource(dsl);
  const b = locateBranches(s, "P")!;
  assert.deepEqual(
    b.options.map((c) => [c.index, Math.round(Math.abs(c.x)), c.peer]),
    [
      [0, 0, undefined],
      [1, 2, undefined],
      [2, 3, "Q"],
    ],
  );
  assert.deepEqual(show(chooseBranch(s, "P", 0)).point("P"), {x: 0, y: 0});
  const result = chooseBranch(s, "P", 2, "Q");
  const a = show(result);
  assert.deepEqual(a.point("P"), {x: 3, y: 0});
  assert.deepEqual(a.point("Q"), {x: 2, y: 0});
  assert.equal(chooseBranch(readSource(result), "P", 1, "Q"), dsl);
});
test("a selected candidate must still pass the complete dependent construction and closed-region checks", () => {
  const invalid = exam("2023-SEP-math_common-Q12-F01");
  const s = readSource(invalid);
  assert.throws(() => show(chooseBranch(s, "A", 0, "B")), /H · 기하/);
  assert.equal(s.lines.join("\n"), invalid);
  const fill = exam("2023-JUN-math_geo-Q26-F01");
  assert.throws(() => show(chooseBranch(readSource(fill), "A", 0)), /inner · 닫힌 면/);
});
test("do not propose duplicate clamped roots, symbolic choices, non-points or implausible indices", () => {
  const s = readSource(mathPresets.mathTangent.dsl);
  assert.equal(locateBranches(s, "T"), undefined);
  assert.equal(locateBranches(s, "f"), undefined);
  const q = readSource(mathPresets.mathArea.dsl).byId.get("Q")!;
  assert.equal(branchSpec({...q, fields: {index: "$" + "{side}"}}), undefined);
  assert.equal(branchSpec({...q, fields: {index: "1.5"}}), undefined);
  for (const index of [NaN, 0.5, -1, 20]) assert.throws(() => chooseBranch(s, "T", index), /번호/);
  assert.throws(() => chooseBranch(s, "f", 0), /후보/);
});
test("never merge or relabel multiple existing owners of the same alternative", () => {
  const source = mathPresets.mathCircle.dsl.replace(
    "---annotations---",
    "V: Tangent(P, Circle(center=O, through=R), index=1)\n---annotations---",
  );
  const s = readSource(source);
  assert.equal(locateBranches(s, "T"), undefined);
  assert.throws(() => chooseBranch(s, "T", 1, "S"), /여러 점/);
});

test("the intersection tool recreates all nine axis contacts on the six exam sheets without swapping named roots", () => {
  let count = 0;
  for (const code of [
    "2023-SEP-math_calc-Q29-F01",
    "2023-SEP-math_common-Q21-F01",
    "2024-JUN-math_common-Q10-F01",
    "2026-SEP-math_common-Q14-F01",
    "2026-SEP-math_geo-Q29-F01",
    "2028-SAMPLE-math_sample-Q17-F01",
  ]) {
    const original = exam(code),
      source = readSource(original),
      shown = show(original);
    for (const row of source.rows) {
      if (row.kind !== "Intersect" || !row.positional.some((q) => q.startsWith("Axis("))) continue;
      const at = shown.point(row.id);
      const hits = row.positional.map((k) => ({...at, id: k.replace(/^Axis\(([xy])\)$/, "@axis:$1")}));
      const edit = construct(original, "intersect", hits, {label: false});
      const fresh = edit.ids[0];
      const dsl = chooseIntersection(edit.dsl, {intersection: fresh, at, tolerance: 1e-3});
      const result = readSource(dsl);
      const copy = result.byId.get(fresh)!;
      assert.equal(copy.kind, "Intersect");
      assert.deepEqual(copy.positional, row.positional);
      assert.equal(copy.fields.index, row.fields.index, code + " " + row.id);
      assert(!dsl.includes("@axis:"));
      for (const q of source.rows.filter((q) => q.kind === "Intersect"))
        assert.deepEqual(result.byId.get(q.id)?.fields, q.fields);
      assert(length(show(dsl).point(fresh), at) < 1e-4, code + " " + fresh);
      count++;
    }
  }
  assert.equal(count, 9);
});
test("only real axes can be picked, and approximate contacts may not silently jump to an unrelated root", () => {
  const dsl = readFileSync("test/math/fixtures/snap-axes.kicedraw", "utf8"),
    s = readSource(dsl);
  assert(canPick(s, "intersect", [], "@axis:y"));
  assert(!canPick(s, "pointOn", [], "@axis:y"));
  assert(!canPick(s, "intersect", [], "@axis:z"));
  assert(!canPick(readSource(dsl.replace("xMin=-3.7", "xMin=0.5")), "intersect", [], "@axis:y"));
  assert(!canPick(readSource(dsl.replace('xLabel="t"', "visible=false")), "intersect", [], "@axis:x"));
  const {dsl: added, ids} = construct(dsl, "intersect", [
    {x: 0, y: 1, id: "@axis:y"},
    {x: 1, y: -1, id: "c"},
  ]);
  assert.match(
    chooseIntersection(added, {intersection: ids[0], at: {x: 1, y: -1}}),
    /Intersect\(Axis\(y\), c, index=1\)/,
  );
  assert.throws(() => chooseIntersection(added, {intersection: ids[0], at: {x: 1, y: -1}, tolerance: 0.001}), /교점/);
});
