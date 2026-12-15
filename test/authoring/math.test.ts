import assert from "node:assert/strict";
import test from "node:test";
import {compose} from "../../src/authoring/compose.js";
import {catalog} from "../../src/authoring/catalog.js";
import {exampleCall} from "../../src/authoring/model.js";
import {inspectMath} from "../../src/math/inspect.js";
import {coordinates, length} from "../../src/math/coordinates.js";
import {setInputs} from "../../src/math/parameters.js";
import {normalSettings} from "../../src/probability/distribution.js";
import {renderMath} from "../../src/math/render.js";
import {sectionGeometry} from "../../src/math/sections/geometry.js";
import type {MathDiagramMark} from "../../src/math/types.js";

const build = (tool: string, args: unknown) => compose({panels: [{tool, args}]}).doc.marks![0];
const near = (x: number, t: number, epsilon = 0.0001) => assert(Math.abs(x - t) < epsilon, x + " differs from " + t);
async function measure(m: MathDiagramMark) {
  const r = await renderMath(m);
  const inspection = inspectMath(m, r, true);
  const {world} = coordinates(inspection.frame!, r.scene);
  return {result: r, points: Object.fromEntries(Object.entries(inspection.points).map(([k, p]) => [k, world(p)]))};
}
async function geometry(tool: string, args: unknown) {
  const m = build(tool, args);
  assert(m.type === "mathDiagram");
  return {...(await measure(m)), dsl: m.dsl};
}
test("default construction sheets pass print diagnostics with no implicit ticks, editable live relations or labels clipped", async () => {
  for (const tool of catalog.filter((t) => t.subject === "math")) {
    const m = build(tool.id, exampleCall(tool).args);
    if (m.type !== "mathDiagram") continue;
    const {scene, labels} = await renderMath(m);
    assert.equal(scene.widthMm, 60);
    assert.equal(scene.warnings.length, 0, tool.id + JSON.stringify(scene.warnings));
    assert.doesNotMatch(m.dsl, /tickStep|isGuide=true/);
    for (const b of labels)
      assert(
        b.x >= -0.2 && b.y >= -0.2 && b.x + b.width < scene.width + 0.2 && b.y + b.height < scene.height + 0.2,
        tool.id,
      );
  }
});
test("SSS intersections track given lengths and an exterior altitude lands on the extension", async () => {
  const {points: p, dsl} = await geometry("triangle", {ab: 5, bc: 8, ca: 11, line: "altitude"});
  near(length(p.A, p.B), 5);
  near(length(p.B, p.C), 8);
  near(length(p.C, p.A), 11);
  assert(p.H.x < p.B.x);
  near(p.H.x, p.A.x);
  near(p.H.y, 0);
  assert.match(dsl, /BH: Segment/);
  assert.match(dsl, /H: Projection/);
  const {points: q} = await geometry("triangle", {ab: 6, bc: 7, ca: 4, line: "bisector", area: "right"});
  near(length(q.B, q.H) / length(q.C, q.H), 6 / 4);
  assert.throws(() => build("triangle", {ab: 1, bc: 2, ca: 3}), /두 변/);
  assert.throws(() => build("triangle", {ab: 4, bc: 3, ca: 5, line: "altitude"}), /꼭짓점과 같/);
  assert.throws(() => build("triangle", {ab: 6, bc: 7, ca: 4, vertices: "A)B"}), /영문자/);
});
test("external tangents, chord and filled arc are not sampled polylines", async () => {
  const {points: p, dsl} = await geometry("tangents", {radius: 2, distance: 5, area: "cap"});
  for (const t of [p.A, p.B]) {
    near(length(t, p.O), 2);
    near((t.x - p.P.x) * t.x + (t.y - p.P.y) * t.y, 0);
  }
  assert(p.A.y > p.B.y);
  assert.match(dsl, /Tangent\(P,/);
  assert.match(dsl, /boundaries="AB c"/);
  assert.throws(() => build("tangents", {radius: 3, distance: 3}));
  const {points: q, result} = await geometry("commonChord", {
    left: 3,
    right: 3,
    distance: 2.5,
    radii: "both",
    area: "both",
  });
  near(q.A.x, q.B.x);
  near(length(q.A, q.O), 3);
  near(length(q.A, q.P), 3);
  assert.deepEqual(result.scene.warnings, []);
  assert.throws(() => build("commonChord", {left: 2, right: 5, distance: 3}));
});
test("graph crossings retain native intersections, distinct faces and exactly one origin", async () => {
  const {
    points: p,
    dsl,
    result,
  } = await geometry("functions", {f: "x^3-3*x", g: "x", minX: -2.25, maxX: 2.25, intersections: "AOB", area: "both"});
  near(p.cross0.x, -2);
  near(p.cross2.x, 2);
  assert.equal(dsl.match(/FillRegion\(/g)?.length, 2);
  assert.equal(dsl.match(/mathrm\{O\}/g)?.length, 1);
  assert.match(dsl, /originLabel=""/);
  assert.match(dsl, /pattern="hatch"/);
  assert.deepEqual(result.scene.warnings, []);
  const bad = (f: string) => build("functions", {f, minX: -2, maxX: 2});
  for (const value of ["sin(x)\\nQ: FreePoint(0,0)", 'x", xMin=-3)', "1/x", "sin(x)+k", "1e3*x", "ln(x)"])
    assert.throws(() => bad(value), value);
  assert.throws(() => build("functions", {f: "x^2", g: "-1", minX: -1, maxX: 1, area: "first"}));
});
test("piecewise equality never stacks hollow and filled endpoint marks", async () => {
  const p = {left: "x^2", right: "x", split: 1, minX: -1.5, maxX: 3};
  const defined = await geometry("piecewise", p);
  assert.match(defined.dsl, /endMark="closed"/);
  assert.doesNotMatch(defined.dsl, /Mark="open"|PQ: Segment/);
  const hole = await geometry("piecewise", {...p, closed: "hole"});
  assert.match(hole.dsl, /endMark="open"/);
  assert.doesNotMatch(hole.dsl, /Mark="closed"/);
  const jump = await geometry("piecewise", {...p, right: "x-1"});
  near(jump.points.P.x, jump.points.Q.x);
  near(jump.points.P.y, 1);
  near(jump.points.Q.y, 0);
});
test("all four section vertices divide corresponding edges in the same proportion", async () => {
  const {points: p} = await geometry("boxSection", {width: 7, depth: 4, height: 6, ratio: 0.38, plane: "level"});
  for (let i = 0; i < 4; i++) {
    const a = p["ABCD"[i]],
      b = p["EFGH"[i]],
      s = p["PQRS"[i]];
    near(length(a, s) / length(a, b), 0.38);
  }
  const m = build("crossSection", {expression: "sqrt(x+1)", start: 0, end: 3, slice: 0.5, section: "semicircle"});
  assert(m.type === "sectionSolid");
  const g = sectionGeometry(m);
  near(g.slice.x, 1.5);
  near(g.slice.height, Math.sqrt(2.5) / 2);
  assert.throws(() => build("crossSection", {expression: "x-1", start: 0, end: 4}));
});
test("moving an exterior point updates both tangencies and the bounded face", async () => {
  const m = build("parabolaTangent", {a: 0.5, px: 0, py: -2, area: true});
  assert(m.type === "mathDiagram");
  for (const py of [-2, -1.5]) {
    const {points: p} = await measure({...m, dsl: setInputs(m.dsl, {py})});
    near(p.P.y, py);
    near(p.A.x, -Math.sqrt(-2 * py));
    near(p.B.x, -p.A.x);
    for (const q of [p.A, p.B]) {
      near(q.y, 0.5 * q.x ** 2);
      near((q.y - py) / q.x, q.x);
    }
  }
  assert.throws(() => build("parabolaTangent", {a: 1, px: 0, py: 3}), /접선/);
});
test("coordinate labels follow the same graph parameter as the projected point", async () => {
  const m = build("functionPoint", {f: "x^2-2", x: -1, minX: -2.1, maxX: 2, labels: "number"});
  assert(m.type === "mathDiagram");
  assert.match(m.dsl, /inputY = inputX\^2-2/);
  const {points: q} = await measure({...m, dsl: setInputs(m.dsl, {inputX: -0.75})});
  near(q.P.x, -0.75);
  near(q.H.x, q.P.x);
  near(q.H.y, 0);
  near(q.K.x, 0);
  near(q.K.y, q.P.y);
  near(q.K.y, 0.75 ** 2 - 2);
});
test("a normal distribution has the requested table areas and exact shaded cutoffs", () => {
  const {doc} = compose({panels: [{tool: "normal", args: {show: "both", interval: [-0.83, 1.27], z: [0.6, 1, 1.96]}}]});
  const [m, t] = doc.marks!;
  assert(m.type === "signalPlot" && t.type === "table");
  const data = normalSettings(t);
  assert(data?.matches);
  assert.equal(data.body[2].cells[1], "0.4750");
  const curve = m.series[1];
  assert(curve.kind === "curve" && curve.fill);
  assert.equal(curve.knots[0].x, -0.83);
  assert.equal(curve.knots.at(-1)!.x, 1.27);
  for (const {x, y} of curve.knots) near(y, Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI), 1e-9);
  assert.throws(() => build("normal", {show: "curve", interval: [2, 1]}));
});
test("discrete distributions preserve unknowns and reject duplicate or impossible masses", () => {
  const make = (probabilities: string[], outcomes = ["0", "1", "2"]) => build("discrete", {probabilities, outcomes});
  const t = make(["1/4", "?", "a"]);
  assert(t.type === "table" && t.rows);
  assert.equal(t.rows[1].cells[2], "");
  assert.equal(t.rows[1].cells[3], "$a$");
  make(["1/6", "1/2", "1/3"]);
  assert.throws(() => make(["1/2", "1/2", "1/2"]));
  assert.throws(() => make(["1/6", "1/3", "1/2"], ["0", "1", "1"]));
  assert.throws(() => make(["-0.5", "1/2", "?"]));
  assert.throws(() => make(["1/0", "1/2", "a"]));
});
