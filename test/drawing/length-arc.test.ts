import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import {drawGuide} from "../../src/drawing/guide-edit.js";
import {guideStroke} from "../../src/drawing/guide-geometry.js";
import {drawingSurfaces} from "../../src/drawing/snap-surfaces.js";
import {fitDash, flipArc, lengthArc, outerSide, settleArc} from "../../src/drawing/length-arc.js";
import {diagramTextSize} from "../../src/graphics/diagram-text.js";
import {circleEdge, polyline} from "../../src/graphics/snap/edges.js";
import type {Boundary} from "../../src/graphics/snap/pick.js";
import type {DiagramGuide, DiagramPoint} from "../../src/graphics/diagram-types.js";
import type {Path} from "../../src/workspace/figure-path.js";

type Arc = DiagramGuide<DiagramPoint>;
const p = (x: number, y: number) => ({x, y});
const document = (...marks: unknown[]) =>
  assertFigureSchema({figureVersion: 1, page: {width: 520, height: 365}, marks});
const near = (a: number, b: number, reach = 1e-6) => assert(Math.abs(a - b) < reach, a + " is not " + b);
const fs = 18;
const arc = (to: DiagramPoint, options: Partial<Arc> = {}) => {
  const g: Arc = {kind: "lengthArc", from: p(0, 0), to, label: "5", ...options};
  return {g, ...lengthArc(g, g.from, g.to, fs)};
};

test("a length arc passes through both ends and leaves room for an upright label", () => {
  for (const to of [p(200, 0), p(-160, 0), p(0, 150), p(0, -150), p(130, -90), p(-80, -140)])
    for (const label of ["5", "2√13", "\\frac{3}{2}", "10cm"]) {
      const {g, bend, side, route, pieces, tag, label: at, broken} = arc(to, {label});
      const chord = Math.hypot(to.x, to.y);
      assert(broken, label);
      assert.equal(side, -1);
      near(route.point(0).x, 0);
      near(route.point(route.length).y, to.y);
      // The peak is the label, on the left of travel.
      const peak = route.point(route.length / 2);
      near(peak.x, tag.x, 1e-4);
      near(peak.y, tag.y, 1e-4);
      near((tag.x - to.x / 2) * -to.y + (tag.y - to.y / 2) * to.x, bend * chord, 1e-3);
      assert.deepEqual(at, tag);
      // Neither piece enters the label, and the label clears its side.
      const {width, height} = diagramTextSize(label, fs);
      assert.equal(pieces.length, 2);
      // An upright box meets a sloping arc sooner on one side than on the other.
      if (!to.x || !to.y) near(pieces[0].length, pieces[1].length, 0.02);
      for (let i = 0; i <= 200; i++) {
        const s = (pieces[0].length * i) / 200,
          q = route.point(s);
        assert(Math.abs(q.x - at.x) >= width / 2 || Math.abs(q.y - at.y) >= height / 2);
      }
      const half = (Math.abs(to.y) * width + Math.abs(to.x) * height) / chord / 2;
      assert(Math.abs(bend) >= half + fs * 0.25, label);
      assert.doesNotMatch(guideStroke(g, g.from, g.to, fs).full, /NaN|Infinity/);
    }
});

test("a short side keeps a whole arc and moves the label past its peak", () => {
  const {bend, pieces, label, broken, route} = arc(p(24, 0), {label: "√2"});
  assert(!broken);
  assert.equal(pieces.length, 1);
  near(pieces[0].length, route.length);
  assert(label.y + diagramTextSize("√2", fs).height / 2 < bend);
  // A blank label has nothing to break the arc for.
  assert.equal(arc(p(200, 0), {label: ""}).pieces.length, 1);
  assert.equal(arc(p(200, 0), {label: undefined}).label.y, arc(p(200, 0), {label: undefined}).bend);
});

test("height and side can be set, mirrored and returned to automatic", () => {
  const automatic = arc(p(180, 0));
  assert(automatic.bend < 0);
  near(arc(p(180, 0), {invert: true}).bend, -automatic.bend);
  const {bend, pieces} = arc(p(180, 0), {bend: 51});
  assert.equal(bend, 51);
  assert.equal(pieces.length, 2);
  // A manual height below the label pushes the label out instead of covering the side.
  const flat = arc(p(180, 0), {bend: 4});
  assert(!flat.broken && flat.label.y > 4 + diagramTextSize("5", fs).height / 2);
  assert.deepEqual(settleArc({kind: "lengthArc", bend: 20}), {kind: "lengthArc", invert: true});
  assert.deepEqual(settleArc({kind: "lengthArc", bend: -20, invert: true}), {kind: "lengthArc"});
  assert.deepEqual(flipArc({bend: 20}), {bend: -20});
  assert.deepEqual(flipArc({}), {invert: true});
  assert.deepEqual(flipArc({invert: true}), {});
  // Reversing the measured ends keeps the arc where it was.
  const g = automatic.g,
    turned = flipArc({...g, from: g.to, to: g.from});
  near(lengthArc(turned, turned.from, turned.to, fs).tag.y, automatic.tag.y);
  // Dragging the label away closes the gap it left.
  const moved = arc(p(180, 0), {dy: -60});
  assert.equal(moved.pieces.length, 1);
  near(moved.label.y, moved.tag.y - 60);
});

test("every dashed piece begins and ends on a full dash", () => {
  for (const length of [12, 31.4, 77, 160.2]) {
    const [on, off] = fitDash([4, 3], length);
    const n = (length - on) / (on + off);
    near(n, Math.round(n), 0.02);
    assert(on > 2 && on < 6);
  }
  assert.deepEqual(fitDash([4, 3], 5), [4, 3]);
  assert.deepEqual(fitDash([6, 2, 1, 2], 90), [6, 2, 1, 2]);
});

const outline = (kind: Boundary["kind"], edges: Boundary["edges"]): Boundary => ({id: "", label: "", kind, edges});
test("new arcs bulge away from the figure they measure", () => {
  const [a, b, c] = [p(20, 180), p(220, 180), p(80, 40)];
  const whole = [outline("shape", polyline([a, b, c], true))];
  const sides = [
    [a, b],
    [b, c],
    [c, a],
  ].map((s) => outline("line", polyline(s)));
  const centre = p(107, 133);
  for (const figure of [whole, sides, [...sides].reverse()])
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
      [b, a],
      [c, b],
      [a, c],
    ]) {
      const g: Arc = {kind: "lengthArc", from: u, to: v, invert: outerSide(u, v, figure, 0.5) > 0};
      const {tag} = lengthArc(g, u, v, fs);
      const middle = p((u.x + v.x) / 2, (u.y + v.y) / 2);
      assert(Math.hypot(tag.x - centre.x, tag.y - centre.y) > Math.hypot(middle.x - centre.x, middle.y - centre.y));
    }
  // A chord bulges from the larger part of its circle.
  const disc = outline("shape", [circleEdge(p(0, 0), 50)]);
  assert.equal(outerSide(p(-30, 40), p(30, 40), [disc], 0.5), 1);
  assert.equal(outerSide(p(30, 40), p(-30, 40), [disc], 0.5), -1);
  // Free segments, artboard edges and axes do not decide the side.
  const board = outline("border", polyline([p(0, 0), p(300, 0), p(300, 300), p(0, 300)], true));
  const axis = outline("axis", polyline([p(0, -20), p(0, 90)]));
  for (const extra of [[], [board], [axis], [outline("line", polyline([p(0, 0), p(90, 0)]))]]) {
    assert.equal(outerSide(p(0, 0), p(90, 0), extra, 0.5), -1);
    assert.equal(outerSide(p(90, 0), p(0, 0), extra, 0.5), 1);
  }
  assert.equal(outerSide(p(0, 90), p(0, 0), [], 0.5), -1);
});

test("the drawing tool saves a validated arc with an editable length and no snapping outline", async () => {
  const m = drawGuide("lengthArc", 90, 160, 150, -60);
  assert.deepEqual([m.guides![0].kind, m.guides![0].label, m.guides![0].bend], ["lengthArc", "*l*", undefined]);
  const doc = document(m, drawGuide("lengthArc", 90, 260, 0, 0));
  const sources = new Map<string, Path>();
  const spec = compileFigureInput(doc, new Map(), sources);
  assert.deepEqual(spec, compileFigure(doc));
  assert([...sources.values()].some((path) => path.join("/") === "marks/0/guides/0/label"));
  const svg = await renderSVG(spec);
  assert.equal(svg.match(/stroke-dasharray/g)?.length, 4);
  assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
  // No white patch is painted over nearby artwork.
  assert.equal(svg.match(/fill="white"/g)?.length ?? 0, 0);
  assert.deepEqual(drawingSurfaces(m, 1), []);
  assert.throws(() => document({...m, guides: [{...m.guides![0], kind: "arc"}]}));
});
