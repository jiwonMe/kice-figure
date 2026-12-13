import test from "node:test";
import assert from "node:assert/strict";
import type {ContourDrawingMark} from "../../src/drawing/contour-types.js";
import {contourLayout, contourShape} from "../../src/drawing/contour-geometry.js";
import {
  moveContour,
  editContourKnot,
  transformContour,
  insertContourPoint,
  contourSheet,
  addContour,
} from "../../src/drawing/contour-edit.js";
import {addRayPart, removeRayPart} from "../../src/physics/waves/ray-edit.js";
import {rayLayout} from "../../src/physics/waves/ray-geometry.js";
import type {RayDiagramMark} from "../../src/physics/waves/ray-types.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";

const m: ContourDrawingMark = {
  type: "contourDrawing",
  x: 0,
  y: 0,
  shapes: [
    {
      id: "A",
      group: "front",
      knots: [
        {x: 0, y: 0, out: {x: 10, y: 100}},
        {x: 100, y: 0, in: {x: -10, y: 100}},
      ],
    },
    {
      id: "B",
      group: "front",
      knots: [
        {x: 0, y: 30},
        {x: 15, y: 30},
      ],
    },
    {
      id: "C",
      knots: [
        {x: 0, y: 70},
        {x: 50, y: 150},
      ],
    },
  ],
};
const eq = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-7);
test("contour handles use true extrema and transform tangents along with their anchors", () => {
  const {
    shapes: [a],
  } = contourLayout(m);
  eq(a.height, 75);
  eq(a.center.y, 37.5);
  const mirror = transformContour(a.shape, a.center, -1, 1);
  assert.equal(mirror.knots[0].out?.x, -10);
  const spun = contourShape(transformContour(a.shape, a.center, 1, 1, 90));
  eq(spun.width, 75);
  eq(spun.height, 100);
  assert.equal(moveContour(m, 1, 11, 23).shapes[0].knots[0].x, 11);
  assert.equal(moveContour(m, 1, 11, 23, true).shapes[0].knots[0].x, 0);
  assert.equal(moveContour(m, 1, 11, 23).shapes[2].knots[0].y, 70);
  assert.throws(() => contourLayout({...m, shapes: [...m.shapes, m.shapes[0]]}), /Duplicate/);
});
test("closing segment subdivision keeps both incoming and outgoing handles on the first knot", async () => {
  const {next} = addContour(m, "ellipse");
  const before = contourShape(next.shapes.at(-1)!);
  const after = contourShape(insertContourPoint(before.shape, 3, 0.5));
  assert.equal(after.segments.length, 5);
  assert.deepEqual(after.shape.knots[0].out, before.shape.knots[0].out);
  for (let j = 0; j <= 50; j++) {
    const t = j / 50;
    const original = before.segments[3].at(t),
      split = after.segments[t < 0.5 ? 3 : 4].at(t < 0.5 ? 2 * t : 2 * t - 1);
    eq(original.x, split.x);
    eq(original.y, split.y);
  }
  const corner = editContourKnot(after.shape, 0, "corner");
  assert.equal(corner.knots[0].in, undefined);
  const smooth = editContourKnot(corner, 0, "smooth");
  assert(smooth.knots[0].in && smooth.knots[0].out);
  const spec = {figureVersion: 1 as const, marks: [next]};
  assertFigureSchema(spec);
  assert.doesNotMatch(await renderSVG(compileFigure(spec)), /data-gizmo|NaN|<image/);
});
test("contour data preserves unseen tangent values when editing a single coordinate", () => {
  const sheet = contourSheet(m.shapes[0], ["knots"]);
  const [[, knots]] = sheet.write({row: 1, col: 0}, [["103"]]);
  assert.deepEqual(knots, [m.shapes[0].knots[0], {x: 103, y: 0, in: {x: -10, y: 100}}]);
  assert.throws(() => sheet.write({row: 0, col: 3}, [["?"]]), /D1/);
});
test("a submerged object shares its seam with the surface and stays put if its node is removed", () => {
  const m: RayDiagramMark = {
    type: "rayDiagram",
    x: 0,
    y: 0,
    rays: [],
    nodes: [{id: "P", on: "edge", at: 0.5}],
    boundaries: [{id: "edge", kind: "line", from: {x: 0, y: 42}, to: {x: 120, y: 42}}],
  };
  const withRod = addRayPart(m, "pencil", "nodes:P").next;
  const scene = addRayPart(withRod, "eye").next;
  const obj = rayLayout(scene).objects[0];
  assert(obj.kind === "pencil");
  eq(obj.shaft(0, 0).y, 42);
  eq(obj.shaft(0, 1).y, 42);
  const free = removeRayPart(scene, "nodes:P");
  assert.deepEqual(free.objects![0].at, {x: 60, y: 42});
  assert.doesNotThrow(() => rayLayout(free));
  assert.equal(removeRayPart(scene, "objects:E1").objects!.length, 1);
});
test("gradients on closed contours can follow the outline, with a radial fallback for concave shapes", async () => {
  const shape = addContour(m, "ellipse", 0).next.shapes.at(-1)!;
  const q = {...shape, fill: "white", endFill: "#888", radialStart: 0.61, followContour: true, opacity: 0.7};
  const doc = (s: typeof q) => assertFigureSchema({figureVersion: 1, marks: [{...m, shapes: [s]}]});
  assert.equal(contourShape(q).follows, true);
  const svg = await renderSVG(compileFigure(doc(q)));
  assert.doesNotMatch(svg, /NaN|Infinity|<image/);
  assert.ok((svg.match(/<path/g) ?? []).length > 6);
  const concave = {
    ...q,
    knots: [
      {x: 0, y: 0},
      {x: 40, y: 0},
      {x: 40, y: 5},
      {x: 5, y: 5},
      {x: 5, y: 40},
      {x: 0, y: 40},
    ],
  };
  assert.equal(contourShape(concave).follows, false);
  assert.match(await renderSVG(compileFigure(doc(concave))), /radialGradient/);
});
