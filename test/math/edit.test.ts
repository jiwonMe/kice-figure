import assert from "node:assert/strict";
import test from "node:test";
import {construct, tools, type Hit, type Tool} from "../../src/math/construction.js";
import {arrangeLabels} from "../../src/math/arrange.js";
import {
  updateLabel,
  removeRows,
  translate,
  linkedPoints,
  makeFunction,
  setAxes,
  setFrame,
  expandFrame,
  displayLabel,
} from "../../src/math/edit.js";
import {readSource} from "../../src/math/source.js";
import {renderMathSync} from "../../src/math/render.js";
import {mathPresets as p} from "../../src/math/presets.js";
const a = {x: -1.1, y: 2.2},
  b = {x: -3, y: -1.8},
  c = {x: 3.4, y: -1.8},
  v = {x: -1.1, y: -1.8};
const cfg: Partial<Record<Tool, Hit[]>> = {
  point: [a],
  externalDivision: [
    {x: -1, y: 0},
    {x: 1, y: 0},
  ],
  pointOn: [{...a, id: "BC", t: 0.4}],
  intersect: [
    {...a, id: "AH", t: 0.4},
    {...a, id: "BC", t: 0.2},
  ],
  tangent: [
    {...a, id: "P"},
    {...a, id: "c", t: 0.2},
  ],
  parallel: [a, b, c],
  perpendicular: [a, b, c],
  foot: [a, b, c],
  parabola: [a, b, c],
  reflect: [
    {...a, y: 0.2},
    {...b, y: -0.4},
    {...c, y: -0.4},
  ],
  bisector: [a, b, c],
  circle: [{x: -0.1, y: 0}, a],
  arc: [{x: -0.1, y: 0}, a],
  cylinder: [a, c, {x: 1, y: -2.5}],
  ellipse: [
    {x: -2, y: 0},
    {x: 2, y: 0},
    {x: 0.3, y: 1.2},
  ],
  hyperbola: [
    {x: -2, y: 0},
    {x: 2, y: 0},
    {x: 1, y: 0.6},
  ],
  angle: [c, b, a],
  right: [a, v, c],
  triangle: [a, b, c],
  polygon: [a, b, c],
  centroid: [a, b, c],
  orthocenter: [a, b, c],
  circumcircle: [
    {x: 0, y: 2.2},
    {x: -2, y: -1.5},
    {x: 2, y: -1.5},
  ],
  incircle: [a, b, c],
  rotate: [
    {x: 1, y: 1},
    {x: -0.5, y: 0},
  ],
  projectX: [a],
  projectY: [a],
  fill: [{x: 1, y: 1}],
  hatch: [{x: 1, y: 1}],
  text: [a],
  formula: [a],
};
const mark = (dsl: string) => ({type: "mathDiagram" as const, x: 10, y: 15, width: 480, dsl});
test("all construction tools resolve real ClassGeo objects and unique names", () => {
  for (const tool of (Object.keys(tools) as Tool[]).filter((t) => t !== "select")) {
    const src = ["pointOn", "intersect", "fill", "hatch"].includes(tool)
      ? p.mathTriangle.dsl
      : tool === "tangent"
        ? p.mathCircle.dsl
        : tool.startsWith("project")
          ? p.mathAxes.dsl
          : p.mathBlank.dsl;
    const edit = construct(src, tool, cfg[tool] ?? [a, c]);
    const rows = readSource(edit.dsl);
    assert.equal(rows.byId.size, rows.rows.length, tool);
    for (const id of edit.ids) assert(rows.byId.has(id), tool);
    assert(renderMathSync(mark(edit.dsl)).scene.items.length > 0, tool);
  }
  assert.throws(() => construct(p.mathBlank.dsl, "right", [a, b, c]), /직각/);
  assert.throws(() => construct(p.mathBlank.dsl, "projectY", [a]), /좌표축/);
  assert.throws(() => construct(p.mathBlank.dsl, "triangle", [a, b]), /먼저/);
});
test("deleting a point removes its transitive dependents but keeps unrelated quoted text and shared edges", () => {
  const dsl = p.mathTriangle.dsl + '\ncaption: Text(x=1, y=1, text="A B C", visible=true)';
  const edited = removeRows(dsl, ["A"]);
  const left = readSource(edited.dsl);
  assert(edited.affected.includes("AH") && edited.affected.includes("right"));
  for (const id of ["A", "AB", "ann_A", "H", "angleB", "ann_H"]) assert(!left.byId.has(id), id);
  for (const id of ["B", "C", "BC", "caption"]) assert(left.byId.has(id), id);
  assert.equal(left.byId.get("caption")?.fields.text, '"A B C"');
  assert(renderMathSync(mark(edited.dsl)).scene.count >= 3);
  assert.deepEqual(new Set(linkedPoints(readSource(dsl), ["H"])), new Set(["A", "B", "C", "H"]));
  const moved = readSource(translate(dsl, ["A", "B", "H", "A"], {x: 1, y: 0}));
  assert.equal(moved.byId.get("A")?.positional[0], "0.2");
  assert.equal(moved.byId.get("B")?.positional[0], "-2.3");
  assert.equal(moved.byId.get("H")?.kind, "Projection");
});
test("point label edits preserve IDs and mm-based automatic arrangement moves only colliding labels", () => {
  const dsl = construct(p.mathBlank.dsl, "line", [a, c]).dsl;
  const m = mark(updateLabel(dsl, "A", "K"));
  const before = renderMathSync(m);
  assert(before.scene.warnings.length > 0);
  assert.equal(arrangeLabels(m, before, ["absent"]).dsl, m.dsl);
  const after = arrangeLabels(m, before);
  assert.equal(after.result.scene.warnings.length, 0);
  assert.equal(displayLabel("$\\mathrm{K}$"), "K");
  assert.equal(readSource(after.dsl).notes.get("A")?.fields.label, '"$\\mathrm{K}$"');
  assert.equal(readSource(after.dsl).byId.get("AB")?.positional[0], "A -> B");
  assert.deepEqual(readSource(after.dsl).frame, readSource(dsl).frame);
});
test("selection-driven projection, blank graph entry and constrained endpoints", () => {
  const placed = construct(p.mathCentroid.dsl, "foot", [
    {...a, id: "A"},
    {...b, id: "BC"},
  ]);
  assert(placed.dsl.includes("Projection(A onto B -> C)"));
  assert(renderMathSync(mark(placed.dsl)).scene.items.length);
  const dsl = setAxes(setFrame(p.mathBlank.dsl, {x: -4, y: -3, width: 8, height: 7}), true);
  const f = makeFunction(dsl, "y = x² / 2", [-2.3, 2.5], undefined, {endMark: '"open"'});
  assert.equal(f.ids[0], "f");
  const g = makeFunction(f.dsl, "f(x) = x / 2", [-2, 2], "f");
  assert.equal(readSource(g.dsl).byId.get("f")?.fields.endMark, '"open"');
  assert.equal(renderMathSync(mark(g.dsl)).scene.count, 1);
});

test("extra margin changes only the visible window, including when the frame was inferred", () => {
  const original = {x: -2, y: -5, width: 10, height: 15};
  const graph = setAxes(setFrame(p.mathBlank.dsl, original), true);
  const dsl = makeFunction(graph, "x / 2", [-1, 3]).dsl;
  const after = expandFrame(dsl, original);
  assert.deepEqual(readSource(after).frame, {x: -3, y: -6.5, width: 12, height: 18});
  assert.equal(setFrame(after, original), dsl);
  const implicit = dsl.replace(/^@frame: .*\n/m, "");
  const larger = readSource(expandFrame(implicit, original, 1.5));
  assert.deepEqual(larger.frame, {x: -4.5, y: -8.75, width: 15, height: 22.5});
  assert.equal(larger.mm, readSource(dsl).mm);
  assert.equal(larger.meta.get("axes")?.value, readSource(dsl).meta.get("axes")?.value);
});
