import assert from "node:assert/strict";
import test from "node:test";
import {DOMParser} from "@xmldom/xmldom";
import {axesInfo, axisNames, editAxisLabel, setAxisName, stretchAxis} from "../../src/math/axes.js";
import {coordinates} from "../../src/math/coordinates.js";
import {setAxes, updateLabel} from "../../src/math/edit.js";
import {inspectMath} from "../../src/math/inspect.js";
import {clearOrigin} from "../../src/math/origin.js";
import {mathPresets} from "../../src/math/presets.js";
import {renderMathSync} from "../../src/math/render.js";
import {readSource, setDirective} from "../../src/math/source.js";

function output(dsl: string) {
  const m = {type: "mathDiagram" as const, x: 0, y: 0, width: 750, dsl};
  const r = renderMathSync(m);
  return {dsl, ...r, inspection: inspectMath(m, r), axes: axesInfo(readSource(dsl), r.labels)};
}
const blank = mathPresets.mathAxes.dsl;
test("axis labels have the same portable outlines as math x, y and upright O in both renderers", () => {
  const glyphs = (svg: string) =>
    Array.from(new DOMParser().parseFromString(svg, "image/svg+xml").documentElement!.getElementsByTagName("svg"))
      .map((g) => Array.from(g.getElementsByTagName("path"), (p) => p.getAttribute("d")));
  for (const renderer of ["upmath", "mathjax"]) {
    const dsl = `@mathRenderer: "${renderer}"\n${blank}`;
    const axes = output(dsl);
    const formulas = output(
      setAxes(dsl, true, {showLabels: false}) +
        '\n---annotations---\nx1: Text(x=1, y=1, text="$x$", isLatex=true)' +
        '\ny1: Text(x=2, y=1, text="$y$", isLatex=true)' +
        '\no1: Text(x=3, y=1, text="$\\mathrm{O}$", isLatex=true)',
    );
    assert.equal(axes.scene.renderer, renderer);
    assert.equal(axes.labels.length, 3);
    assert(axes.scene.items.every((q) => q.kind === "path"));
    const outlines = glyphs(axes.svg);
    assert.equal(outlines.length, 3);
    assert(outlines.every((paths) => paths.length > 0));
    assert.deepEqual(outlines, glyphs(formulas.svg));
    assert.deepEqual(
      axes.axes!.labels.map((c) => c.value),
      ["x", "y", "O"],
    );
    for (const b of axes.labels) {
      assert(b.width > 0 && b.height > 0 && b.x >= 0 && b.y >= 0);
      assert(b.x + b.width <= axes.scene.width && b.y + b.height <= axes.scene.height);
    }
  }
});

test("print spacing follows the exam plots across sheet widths and both typesetters", () => {
  for (const renderer of ["upmath", "mathjax"]) {
    for (const width of [45, 60, 90]) {
      const dsl = setDirective(setDirective(blank, "mathRenderer", '"' + renderer + '"'), "printWidthMm", width);
      const a = output(dsl);
      const {xMax, yMax} = a.axes!.bounds;
      const c = coordinates(a.inspection.frame!, a.scene);
      const tip = c.canvas({x: xMax, y: yMax});
      const origin = c.canvas({x: 0, y: 0});
      const [x, y, o] = a.labels;
      const mm = (d: number) => (d * width) / a.scene.width;
      assert(Math.abs(mm(tip.x - x.x - x.width)) < 0.1);
      assert(Math.abs(mm(x.y - origin.y) - 1.3) < 0.1);
      assert(Math.abs(mm(origin.x - y.x - y.width) - 0.8) < 0.1);
      assert(Math.abs(mm(y.y - tip.y) - 0.2) < 0.1);
      assert(Math.abs(mm(origin.x - o.x - o.width) - 0.8) < 0.1);
      assert(Math.abs(mm(o.y - origin.y) - 0.8) < 0.1);
    }
  }
});

test("cleared names restored as formulas start at the same print positions", () => {
  const original = output(blank);
  for (const {key, value, box} of original.axes!.labels) {
    const cleared = output(setAxisName(blank, key, "", original));
    const formula = key === "originLabel" ? "$\\mathrm{O}$" : "$" + value + "$";
    const restored = output(setAxisName(cleared.dsl, key, formula, cleared));
    const placed = restored.labels.at(-1)!;
    assert(Math.abs(placed.x + placed.width / 2 - box.x - box.width / 2) < 2);
    assert(Math.abs(placed.y + placed.height / 2 - box.y - box.height / 2) < 2);
  }
});

test("editing a moved axis name as a bare letter keeps its math style and position", () => {
  const a = output(blank);
  const moved = editAxisLabel(blank, a.axes!.labels[0], a.inspection.frame!, a.scene, "x", {x: -12, y: 6});
  const b = output(moved.dsl);
  const renamed = output(setAxisName(b.dsl, "xLabel", "y", b));
  const restored = output(updateLabel(renamed.dsl, moved.ids[0], "x"));
  assert.deepEqual(restored.scene.items, b.scene.items);
  assert.deepEqual(restored.labels, b.labels);
  const {text, isLatex} = readSource(renamed.dsl).byId.get(moved.ids[0])!.fields;
  assert.equal(text, '"$y$"');
  assert.equal(isLatex, "true");
  const plain = b.dsl.replace('text="$x$"', 'text="x"').replace("isLatex=true", "isLatex=false");
  assert.deepEqual(output(plain).scene.items, b.scene.items);
});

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
test("a native O avoids the graph without detaching from the origin", () => {
  const empty = output(blank);
  assert.equal(clearOrigin(empty), undefined);
  const sine = blank + '\nf: Function("sin(x)", xMin=-4, xMax=4)\n';
  const plot = output(sine);
  const o = coordinates(plot.inspection.frame!, plot.scene).canvas({x: 0, y: 0});
  assert(empty.labels[2].x + empty.labels[2].width < o.x);
  assert(plot.labels[2].x > o.x && plot.labels[2].y > o.y);
  assert.equal(clearOrigin(plot), undefined);
  assert.deepEqual(axisNames(readSource(sine))[2], {key: "originLabel", value: "O", id: undefined});
});

test("the editor can clear a crowded origin once and respects a manually placed or renamed caption", () => {
  // Both diagonals reach into all four positions immediately beside the origin.
  const crowded = blank + '\nf: Function("x", xMin=-0.25, xMax=0.25)\ng: Function("-x", xMin=-0.25, xMax=0.25)';
  const adjusted = clearOrigin(output(crowded));
  assert(adjusted);
  assert.match(adjusted, /axis_originLabel: Text/);
  assert.equal(clearOrigin(output(adjusted)), undefined);
  assert.equal(clearOrigin(output(setAxes(crowded, true, {originLabel: '"P"'}))), undefined);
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
  assert.equal(readSource(changed).byId.get("axis_xLabel2")!.fields.text, '"$t$"');
  assert.deepEqual(output(changed).scene.items, b.scene.items);
  assert.equal(output(changed).labels.length, 4);
  const empty = setAxisName(changed, "xLabel", "", b);
  assert(empty.includes(other));
  assert.equal(axisNames(readSource(empty))[0].value, "");
});
