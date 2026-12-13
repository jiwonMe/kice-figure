import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../src/index.js";
import {guideStroke} from "../src/guide-geometry.js";
import {drawGuide} from "../src/guide-edit.js";
import {draftIncline, measureIncline, splitIncline} from "../src/incline-edit.js";
import {inclineLayout} from "../src/incline-geometry.js";
import {drawingAnchors} from "../src/drawing-anchors.js";

const validate = (...marks: unknown[]) =>
  assertFigureSchema({figureVersion: 1, page: {width: 520, height: 365}, marks});
test("springs and transverse waves retain their axes, count and end padding when resized", async () => {
  for (const tool of ["spring", "waveLine"] as const) {
    const m = drawGuide(tool, 23, 70, 85, 0);
    const g = m.guides![0];
    Object.assign(g, {lead: 12, radius: 8, coils: 5, invert: true, stroke: "#905412"});
    for (const [x, y] of [
      [85, 0],
      [0, 120],
      [15, -20],
      [-89, 23],
      [0.02, 0],
    ]) {
      g.to = {x, y};
      const {repeat, path, along, across} = guideStroke(g, g.from, g.to, 18);
      assert(repeat);
      assert.equal(repeat.coils, 5);
      assert.equal(repeat.radius, 8);
      assert.equal(path.match(/C/g)?.length, tool === "spring" ? 20 : 10);
      assert(Math.abs(along(repeat.start.x, repeat.start.y) - Math.min(12, Math.hypot(x, y) * 0.45)) < 1e-7);
      assert(Math.abs(across(repeat.end.x, repeat.end.y)) < 1e-7);
      const svg = await renderSVG(compileFigure(validate(m)));
      assert.match(svg, /#905412/);
      assert.doesNotMatch(svg, /Infinity|NaN|undefined/);
    }
    for (const coils of [0, 129, 2.5]) {
      g.coils = coils;
      assert.throws(() => validate(m));
    }
  }
});
test("leaders bend through a signed midpoint, including semicircles and reverse direction", async () => {
  const m = drawGuide("curveArrow", 115, 150, 126, 0);
  const g = m.guides![0];
  g.dash = [3, 4];
  g.kind = "double";
  g.stroke = "#123456";
  g.headSize = 9;
  for (const bend of [-93, -63, -11, 0, 63, 88]) {
    g.bend = bend;
    const c = guideStroke(g, g.from, g.to, 16);
    const reversed = guideStroke({...g, bend: -bend}, g.to, g.from, 16);
    assert.deepEqual(c.mid, {x: 63, y: bend});
    assert.deepEqual(c.mid, reversed.mid);
    assert.equal(c.full.includes("A"), bend !== 0);
    if (bend) {
      assert(drawingAnchors(m).some((q) => q.x === 63 && q.y === bend));
      assert(Math.abs(c.front.x - reversed.rear.x) < 1e-5);
      if (Math.abs(bend) === 63) assert(Math.abs(c.front.x - 126) < 0.01);
    }
    const svg = await renderSVG(compileFigure(validate(m)));
    assert.match(svg, /stroke-dasharray="3[, ]4"/);
    assert.equal(svg.match(/fill="#123456"/g)?.length, 2);
  }
});
test("a repeated stroke can bind to two different points of a track", () => {
  const track = draftIncline(25, 65, 181, 112, 21, 1.1);
  const entry = drawGuide("spring", 25, 65, 181, 112).guides![0];
  const {next} = measureIncline(track, "knot:0", "knot:1", entry, 17);
  const split = splitIncline(next, 0);
  split.knots[2].x += 40;
  const {a, b, guide} = inclineLayout(split).guides[0];
  assert.equal(guide.to, "knot:2");
  assert(!("baseline" in guide));
  assert.equal(guideStroke(guide, a, b, 21).len, Math.hypot(221, 112));
  compileFigure(validate(split));
});
