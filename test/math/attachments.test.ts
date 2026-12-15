import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {readSource, setFields} from "../../src/math/source.js";
import {renderMathSync} from "../../src/math/render.js";
import {inspectMath} from "../../src/math/inspect.js";
import {coordinates} from "../../src/math/coordinates.js";
import {mathPresets} from "../../src/math/presets.js";
import {mathBoundaries} from "../../src/math/snapping/boundaries.js";
import {attachPoint, canConnect, linkQuery} from "../../src/math/snapping/link.js";
import {newLabelCollision} from "../../src/math/snapping/labels.js";
import {arrangeLabels} from "../../src/math/arrange.js";
import {verifiedLinks} from "../../src/math/snapping/verify-links.js";
const dsl = readFileSync("test/math/fixtures/snap-sheet.kicedraw", "utf8");
const at = (x: number, y: number) => setFields(dsl, "P", {}, [String(x), String(y)]);
function sheet(dsl: string, id = "P") {
  const mark = {type: "mathDiagram" as const, x: 0, y: 0, dsl, width: 710};
  const output = renderMathSync(mark, true),
    inspection = inspectMath(mark, output),
    v = {inspection, scene: output.scene};
  const source = readSource(dsl);
  const query = linkQuery(source, v, id, 1.2, () => mathBoundaries(source, v, 1.2));
  const options = query ? verifiedLinks(dsl, query) : [];
  const world = coordinates(inspection.frame!, output.scene).world;
  return {
    options,
    query,
    point: world(inspection.points[id]),
    apply: (k: number) => attachPoint(source, id, options[k]),
  };
}
test("the snapped point can follow both lines or just one; detaching at the new site keeps its label and coordinates", () => {
  const original = at(0, 0.5).replace("P: FreePoint(0, 0.5)", "P: FreePoint(0, 0.5) # movable");
  const s = sheet(original);
  assert.deepEqual(
    s.options.map((q) => q.paths),
    [["AB", "CD"], ["AB"], ["CD"]],
  );
  const linked = s.apply(0);
  assert.equal(linked, original.replace("FreePoint(0, 0.5)", "Intersect(AB, CD, index=0)"));
  const moveA = (d: string) => setFields(d, "A", {}, ["-3", "-2"]);
  const next = sheet(moveA(linked));
  assert.deepEqual(next.point, {x: 0.428571, y: 0.285714});
  assert.deepEqual(sheet(moveA(s.apply(1))).point, {x: 0, y: 0});
  assert.deepEqual(sheet(moveA(s.apply(2))).point, {x: 0, y: 0.5});
  assert.equal(next.options.at(-1)?.kind, "FreePoint");
  const released = next.apply(next.options.length - 1);
  assert.deepEqual(sheet(released).point, next.point);
  assert.deepEqual(sheet(setFields(released, "B", {}, ["3", "1"])).point, next.point);
  assert.match(released, /P: FreePoint\(0.428571, 0.285714\) # movable/);
});
test("circle-circle links locate the correct root in either half of the board", () => {
  const base = mathPresets.mathCrossing.dsl;
  for (const y of [2, -2]) {
    const s = sheet(setFields(base, "P", {}, ["0", String(y)]));
    assert.deepEqual(s.options[0], {kind: "Intersect", paths: ["a", "b"], index: y > 0 ? 1 : 0});
    const next = sheet(s.apply(0));
    assert.deepEqual(next.point, s.point);
    assert.deepEqual(
      next.options.map((q) => q.paths),
      [["a"], ["b"], []],
    );
  }
  const q = sheet(setFields(base, "Q", {t: 0.852416}), "Q");
  assert.deepEqual(q.options[0], {kind: "Intersect", paths: ["a", "b"], index: 0});
  assert(q.options.every((link) => link.kind === "FreePoint" || link.paths[0] === "a"));
});
test("a moving support, a hidden path, a linked input and a missing or unrelated crossing cannot become a parent", () => {
  const p = at(0, 0.5);
  const withOwn = p.replace("---annotations---", "AP: Segment(A -> P)\n---annotations---");
  assert.deepEqual(
    sheet(withOwn).options.map((l) => l.paths),
    [["AB", "CD"], ["AB"], ["CD"]],
  );
  assert.throws(() => attachPoint(readSource(withOwn), "P", {kind: "PointOnPath", paths: ["AP"], t: 1}), /기준/);
  assert.deepEqual(
    sheet(p + "\nann_CD: Annotation(CD, visible=false)").options.map((l) => l.paths),
    [["AB"]],
  );
  assert.equal(canConnect(readSource(p + "\n# drag P: P.x"), "P"), false);
  assert.equal(canConnect(readSource(p + "\n# hold P: B"), "P"), false);
  assert.equal(canConnect(readSource(p.replace("P: FreePoint(0,", "P: FreePoint(" + "$" + "{u},")), "P"), false);
  const other = sheet(p).query!;
  assert.deepEqual(verifiedLinks(at(0, 0.5), {...other, at: {x: 2, y: 2}}), []);
  assert.deepEqual(sheet(dsl).options, []);
});
test("the solver checks a forward-referenced point and rejects a circular attachment through an intermediate construction", () => {
  const early = at(0, 0.5)
    .replace("P: FreePoint(0, 0.5)", "")
    .replace("A: FreePoint", "P: FreePoint(0, 0.5)\nA: FreePoint");
  const s = sheet(early);
  assert.equal(s.options[0].kind, "Intersect");
  assert.deepEqual(sheet(s.apply(0)).point, s.point);
  const intermediate = early.replace("---annotations---", "M: MidPoint(P, O)\nMO: Line(M -> O)\n---annotations---");
  assert.throws(
    () => attachPoint(readSource(intermediate), "P", {kind: "Intersect", paths: ["MO", "AB"], index: 0}),
    /기준/,
  );
});
test("only the moved label changes when snapping creates a new overlap with an existing vertex", () => {
  const m = {type: "mathDiagram" as const, x: 0, y: 0, width: 815, dsl: mathPresets.mathCrossing.dsl};
  const a = inspectMath(m, renderMathSync(m, true));
  const n = {...m, dsl: setFields(m.dsl, "P", {}, ["0", "2"])};
  const draft = renderMathSync(n, true);
  const b = inspectMath(n, draft);
  assert(newLabelCollision(a.labels, b.labels, "P"));
  assert(!newLabelCollision(b.labels, b.labels, "P"));
  const fit = arrangeLabels(n, draft, ["P"]);
  const c = inspectMath({...n, dsl: fit.dsl}, fit.result);
  assert(!newLabelCollision(a.labels, c.labels, "P"));
  assert.deepEqual(c.points, b.points);
  assert.deepEqual(c.labels.A, a.labels.A);
  assert.equal(fit.dsl.split("\n").filter((line) => !n.dsl.includes(line)).length, 1);
});

test("linking a free point to the right x intercept preserves the branch, caption and the graph relationship", () => {
  const source = `@version: "1.1.0"
@printWidthMm: 64
@axes: xMin=-4, xMax=4, yMin=-4, yMax=4, xLabel="t"
f: Function("x^2-2*x", xMin=-2, xMax=3)
P: FreePoint(2, 0)
---annotations---
ann_P: Annotation(P, visible=true, label="P", labelPosition="bottom-right")`;
  const s = sheet(source);
  const k = s.options.findIndex((q) => q.kind === "Intersect");
  assert.deepEqual(s.options[k], {kind: "Intersect", paths: ["f", "@axis:x"], index: 1});
  assert(!s.options.some((q) => q.kind === "PointOnPath" && q.paths[0].startsWith("@axis:")));
  const dsl = s.apply(k);
  assert.match(dsl, /P: Intersect\(f, Axis\(x\), index=1\)/);
  assert(!dsl.includes("@axis:"));
  const moved = sheet(dsl.replace("x^2-2*x", "x^2-3*x"));
  assert.deepEqual(moved.point, {x: 3, y: 0});
  assert.equal(moved.options.at(-1)?.kind, "FreePoint");
  assert.deepEqual(sheet(moved.apply(moved.options.length - 1)).point, moved.point);
  const off = readSource(source.replace('xLabel="t"', "visible=false"));
  assert.throws(() => attachPoint(off, "P", s.options[k]), /기준/);
  assert.throws(() => attachPoint(readSource(source), "P", {kind: "PointOnPath", paths: ["@axis:x"], t: 1}), /기준/);
});
test("a point already on a circle can keep it and gain the y-axis, including the lower root", () => {
  const source = `@version: "1.1.0"
@printWidthMm: 64
@axes: xMin=-4, xMax=4, yMin=-4, yMax=4
O: FreePoint(0, 0)
c: Circle(center=O, radius=2)
P: PointOnPath(c, t=0.75)
---annotations---
ann_P: Annotation(P, visible=true)`;
  const s = sheet(source);
  assert.deepEqual(s.options[0], {kind: "Intersect", paths: ["c", "@axis:y"], index: 0});
  const linked = s.apply(0);
  assert.deepEqual(sheet(linked.replace("radius=2", "radius=3")).point, {x: 0, y: -3});
});
