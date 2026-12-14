import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {coordinates} from "../../src/math/coordinates.js";
import {inspectMath} from "../../src/math/inspect.js";
import {pointMotions} from "../../src/math/motion/inputs.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {setInputs} from "../../src/math/parameters.js";
import {mathPresets} from "../../src/math/presets.js";
import {renderMathSync} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";

function exam(name: string): string {
  return JSON.parse(readFileSync("examples/reference/" + name + "-F01.figure.json", "utf8")).marks[0].dsl;
}
function plate(dsl: string) {
  const m = {type: "mathDiagram" as const, x: 0, y: 0, width: 709, dsl};
  const result = renderMathSync(m, true),
    ins = inspectMath(m, result);
  const frame = ins.frame!,
    c = coordinates(frame, result.scene);
  const drag = (id: string, x: number, y = 0) =>
    solveMotion(m, {frame, ids: [id], delta: {x: x * c.scale, y: -y * c.scale}}).dsl;
  const world = (id: string) => c.world(ins.points[id] ?? ins.seeds![id]);
  return {m, ins, c, result, drag, world, frame};
}
const close = (a: number, b: number) => assert(Math.abs(a - b) < 0.00001, a + " ≠ " + b);

test("both one-sided limits share one domain boundary while retaining open and closed markers", () => {
  const dsl = mathPresets.mathLimits.dsl;
  const a = plate(dsl);
  for (const id of ["P", "Q"]) {
    const q = studyPoint(a.m, id, a.frame, {zoom: 1})!;
    assert(q.drives[0].locus?.arms.every((arm) => arm.points.length > 1));
    const dx = id === "P" ? 0.4 : -0.4;
    const next = a.drag(id, dx, id === "P" ? dx / 2 : dx);
    assert.equal(next, setInputs(dsl, {split: 1.5 + dx}));
    const b = plate(next);
    close(b.world("P").x, b.world("Q").x);
    close(b.world("P").y, 2 + b.world("P").x / 2);
    close(b.world("Q").y, b.world("Q").x - 3);
    assert.match(next, /endMark="open"/);
    assert.match(next, /startMark="closed"/);
  }
});

test("the signed difference stays 2/3 as the cubic boundary moves", () => {
  const dsl = exam("2025-JUN-math_common-Q13");
  const a = plate(dsl);
  for (const R of [1.6, 1.8, 2.15]) {
    const next = a.drag("A", R - 2);
    assert.equal(next, setInputs(dsl, {R}));
    const b = plate(next);
    close(b.world("B").x, R);
    close(b.world("left").x, 0.185 * R);
    close(b.world("right").x, 0.81 * R);
    assert.notDeepEqual(b.ins.labels.rightEdge, a.ins.labels.rightEdge);
    assert.notEqual(a.ins.paths.g, b.ins.paths.g);
    const m = R ** 2 / 8 + 0.5 - 4 / R - (2 * (2 / 3)) / R ** 2;
    close(R ** 4 / 16 + R ** 2 / 4 - (m * R ** 2) / 2 - 2 * R, 2 / 3);
  }
});

test("the parabolic vertex changes both graphs and leaves the vertical cut independent", () => {
  const dsl = exam("2026-CSAT-math_common-Q07");
  const a = plate(dsl);
  const next = a.drag("V", 1, -0.4);
  assert.equal(next, setInputs(dsl, {h: 2.6}));
  const b = plate(next);
  for (const k of ["f", "g"]) assert.notDeepEqual(b.ins.paths[k], a.ins.paths[k]);
  close(b.world("area").y, 3.6);
  close(b.world("A").x, 2);
  assert.equal(b.drag("B", -0.3, -1), setInputs(next, {R: 1.7}));
  for (const h of [2, 3.4])
    for (const R of [1.2, 2.5]) {
      const changed = plate(setInputs(dsl, {h, R})),
        p = changed.world("area");
      assert(p.x < R && p.x > 0 && p.y > h - p.x ** 2 / 5 && p.y < h + p.x ** 2);
    }
});

test("the handle on the tangent prefers moving the contact and keeps its own spacing option", () => {
  const dsl = exam("2027-SEP-math_calc-Q26");
  const a = plate(dsl);
  const q = studyPoint(a.m, "Q", a.frame, {zoom: 1})!;
  assert.equal(q.drives[0].name, "변수 a");
  assert(q.drives[0].support && q.drives[0].locus);
  assert(q.drives.some((g) => g.inputs.some((i) => i.owner === "Q" && i.field === "offset")));
  const b = plate(a.drag("Q", 0.08, -0.1));
  assert.notEqual(b.world("P").x, 1);
  assert.notEqual(a.ins.paths.tangent, b.ins.paths.tangent);
  const {x, y} = b.world("P"),
    provisional = b.world("Q");
  close(y, 2 / (x * x + x));
  close((provisional.y - y) / (provisional.x - x), (-2 * (2 * x + 1)) / (x * x + x) ** 2);
  const v = plate(a.drag("V", -0.16));
  close(v.world("U").x, 1.84);
  assert.notEqual(a.ins.labels.cut.x, v.ins.labels.cut.x);
  assert.equal(pointMotions(readSource(dsl)).get("V")?.drives[0].name, "변수 b");
  for (const a of [0.94, 1.35]) for (const b of [1.7, 2.1]) plate(setInputs(dsl, {a, b}));
});

test("dragging the horizontal semiaxis preserves the vertical one", () => {
  const dsl = exam("2024-JUN-math_geo-Q30");
  const a = plate(dsl),
    b = plate(a.drag("H", 0.12));
  assert.notDeepEqual(a.ins.points.H, b.ins.points.H);
  assert.deepEqual(a.ins.points.V, b.ins.points.V);
  assert.deepEqual(a.ins.points.R, b.ins.points.R);
});
