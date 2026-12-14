import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {removeRows} from "../../src/math/edit.js";
import {inspectMath} from "../../src/math/inspect.js";
import {mathEntry} from "../../src/math/library.js";
import {dragInputs, dragKey, hasDragSetting, setDragSetting} from "../../src/math/motion/drag-settings.js";
import {pointMotions} from "../../src/math/motion/inputs.js";
import {pointIntent} from "../../src/math/motion/intent.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {mathPresets} from "../../src/math/presets.js";
import {renderMathSync} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";
import type {MathDiagramMark} from "../../src/math/types.js";

const view = (dsl: string) => {
  const mark: MathDiagramMark = {type: "mathDiagram", x: 0, y: 0, width: 710, dsl};
  const s = readSource(dsl),
    motions = pointMotions(s);
  const print = renderMathSync(mark, true),
    inspection = inspectMath(mark, print);
  const frame = inspection.frame!,
    points = inspection.points;
  const study = (id: string) => studyPoint(mark, id, frame)!;
  const apply = (id: string, keys?: string[]) => setDragSetting(s, motions.get(id)!, keys);
  return {mark, s, motions, print, inspection, frame, points, study, apply};
};
const projected = readFileSync("test/math/fixtures/projected-slider.kicedraw", "utf8");
const delta = {x: 14, y: 16};
function near(a: number, b: number) {
  assert(Math.abs(a - b) < 0.012, `${a} differs from ${b}`);
}

test("a saved subset of supports constrains a centroid, leaves its parents free and never changes print", () => {
  const a = view(mathPresets.mathCentroid.dsl),
    b = view(a.apply("G", ["B.x", "C.x"]));
  assert.equal(a.print.svg, b.print.svg);
  assert.deepEqual(b.study("G").drives[0].inputs.map(dragKey), ["B.x", "C.x"]);
  assert.deepEqual(b.motions.get("B"), a.motions.get("B"));
  assert.deepEqual(b.motions.get("M"), a.motions.get("M"));
  assert.equal(b.apply("G"), a.mark.dsl);
  const end = view(solveMotion(b.mark, {ids: ["G"], frame: b.frame, delta}).dsl);
  for (const [id, dx] of Object.entries({A: 0, B: 21, C: 21, G: 14})) {
    near(end.points[id].x, b.points[id].x + dx);
    near(end.points[id].y, b.points[id].y);
  }
  const old = b.apply("G", ["A.y"]);
  assert.equal(old.match(/# drag G/g)?.length, 1);
  assert.equal(view(old).apply("G"), a.mark.dsl);
  const both = view(b.apply("M", ["C.x"]));
  const deleted = removeRows(both.mark.dsl, ["A"]).dsl;
  assert.doesNotMatch(deleted, /# drag G/);
  assert.match(deleted, /# drag M/);
  assert.doesNotMatch(removeRows(deleted, ["B"]).dsl, /# drag M/);
});

test("single axis settings on free points also apply when moving a mixed selection by the other point", () => {
  const a = view(mathPresets.mathTriangle.dsl),
    b = view(a.apply("A", ["A.y"]));
  assert.equal(a.print.svg, b.print.svg);
  const {points, mark, motions, s, inspection, print} = b;
  for (const [id, ids] of [
    ["A", ["A"]],
    ["B", ["B", "A"]],
  ] as const) {
    const from = points[id],
      to = {x: from.x + delta.x, y: from.y + delta.y};
    const req = pointIntent(
      s,
      motions,
      {...print, dsl: mark.dsl, inspection},
      {id, part: "point"},
      [...ids],
      undefined,
      from,
      to,
      false,
      0,
      1,
    );
    assert(typeof req !== "string");
    const next = view(solveMotion(mark, req).dsl);
    near(next.points.A.x, points.A.x);
    near(next.points.A.y, points.A.y + 16);
    near(next.points.B.x, points.B.x + (id === "B" ? 14 : 0));
    near(next.points.B.y, points.B.y + (id === "B" ? 16 : 0));
  }
});

test("replace and reset a named input without changing the author hint or touching other parameters", () => {
  for (const [dsl, id, param] of [
    [mathPresets.mathArea.dsl, "Q", "slope"],
    [mathEntry("CAL-07")!.dsl, "A", "cx"],
  ]) {
    const a = view(dsl),
      b = view(a.apply(id, ["@" + param]));
    assert.equal(a.print.svg, b.print.svg);
    assert(hasDragSetting(b.s, id));
    assert.equal(b.apply(id), dsl);
    assert.deepEqual(b.study(id).drives[0].inputs.map(dragKey), ["@" + param]);
    const result = solveMotion(b.mark, {ids: [id], delta, frame: b.frame});
    assert(result.distance > 1);
    assert.equal(result.dsl.split("\n").filter((line, i) => line !== b.s.lines[i]).length, 1);
    if (param === "cx") assert.match(result.dsl, /# drag A B: gap, height/);
  }
});

test("overlapping endpoint controls, duplicates and stale groups are never applied partially", () => {
  const a = view(projected);
  const keys = [...dragInputs(a.motions.get("T")!).keys()];
  assert(keys.includes("A+B.y") && keys.includes("A.y"));
  for (const fields of [[], ["A.y", "A+B.y"], ["A.y", "A.y"], ["A.y", "bad.y"], ["B.x", "A+B.x"]]) {
    assert.throws(() => a.apply("T", fields), /입력값/);
    assert.deepEqual(
      pointMotions(readSource(projected + "\n# drag T: [" + fields.join(", ") + "]")).get("T"),
      a.motions.get("T"),
    );
  }
});
test("a stored but temporarily inactive path input never moves the supporting line instead", () => {
  const a = view(projected.replace("B: FreePoint(5,2)", "B: FreePoint(5,3)"));
  const active = view(a.apply("T", ["P.t"]));
  assert(!active.study("T").drives[0].inactive);
  const b = view(active.mark.dsl.replace("B: FreePoint(5,3)", "B: FreePoint(5,2)"));
  const drive = b.study("T").drives[0];
  assert(drive.saved && drive.inactive);
  assert.equal(solveMotion(b.mark, {ids: ["T"], frame: b.frame, delta}).dsl, b.mark.dsl);
  assert(solveMotion(b.mark, {ids: ["T"], frame: b.frame, delta, drive: "A · B"}).distance > 1);
});
