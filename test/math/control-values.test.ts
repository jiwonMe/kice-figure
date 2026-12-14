import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {
  controlValues,
  displayedControl,
  offsetControl,
  writeControlValues,
} from "../../src/math/motion/control-values.js";
import {choice, pointMotions} from "../../src/math/motion/inputs.js";
import {effectiveDrives} from "../../src/math/motion/study.js";
import {readSource} from "../../src/math/source.js";
import {mathPresets} from "../../src/math/presets.js";
import {renderMathSync} from "../../src/math/render.js";

function controls(dsl: string, id: string, name?: string, filter = false) {
  const s = readSource(dsl);
  const m = pointMotions(s).get(id)!;
  const drive = choice(filter ? effectiveDrives(s, {type: "mathDiagram", x: 0, y: 0, width: 680, dsl}, m) : m, name)!;
  const fields = controlValues(s, id, drive);
  return {fields, edit: (...text: string[]) => writeControlValues(s, fields, text)!};
}
const sample = [
  '@version: "1.1.0"',
  "@printWidthMm: 62",
  "@frame: x=-4, y=-4, width=11, height=10",
  "A: FreePoint(0,0)",
  "B: FreePoint(2,0)",
  "P: Division(A, B, m=2, n=1, kind=external)",
  "D: Division(A, B, m=1, n=1, kind=internal)",
  "arc: ArcEnd(center=A,radiusPoint=B,angle=1.5707963267948966)",
  "E: Point3D(A,x=3,y=1,z=2)",
  "---annotations---",
].join("\n");
test("adjust ratio terms together and reject a division at infinity", () => {
  const p = controls(sample, "P");
  assert.deepEqual(
    p.fields.map((q) => q.value),
    [2, 1],
  );
  assert.throws(() => p.edit("3", "3"), /외분비/);
  assert.throws(() => p.edit("-1", "5"), /비율/);
  assert.match(p.edit("4", "3"), /m=4, n=3, kind=external/);
  assert.match(controls(sample, "D").edit("2", "3"), /m=2, n=3, kind=internal/);
  assert.equal(p.edit("", "1"), undefined);
});
test("degree and depth controls write the original units and keep untouched precision", () => {
  const a = controls(sample, "arc");
  assert.equal(a.fields[0].value, 90);
  assert.equal(a.edit("90"), undefined);
  assert.equal(+readSource(a.edit("90/2")).byId.get("arc")!.fields.angle, Math.PI / 4);
  const p = controls(sample, "E");
  assert.deepEqual(
    p.fields.map((q) => q.value),
    [3, 1, 2],
  );
  assert.match(p.edit("", "3/2", ""), /x=3, y=1.5, z=2/);
  assert.match(controls(mathPresets.mathSemicircle.dsl, "P").edit("120+5"), /angle=125/);
});
test("pick a support or variable without replacing a solved intersection", () => {
  const a = controls(mathPresets.mathArea.dsl, "Q", "변수 slope");
  assert.equal(a.fields[0].name, "직선의 기울기");
  const next = a.edit("2/5");
  assert.match(next, /@let: slope = 0.4/);
  assert.equal(next.replace("@let: slope = 0.4", "@let: slope = 0.5"), mathPresets.mathArea.dsl);
  renderMathSync({type: "mathDiagram", x: 0, y: 0, width: 710, dsl: next}, true);
  assert.throws(() => a.edit("1/0"), /숫자/);
  assert.throws(() => controls(mathPresets.mathFunction.dsl, "P").edit("1.2"), /이하/);
});
test("a projected point moves both support endpoints by a signed delta, ignoring inactive axes", () => {
  const dsl = readFileSync("test/math/fixtures/projected-slider.kicedraw", "utf8");
  const a = controls(dsl, "T", "A · B", true);
  assert.deepEqual(
    a.fields.map((q) => [q.name, q.value]),
    [["이동량 ΔY", 0]],
  );
  const s = readSource(a.edit("-1/2"));
  assert.deepEqual(s.byId.get("A")!.positional, ["1", "1.5"]);
  assert.deepEqual(s.byId.get("B")!.positional, ["5", "1.5"]);
  assert.equal(s.byId.get("P")!.fields.t, "0.25");
  assert.equal(displayedControl(s, a.fields[0]), -0.5);
});

test("point grip edits use displayed units, clamp segments and wrap circles", () => {
  const angle = controls(sample, "arc");
  const field = angle.fields[0];
  assert.equal(offsetControl(field, 90, -2, {shiftKey: true}), 70);
  assert.equal(offsetControl(field, 90, 1, {altKey: true}), 90.1);
  assert.equal(displayedControl(readSource(angle.edit("45")), field), 45);
  const t = controls(mathPresets.mathFunction.dsl, "P").fields[0];
  assert.equal(offsetControl(t, 0.99, 6), 1);
  assert.equal(offsetControl({...t, input: {...t.input, lo: undefined, hi: undefined, circular: true}}, 0.99, 6), 0.02);
  const q = controls(mathPresets.mathArea.dsl, "Q", "변수 slope");
  const v = q.fields[0];
  const slider = {...v, input: {...v.input, lo: 0, hi: 1, step: 0.25}, step: 0.25};
  assert.equal(offsetControl(slider, 0.51, 1, {altKey: true}), 0.51);
  assert.equal(offsetControl(slider, 0.51, 1), 0.75);
  assert.equal(displayedControl(readSource(q.edit("0.623")), v), 0.623);
});
