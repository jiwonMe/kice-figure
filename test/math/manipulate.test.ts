import assert from "node:assert/strict";
import test from "node:test";
import {renderMathSync} from "../../src/math/render.js";
import {inspectMath} from "../../src/math/inspect.js";
import {readSource} from "../../src/math/source.js";
import {mathPresets} from "../../src/math/presets.js";
import {pointT, moveHandle, liveIds, constrained, toggleIds} from "../../src/math/manipulate.js";
import {coordinates} from "../../src/math/coordinates.js";
function output(dsl: string) {
  const m = {type: "mathDiagram" as const, x: 0, y: 0, width: 750, dsl};
  const r = renderMathSync(m);
  return {dsl, ...r, inspection: inspectMath(m, r)};
}
test("dragging a side moves each root once, then ClassGeo solves the rest", () => {
  const a = output(mathPresets.mathTriangle.dsl);
  const s = readSource(a.dsl);
  assert.deepEqual(liveIds(s, ["A", "AB", "BC", "H"]), ["A", "B", "C"]);
  const b = output(moveHandle(a, {id: "AB", part: "body"}, ["AB", "BC"], {x: 10, y: 10}, {x: 30, y: 8}, false, 0));
  for (const id of ["A", "B", "C", "H"]) {
    const p = a.inspection.points[id],
      q = b.inspection.points[id];
    assert(Math.abs(q.x - p.x - 20) < 0.02 && Math.abs(q.y - p.y + 2) < 0.02);
  }
  assert.equal(readSource(b.dsl).byId.get("H")?.kind, "Projection");
  assert.deepEqual(toggleIds(["A", "B"], "A", true), ["B"]);
  assert.deepEqual(constrained({x: 0.91, y: -0.04}, {x: 0, y: 0}, true, 0.5), {x: 1, y: 0});
});
test("a point follows ClassGeo path parameters including a ray and a nonuniform parametric curve", () => {
  const dsl =
    mathPresets.mathBlank.dsl +
    '\nA: FreePoint(0, 0)\nB: FreePoint(2, 0)\nr: Ray(A -> B)\ns: Segment(A -> B)\nc: Circle(center=A, through=B)\nf: Function("x", xMin=-2, xMax=2)\nv: ParametricCurve("t^2", "t", tMin=0, tMax=2)\nP: PointOnPath(v, t=0.25)\n';
  const a = output(dsl),
    ins = a.inspection,
    c = coordinates(ins.frame!, a.scene),
    s = readSource(dsl);
  assert(ins.parameters?.v.filter(Boolean).length === 49);
  for (const [id, x, y, t] of [
    ["s", 0.5, 0, 0.25],
    ["r", 1.75, 0, 1.75],
    ["c", 0, 2, 0.25],
    ["f", 1, 1, 0.75],
    ["v", 2.25, 1.5, 0.75],
  ] as const) {
    assert(
      Math.abs(
        t - pointT(s.byId.get(id)!, ins.points, c.canvas({x, y}), {x, y}, ins.parameters?.[id] ?? [], 0.5, c.scale),
      ) < 1e-4,
      id,
    );
  }
  const d = moveHandle(
    a,
    {id: "P", part: "point"},
    ["P"],
    ins.points.P,
    c.canvas({x: 2.25, y: 1.5}),
    false,
    0,
    ins.parameters!.v,
  );
  assert(d.includes("P: PointOnPath(v, t=0.75)"));
  assert.equal(a.scene.count, s.rows.length);
  assert.deepEqual(Object.keys(ins.points).sort(), ["A", "B", "P"]);
});
test("rotate, label, axis-domain and spatial grips edit one quantity at a time", () => {
  const a = output(mathPresets.mathSemicircle.dsl);
  const from = a.inspection.points.P;
  const o = a.inspection.points.O;
  const d = moveHandle(a, {id: "P", part: "point"}, ["P"], from, {x: o.x, y: o.y - 80}, true, 0);
  assert.match(d, /P: RotatePoint\(A about O, angle=90\)/);
  const b = output(mathPresets.mathSpace.dsl);
  const h = moveHandle(b, {id: "plane", part: "height"}, ["plane"], {x: 0, y: 0}, {x: 0, y: -36}, false, 0);
  assert(!h.includes("at=[0,0,-1.5]"));
  assert(h.includes("normal=[0,0,1]"));
  const x = output(mathPresets.mathArea.dsl);
  assert(moveHandle(x, {id: "f", part: "xMax"}, ["f"], {x: 3, y: 2}, {x: 490, y: 0}, false, 0) !== x.dsl);
  const label = moveHandle(a, {id: "P", part: "label"}, ["P"], from, {x: from.x - 140, y: from.y}, false, 0);
  assert(label.includes('labelPosition="left"'));
});
