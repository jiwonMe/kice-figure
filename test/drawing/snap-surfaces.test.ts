import test from "node:test";
import assert from "node:assert/strict";
import {drawingSurfaces} from "../../src/drawing/snap-surfaces.js";
import {findSnap} from "../../src/graphics/snap/pick.js";
import {outlineMark} from "../../src/drawing/free-drawing.js";
import type {DrawingGuideMark} from "../../src/drawing/guide-types.js";
import type {BitmapPlateMark} from "../../src/illustration/bitmap-types.js";

const p = (x: number, y: number) => ({x, y});
const near = (a: ReturnType<typeof findSnap>, x: number, y: number) => {
  assert(a && Math.hypot(a.at.x - x, a.at.y - y) < 0.002, JSON.stringify(a?.at));
};
test("a dragged knot can reach the opposite edge but cannot grab the two segments that move with it", () => {
  const m = outlineMark([p(70, 20), p(170, 20), p(170, 120), p(70, 120)], true);
  const b = drawingSurfaces(m, 1, new Set(["knots:0:0"]));
  assert.equal(b.length, 1);
  assert.equal(b[0].edges.length, 2);
  assert(!findSnap(b, p(0, 40), 1));
  assert(!findSnap(b, p(43, 0), 1));
  near(findSnap(b, p(46, 103), 1), 46, 100);
  near(findSnap(b, p(104, 32), 1), 100, 32);
  near(findSnap(b, p(103, 101), 1), 100, 100);
  assert(!drawingSurfaces(m, 1, new Set(["knots:0:1", "knots:0:3"])).some((t) => t.edges.length));
});
test("a curved pen path uses its actual outline, including a straight closure, and ignores invisible strokes", () => {
  const m = outlineMark([{x: 0, y: 0, out: p(0, 100)}, {x: 120, y: 0, in: p(0, 100)}, p(65, -40)], true);
  m.shapes.push({...m.shapes[0], id: "hidden", opacity: 0, knots: [p(0, 60), p(120, 60)]});
  const b = drawingSurfaces(m, 3);
  assert.equal(b.length, 1);
  near(findSnap(b, p(60, 75), 3), 60, 75);
  near(findSnap(b, p(32.5, -20), 3), 32.5, -20);
  assert(!findSnap(b, p(60, 60), 3));
});
test("dashes, curved leaders, arrow tips, and sibling guides use the complete editable line", () => {
  const m: DrawingGuideMark = {
    type: "drawingGuide",
    x: 40,
    y: 67,
    guides: [
      {kind: "line", from: p(-60, -15), to: p(60, -15), dash: [8, 8]},
      {kind: "double", from: p(0, -80), to: p(0, 60), headSize: 16},
      {kind: "line", from: p(-65, 25), to: p(65, 25), bend: 13},
    ],
  };
  const b = drawingSurfaces(m, 2);
  const cross = findSnap(b, p(2, -13), 2);
  assert.equal(cross?.kind, "intersection");
  near(cross, 0, -15);
  near(findSnap(b, p(1, 59), 2), 0, 60);
  near(findSnap(b, p(1, 40), 2), 0, 38);
  const active = drawingSurfaces(m, 2, new Set(["guides:1"]));
  assert(!findSnap(active, p(0, 12), 2));
  assert.equal(findSnap(active, p(0, -15), 2)?.kind, "line");
});
test("bitmap notes use plate units, omit hidden and moving notes, and remain distinct from the outer edge", () => {
  const m: BitmapPlateMark = {
    type: "bitmapPlate",
    url: "",
    x: 2,
    y: 7,
    width: 400,
    height: 200,
    notes: [
      {kind: "ellipse", a: p(0.25, 0.1), b: p(0.75, 0.9)},
      {kind: "line", a: p(0.1, 0.5), b: p(0.95, 0.5), halo: 2},
      {kind: "point", x: 0.4, y: 0.4},
      {kind: "point", x: 0.7, y: 0.8, hidden: true},
      {kind: "arrow", a: p(0.08, 0.9), b: p(0.32, 0.9)},
    ],
  };
  const b = drawingSurfaces(m, 1, new Set(["note:4"]));
  near(findSnap(b, p(301, 103), 1), 300, 100);
  near(findSnap(b, p(161, 83), 1), 160, 80);
  assert(!findSnap(b, p(280, 160), 1));
  assert(!findSnap(b, p(65, 180), 1));
  assert.equal(findSnap(b, p(398, 30), 1)?.kind, "border");
});
