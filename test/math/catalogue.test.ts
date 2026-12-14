import assert from "node:assert/strict";
import test from "node:test";
import {coordinates} from "../../src/math/coordinates.js";
import {inspectMath} from "../../src/math/inspect.js";
import {mathEntry, mathLibrary} from "../../src/math/library.js";
import {pointMotions} from "../../src/math/motion/inputs.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {inputsOf, setInputs} from "../../src/math/parameters.js";
import {renderMathSync} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";
import type {MathDiagramMark} from "../../src/math/types.js";

function sheet(dsl: string) {
  const mark: MathDiagramMark = {type: "mathDiagram", x: 0, y: 0, width: 709, dsl};
  const out = renderMathSync(mark, true);
  const {points, frame} = inspectMath(mark, out);
  const view = coordinates(frame!, out.scene);
  const world = (id: string) => view.world(points[id]);
  const drag = (id: string, x: number, y: number) =>
    sheet(solveMotion(mark, {ids: [id], delta: {x, y}, frame: frame!}).dsl);
  const study = (id: string) => studyPoint(mark, id, frame!)!;
  const params = Object.fromEntries([...inputsOf(readSource(dsl))].map(([k, item]) => [k, item.value]));
  return {mark, points, world, view, drag, study, params, out};
}
function near(a: number, b: number, tol = 0.0001) {
  assert(Math.abs(a - b) < tol, a + " ≠ " + b);
}
const example = (code: string) => mathEntry(code)!.dsl;

test("library drag hints name real, bounded inputs and each interactive sheet has live handles", () => {
  const cases = mathLibrary.filter((q) => q.interactive);
  assert(cases.length >= 16);
  for (const q of cases) {
    const s = readSource(q.dsl),
      m = pointMotions(s),
      params = inputsOf(s);
    for (const [name, p] of params) assert(p.slider, q.code + " " + name);
    assert(
      [...m.values()].some((p) => p.primary),
      q.code,
    );
    for (const row of s.lines.filter((r) => r.startsWith("# drag "))) {
      const [ids, names] = row.slice(7).split(": ");
      for (const id of ids.split(" ")) {
        const d = m.get(id)!.drives[0];
        assert.deepEqual(d.inputs.map((v) => v.field).sort(), names.split(", ").sort(), q.code + " " + id);
      }
    }
  }
});

test("a cubic's extrema change width and height, its inflection translates the curve", () => {
  const start = sheet(example("CAL-07"));
  assert.equal(start.study("A").drives[0].axis, null);
  assert.equal(start.study("I").drives[0].name, "cx · cy");
  const edit = start.drag("A", 17, 14);
  assert(edit.params.gap < 1 && edit.params.height < 2);
  near(edit.world("I").x, 0);
  near(edit.world("I").y, 0);
  near(edit.world("A").x, -edit.world("B").x);
  near(edit.world("A").y, -edit.world("B").y);
  const next = edit.drag("I", -20, -14);
  assert(next.params.cx < 0 && next.params.cy > 0);
  near(next.params.height, edit.params.height);
  near(next.params.gap, edit.params.gap);
  for (const id of ["I", "A", "B"]) {
    near(next.world(id).x, edit.world(id).x + next.params.cx);
    near(next.world(id).y, edit.world(id).y + next.params.cy);
  }
  const invalid = pointMotions(readSource(start.mark.dsl.replace("gap, height", "gap, unknown")));
  assert(!invalid.get("B")?.primary);
  assert(invalid.get("I")?.primary);
});

test("moving one root fixes the other, while the ordinate and the vertex stay linked", () => {
  const m = sheet(example("CAL-03")).drag("A", -14, 2);
  assert(m.params.leftRoot < -1);
  near(m.world("B").x, 2);
  near(m.world("C").x, 0);
  near(m.world("C").y, m.params.leftRoot * m.params.rightRoot);
  const n = sheet(example("CAL-06")).drag("B", -12, 5);
  near(n.world("B").x, n.params.level);
  near(n.world("A").x, -n.params.level);
});

test("a solid cap on the shifted exponential pair always encloses the intended integral", () => {
  for (const stop of [0.75, 1.48, 1.73, 2.16]) {
    const {out, view} = sheet(setInputs(example("EXP-05"), {stop}));
    const ink = out.scene.items.find((s) => s.kind === "path" && s.fill && s.fill !== "#000000");
    assert(ink?.kind === "path");
    const p = Array.from(ink.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g), (m) => [Number(m[1]), Number(m[2])]);
    const area =
      Math.abs(
        p.reduce((sum, [x, y], i) => {
          const [u, v] = p[(i + 1) % p.length];
          return sum + x * v - y * u;
        }, 0),
      ) /
      (2 * view.scale ** 2);
    near(area, (2 ** stop - 1) / (2 * Math.LN2), 0.0001);
  }
});

test("an upper cylinder corner changes two dimensions, leaving the origin and tilt alone", () => {
  const start = sheet(example("SPC-04")),
    next = start.drag("D", 19, -10);
  assert(next.params.radius > 3 && next.params.height > 4);
  near(next.params.depth, 0.8);
  near(next.world("A").x, -next.world("C").x);
  near(next.world("D").x, next.world("A").x);
  near(next.world("D").y, next.world("F").y);
  near(next.world("E").y, next.params.depth + next.params.height);
  assert.deepEqual(next.world("O"), start.world("O"));
});
