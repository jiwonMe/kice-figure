import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {guideStroke} from "../../src/drawing/guide-geometry.js";
import {drawGuide} from "../../src/drawing/guide-edit.js";
import {
  addIncline,
  priorInclineBody,
  moveInclineBody,
  resizeInclineBody,
  draftIncline,
  measureIncline,
  splitIncline,
} from "../../src/physics/mechanics/incline-edit.js";
import {inclineLayout} from "../../src/physics/mechanics/incline-geometry.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";

const validate = (...marks: unknown[]) =>
  assertFigureSchema({figureVersion: 1, page: {width: 520, height: 365}, marks});
test("standalone boxes and callouts use the chosen stroke width in the exported figure", async () => {
  for (const tool of ["callout", "textBox"] as const) {
    const m = drawGuide(tool, 35, 40, 270, 80);
    m.strokeWidth = 3.25;
    const svg = await renderSVG(compileFigure(validate(m)));
    assert.match(svg, /stroke-width="3\.25"/);
  }
});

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
  split.guides![0].normalOffset = 14;
  const shifted = inclineLayout(split).guides[0];
  assert(Math.abs(guideStroke(guide, a, b, 21).across(shifted.a.x - a.x, shifted.a.y - a.y) - 14) < 1e-6);
  assert(Math.abs(shifted.b.x - shifted.a.x - 221) < 1e-6);
  compileFigure(validate(split));
});

test("the chosen contact corner stays on its station across resizing, sliding and making dashed copies", () => {
  const m = addIncline(draftIncline(12, 230, 374, -126, 20, 1.2), "block", 0.4).next;
  for (const contact of ["left", "right"] as const) {
    const b = m.bodies![0];
    b.contact = contact;
    for (const width of [24, 42]) {
      b.width = width;
      const at = inclineLayout(m).bodies[0];
      const corner = at.corners[contact === "left" ? 3 : 2];
      assert(Math.hypot(corner.x - at.attached!.a.x, corner.y - at.attached!.a.y) < 1e-6);
    }
    const moved = moveInclineBody(m, 0, 37.4, -12.6);
    assert(Math.abs(Number(moved.at) - 0.5) < 1e-5);
    const ghost = priorInclineBody(m, "A", 0.8, {x: 0, y: 0}).next;
    assert.equal(ghost.bodies![1].contact, contact);
    compileFigure(validate(ghost));
  }
});

test("track edge caps can meet the ground and box resizing only changes the other side with Shift", () => {
  const m = addIncline(draftIncline(30, 90, 120, 90, 21, 1), "block", 0.5).next;
  const block = m.bodies![0];
  const q = resizeInclineBody(block, "width", block.width * 1.5);
  assert.equal(q.height, block.height ?? block.width);
  const s = resizeInclineBody(q, "height", q.height! * 2, true);
  assert(Math.abs(s.width - 2 * q.width) < 1e-7);
  for (const [from, to] of [
    [0, 1],
    [1, 0],
  ]) {
    m.bands = [
      {
        from,
        to,
        thickness: 11,
        ...(from
          ? {startEdge: "horizontal" as const, endEdge: "vertical" as const}
          : {startEdge: "vertical" as const, endEdge: "horizontal" as const}),
      },
    ];
    const path = inclineLayout(m).bands[0].d;
    const coords = path
      .slice(1, -1)
      .split("L")
      .map((s) => s.split(",").map(Number));
    assert(Math.abs(coords[0][0] - coords[3][0]) < 1e-6);
    assert(Math.abs(coords[1][1] - coords[2][1]) < 1e-6);
    compileFigure(validate(m));
  }
});
