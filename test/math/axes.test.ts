import assert from "node:assert/strict";
import test from "node:test";
import {axesInfo, axisNames, editAxisLabel, setAxisName, stretchAxis} from "../../src/math/axes.js";
import {setAxes} from "../../src/math/edit.js";
import {inspectMath} from "../../src/math/inspect.js";
import {clearOrigin} from "../../src/math/origin.js";
import {mathPresets} from "../../src/math/presets.js";
import {renderMathSync} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";

function output(dsl: string) {
  const m = {type: "mathDiagram" as const, x: 0, y: 0, width: 750, dsl};
  const r = renderMathSync(m);
  return {dsl, ...r, inspection: inspectMath(m, r), axes: axesInfo(readSource(dsl), r.labels)};
}
const blank = mathPresets.mathAxes.dsl;
test("axis grips snap the selected endpoint only and preserve increasing bounds", () => {
  const a = output(stretchAxis(blank, "xMax", 3.67, 0.25));
  assert.deepEqual(a.axes?.bounds, {xMin: -4.5, xMax: 3.75, yMin: -3, yMax: 2.8});
  assert.equal(axesInfo(readSource(stretchAxis(a.dsl, "xMin", 4, 0.25)), [])?.bounds.xMin, 3.5);
  assert.equal(stretchAxis(a.dsl, "xMin", Number.NaN, 0.25), a.dsl);
  assert.equal(stretchAxis(mathPresets.mathBlank.dsl, "xMax", 1, 0.25), mathPresets.mathBlank.dsl);
});
test("native captions stay bound, free or typeset captions hide and return with the axes", () => {
  const a = output(blank);
  const rename = editAxisLabel(blank, a.axes!.labels[0], a.inspection.frame!, a.scene, "t");
  const b = output(rename.dsl);
  assert.deepEqual(
    b.axes?.labels.map((q) => q.value),
    ["t", "y", "O"],
  );
  assert.deepEqual(rename.ids, []);
  const move = editAxisLabel(b.dsl, b.axes!.labels[0], b.inspection.frame!, b.scene, "$t_1$", {x: -15, y: 0});
  assert.deepEqual(move.ids, ["axis_xLabel"]);
  const c = output(move.dsl);
  assert.deepEqual(
    c.axes?.labels.map((q) => q.value),
    ["y", "O"],
  );
  assert.equal(c.labels.length, 3);
  const off = setAxes(c.dsl, false);
  assert(!axesInfo(readSource(off), []));
  assert.match(off, /axis_xLabel: Text\(.*visible=false/);
  assert.equal(output(setAxes(off, true)).labels.length, 3);
});
test("auto placement moves a colliding O once and respects a manually placed or renamed origin", () => {
  assert.equal(clearOrigin(output(blank)), undefined);
  const sine = blank + '\nf: Function("sin(x)", xMin=-4, xMax=4)\n';
  const adjusted = clearOrigin(output(sine));
  assert(adjusted);
  assert.match(adjusted, /axis_originLabel: Text/);
  assert.equal(clearOrigin(output(adjusted)), undefined);
  assert.equal(clearOrigin(output(setAxes(sine, true, {originLabel: '"P"'}))), undefined);
});

test("renaming an axis in the inspector edits its positioned caption in place, including formulas", () => {
  const a = output(blank);
  const b = output(setAxisName(blank, "xLabel", "$t_1$", a));
  const label = (dsl: string) => axisNames(readSource(dsl))[0];
  assert.deepEqual(label(b.dsl), {key: "xLabel", value: "$t_1$", id: "axis_xLabel"});
  const start = readSource(b.dsl).byId.get("axis_xLabel")!.fields;
  const c = output(setAxisName(b.dsl, "xLabel", "$t_2$", b));
  const moved = readSource(c.dsl).byId.get("axis_xLabel")!.fields;
  assert.equal(c.labels.length, a.labels.length);
  assert.deepEqual([moved.x, moved.y], [start.x, start.y]);
  assert.equal(label(c.dsl).value, "$t_2$");
  assert.equal(output(setAxes(c.dsl, true, {showLabels: false})).labels.length, 0);
  const empty = output(setAxisName(c.dsl, "xLabel", "", c));
  assert.equal(empty.labels.length, 2);
  assert(!readSource(empty.dsl).byId.has("axis_xLabel"));
  const filled = output(setAxisName(empty.dsl, "xLabel", "$t_3$", empty));
  assert.equal(filled.labels.length, 3);
  assert.equal(label(filled.dsl).value, "$t_3$");
});
test("a preexisting Text with the conventional axis id is not changed by edit, hide or delete", () => {
  const other = 'axis_xLabel: Text(x=1, y=1, text="A", visible=true)';
  const a = output(blank + "\n---annotations---\n" + other);
  const b = output(setAxisName(a.dsl, "xLabel", "$t$", a));
  assert.equal(axisNames(readSource(b.dsl))[0].id, "axis_xLabel2");
  assert.equal(b.labels.length, 4);
  const off = setAxes(b.dsl, false);
  assert(off.includes(other));
  assert.equal(output(off).labels.length, 1);
  const changed = setAxisName(b.dsl, "xLabel", "t", b);
  assert(changed.includes(other));
  assert.equal(output(changed).labels.length, 4);
  const empty = setAxisName(changed, "xLabel", "", b);
  assert(empty.includes(other));
  assert.equal(axisNames(readSource(empty))[0].value, "");
});
