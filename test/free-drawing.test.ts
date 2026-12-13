import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure} from "../src/index.js";
import {compileFigureInput} from "../src/compile.js";
import {outlineMark, shapeOutline, simplifyStroke, pencilKnots} from "../src/free-drawing.js";
import {contourLayout} from "../src/contour-geometry.js";
import {drawGuide, guideCount, guidePart, removeGuidePart} from "../src/guide-edit.js";
import type {Path} from "../src/figure-path.js";

const document = (...marks: unknown[]) =>
  assertFigureSchema({figureVersion: 1, page: {width: 660, height: 353}, marks});

test("a blank board supports independent arrows, measurements, boxed annotations and editable maths", () => {
  const tools = [
    "arrow",
    "doubleArrow",
    "dashedLine",
    "dimension",
    "angle",
    "formula",
    "leader",
    "textBox",
    "callout",
  ] as const;
  const marks = tools.map((k, i) => drawGuide(k, 30 + i * 50, 100, 80, -45));
  const doc = document(...marks);
  const sources = new Map<string, Path>();
  const spec = compileFigureInput(doc, new Map(), sources);
  assert.equal(spec.marks?.length, tools.length);
  const paths = [...sources.values()].map((a) => a.join("/"));
  for (const name of [
    "3/guides/0/label",
    "4/angles/0/label",
    "5/formula/text",
    "6/formula/text",
    "7/annotations/0/text",
    "8/annotations/0/text",
  ])
    assert(paths.includes("marks/" + name), name);
  assert.deepEqual(spec, compileFigure(doc));
  assert.throws(() => document({type: "drawingGuide", x: 2, y: 2, annotations: [], guides: []}));
  const first = marks[0],
    combined = {...first, angles: marks[4].angles};
  assert.equal(guideCount(combined), 2);
  assert.equal(guidePart(combined, "angles:0")?.kind, "angles");
  assert.equal(guideCount(removeGuidePart(combined, "angles:0")), 1);
  assert.equal(removeGuidePart(first, "guides:0"), first);
});
test("paths retain precise tangent vectors when the user closes or moves a drawn shape", () => {
  const p = {x: 34.4, y: 55.75, in: {x: 1, y: 2}, out: {x: 4, y: 0}, smooth: true};
  const pts = [p, {x: 56, y: 3}, {x: 97, y: 17}];
  const open = outlineMark(pts);
  assert.equal(open.shapes[0].knots[0].in, undefined);
  const closed = outlineMark(pts, true);
  assert.deepEqual(closed.shapes[0].knots[0], {...p, x: 0, y: 0});
  assert.equal(closed.shapes[0].knots[2].x, 62.6);
  assert.throws(() => outlineMark([p]));
  for (const shape of ["triangle", "polygon", "star", "ellipse"] as const) {
    const m = shapeOutline(shape, 110, 90, -94, -44, false, true, 1, 9);
    const b = contourLayout(m).shapes[0];
    assert.equal(m.shapes[0].knots.length, {triangle: 3, polygon: 9, star: 10, ellipse: 4}[shape]);
    assert(Math.abs(b.center.x + m.x - 110) < 0.002);
    assert(Math.abs(b.center.y + m.y - 90) < 0.002);
    assert(Math.abs(b.width - 188) < 0.002);
    assert(Math.abs(b.height - 88) < 0.002);
    assert.doesNotThrow(() => compileFigure(document(m)));
  }
});
test("pencil reduction preserves endpoints, corners, and editable curves", () => {
  const line = Array.from({length: 500}, (_, i) => ({x: i / 5, y: 4}));
  assert.deepEqual(simplifyStroke(line, 0.5), [line[0], line.at(-1)]);
  const elbow = pencilKnots([...line, {x: 99.8, y: 85}], 1);
  assert.equal(elbow.length, 3);
  assert.equal(elbow[1].in, undefined);
  const trace = pencilKnots(
    line.map((p) => ({x: p.x, y: 20 * Math.sin(p.x / 30)})),
    1,
  );
  assert(trace.some((p) => p.in && p.out && p.smooth));
  assert.doesNotThrow(() => compileFigure(document(outlineMark(trace))));
});
