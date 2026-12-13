import test from "node:test";
import assert from "node:assert/strict";
import {outlineMark} from "../../src/drawing/free-drawing.js";
import {contourShape} from "../../src/drawing/contour-geometry.js";
import {joinStrokes, strokeSelection, closeStroke, extendStroke, splitStroke} from "../../src/drawing/path-edit.js";
import {joinablePaths} from "../../src/drawing/path-layers.js";
import type {FigureSpec} from "../../src/types.js";
import type {ContourDrawingMark} from "../../src/drawing/contour-types.js";

function curve(closed = false) {
  return outlineMark(
    [
      {x: 10, y: 30, out: {x: 5, y: -18}},
      {x: 30, y: 32, in: {x: -5, y: 8}, out: {x: 10, y: -16}, smooth: true},
      {x: 90, y: 60, in: {x: -10, y: 0}},
    ],
    closed,
  );
}
test("cut and rejoin a cubic at its shared knot without changing either handle or moving its caption", () => {
  const m = curve(),
    s = m.shapes[0];
  s.label = {text: "점", dx: 4};
  const original = structuredClone(m);
  const {mark, keys} = splitStroke(m, 0, 1)!;
  assert.deepEqual(m, original);
  assert.equal(mark.shapes.length, 2);
  const [a, b] = mark.shapes;
  assert(!a.knots[1].out && !b.knots[0].in && !b.label);
  assert.equal(contourShape(a).center.x + a.label!.dx!, contourShape(s).center.x + 4);
  const sel = strokeSelection(mark, keys)!;
  assert(sel.join);
  const result = sel.edit("join")!.mark.shapes[0];
  assert.deepEqual(result.knots, s.knots);
  assert.equal(result.label!.dx, 4);
  assert(Math.abs(result.label!.dy!) < 1e-10);
  assert(!splitStroke(m, 0, 0));
  assert(!joinStrokes(s, {...s, id: "other"}));
});
test("opening a loop at a chosen node preserves the curved seam, then closing fuses the two ends", () => {
  const m = curve(true);
  const edit = splitStroke(m, 0, 1)!;
  const open = edit.mark.shapes[0];
  assert(!open.closed);
  assert.equal(open.knots.length, 4);
  assert.deepEqual(closeStroke(open).knots, [...m.shapes[0].knots.slice(1), m.shapes[0].knots[0]]);
  const next = strokeSelection(edit.mark, edit.keys)!;
  assert(next.canExtend && next.canClose && !next.canCut);
});
test("extend either end, preserve relative Bézier handles, and reverse twice", () => {
  const m = curve(),
    s = m.shapes[0];
  const a = extendStroke(s, true, [
    {x: 0, y: 0, out: {x: -2, y: -3}},
    {x: -10, y: -12, in: {x: 6, y: 7}, out: {x: 9, y: 5}},
  ]);
  assert.deepEqual(a.knots[0], {x: -10, y: -12, out: {x: 6, y: 7}});
  assert.deepEqual(a.knots[1].in, {x: -2, y: -3});
  assert.deepEqual(a.knots.slice(2), s.knots.slice(1));
  const b = extendStroke(s, false, [s.knots[2], {x: 125, y: -5}]);
  assert.equal(b.knots.at(-1)!.x, 125);
  const reversed = strokeSelection(m, [])!.edit("reverse")!;
  assert.deepEqual(strokeSelection(reversed.mark, reversed.keys)!.edit("reverse")!.mark, m);
});
test("shift-selecting knots only changes the chosen tangents, endpoints may close a loop", () => {
  const m = curve(),
    sel = strokeSelection(m, ["knots:0:0", "knots:0:2"])!;
  assert(sel.canClose);
  const updated = sel.edit("corner")!.mark.shapes[0];
  assert(!updated.knots[0].out && !updated.knots[2].in);
  assert.deepEqual(updated.knots[1], m.shapes[0].knots[1]);
  assert(sel.edit("close")!.mark.shapes[0].closed);
  assert.equal(strokeSelection(m, ["shapes:S1"])!.edit("all")!.keys.length, 3);
});
test("joining sibling strokes respects their separate origins, hidden indices, and selection order", () => {
  const a = curve(),
    b = outlineMark([
      {x: 200, y: 120},
      {x: 90, y: 60},
    ]);
  const doc = {marks: [b, a, curve()]} as FigureSpec;
  const next = joinablePaths(doc, ["1", "0"], new Set(["2"]))!();
  const s = (next.doc.marks![0] as ContourDrawingMark).shapes[0];
  assert.equal(next.id, "0");
  assert.deepEqual(next.hidden, new Set(["1"]));
  assert.equal(s.knots.length, 4);
  assert.deepEqual(s.knots.at(-1), {x: 190, y: 90});
  assert.equal(doc.marks!.length, 3);
  assert(!joinablePaths(doc, ["1", "0"], new Set(["0"])));
  b.annotations = [{x: 5, y: 55, text: "그림"}];
  assert(!joinablePaths(doc, ["1", "0"], new Set()));
});
