import assert from "node:assert/strict";
import test from "node:test";
import {buildWithPoints, hitsFromSelection, pointTools, rolesOf} from "../../src/math/selection.js";
import {inspectMath} from "../../src/math/inspect.js";
import {renderMathSync} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";
import {coordinates} from "../../src/math/coordinates.js";
import {mathPresets} from "../../src/math/presets.js";
import type {Tool} from "../../src/math/construction.js";

const base = [
  '@version: "1.1.0"',
  "@printWidthMm: 61",
  "@frame: x=-6,y=-4,width=12,height=9",
  "A: FreePoint(-1,0)",
  "B: FreePoint(1,0)",
  "C: FreePoint(1,2)",
  "D: FreePoint(-1,2)",
  "BA: Segment(B -> A)",
  "---annotations---",
  "ann_A: Annotation(A,visible=true,pointSize=2)",
  "ann_B: Annotation(B,visible=true,pointSize=2)",
].join("\n");
function inspect(dsl: string) {
  const mark = {type: "mathDiagram" as const, x: 32, y: 55, width: 610, dsl};
  const out = renderMathSync(mark, true);
  const inspection = inspectMath(mark, out);
  const source = readSource(dsl),
    view = {scene: out.scene, inspection};
  const c = coordinates(inspection.frame!, out.scene);
  const at = (id: string) => c.world(inspection.points[id]);
  const build = (ids: string[], t: Tool, options?: Parameters<typeof buildWithPoints>[5]) =>
    buildWithPoints(dsl, source, view, ids, t, options);
  return {source, build, at, view};
}
test("ordered hits retain references and reject incomplete tools, duplicate IDs or missing slots", () => {
  const {source, view, build} = inspect(base);
  assert.deepEqual(hitsFromSelection(source, view, ["B", "A"], "circle"), [
    {x: 1, y: 0, id: "B"},
    {x: -1, y: 0, id: "A"},
  ]);
  assert.equal(hitsFromSelection(source, view, ["A", "BA"], "foot").length, 2);
  assert.deepEqual(hitsFromSelection(source, view, ["A", "BA"], "midpoint"), []);
  assert.throws(() => build(["A", "B"], "angle"));
  assert.throws(() => build(["A", "A"], "segment"));
  assert.match(rolesOf("angle", ["N", "M", "P"]), /꼭짓점 M/);
  const reversed = build(["B", "A"], "circle");
  assert.deepEqual({...inspect(reversed.dsl).source.byId.get(reversed.ids[0])?.fields}, {center: "B", through: "A"});
});
test("exact internal and external ratios use named inputs, orientation, and existing results", () => {
  const {build} = inspect(base);
  const ratio = {m: "1+1", n: "1"};
  for (const [ids, x] of [
    [["A", "B"], 3],
    [["B", "A"], -3],
  ] as const) {
    const next = build([...ids], "externalDivision", ratio);
    const q = inspect(next.dsl);
    assert.deepEqual(q.at(next.ids[0]), {x, y: 0});
    assert.equal(q.build([...ids], "externalDivision", {m: "4", n: "2"}).dsl, next.dsl);
  }
  assert.throws(() => build(["A", "B"], "externalDivision", {m: "3", n: "3"}), /외분비/);
  assert.throws(() => build(["A", "B"], "division", {m: "0"}), /양수/);
  const m = build(["A", "B"], "midpoint");
  assert.equal(inspect(m.dsl).source.notes.get(m.ids[0])?.fields.pointSize, "2");
  const plain = build(["A", "B"], "midpoint", {marker: false});
  assert.equal(inspect(plain.dsl).source.notes.get(plain.ids[0])?.fields.pointSize, "0");
  assert.deepEqual(inspect(m.dsl).build(["B", "A"], "midpoint"), m);
  assert.match(build(["A", "B"], "division", {m: "3/2", n: "1"}).dsl, /m=1\.5, n=1/);
});
test("reuse visible undirected edges but keep dashed edges, rays and hidden guides distinct", () => {
  const {build} = inspect(base);
  assert.deepEqual(build(["A", "B"], "segment"), {dsl: base, ids: ["BA"]});
  const tri = build(["A", "B", "C"], "triangle");
  assert.deepEqual(tri.ids, ["BA", "BC", "CA"]);
  assert.equal(inspect(tri.dsl).build(["C", "B", "A"], "triangle").dsl, tri.dsl);
  assert.equal(
    inspect(build(["A", "B", "C", "D"], "polygon").dsl).source.rows.filter((q) => q.kind === "Segment").length,
    4,
  );
  assert.match(build(["A", "B"], "dashed").dsl, /lineDash/);
  const hidden = base + "\nann_BA: Annotation(BA, visible=false)";
  assert.notEqual(inspect(hidden).build(["A", "B"], "segment").dsl, hidden);
  const ray = build(["A", "B"], "ray");
  assert.notEqual(inspect(ray.dsl).build(["B", "A"], "ray").dsl, ray.dsl);
  const same = inspect(mathPresets.mathCentroid.dsl).build(["C", "B"], "midpoint");
  assert.deepEqual(same.ids, ["M"]);
  assert.equal(same.dsl, mathPresets.mathCentroid.dsl);
});
test("quick construction options produce printable geometry with intact point identities", () => {
  const {build} = inspect(base);
  for (const ids of [
    ["A", "B"],
    ["A", "B", "C"],
  ]) {
    for (const tool of pointTools(ids.length)) {
      const sequence = tool === "foot" || tool === "reflect" || tool === "orthocenter" ? ["A", "C", "D"] : ids;
      const q = inspect(build(sequence, tool).dsl);
      assert.equal(q.source.rows.filter((r) => r.kind === "FreePoint").length, 4, tool);
    }
  }
});
