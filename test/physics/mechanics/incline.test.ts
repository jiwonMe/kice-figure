import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../../src/index.js";
import {
  makeIncline,
  measureIncline,
  priorInclineBody,
  toggleInclineCut,
  splitIncline,
  extendIncline,
  removeInclinePart,
  addIncline,
  draftIncline,
  bindIncline,
  moveInclineBody,
  joinIncline,
} from "../../../src/physics/mechanics/incline-edit.js";
import {inclineLayout, tangentSpan} from "../../../src/physics/mechanics/incline-geometry.js";
import {drawingAnchors} from "../../../src/workspace/drawing-anchors.js";
import {distance} from "../../../src/graphics/routed-path.js";
import {delta, dot} from "../../../src/graphics/geometry-clip.js";
const validate = (m: unknown) => compileFigure(assertFigureSchema({figureVersion: 1, marks: [m]}));
test("common tangents touch both rims and stay normal to the radius even when a belt crosses", () => {
  const a = {x: 5, y: 73},
    b = {x: 135, y: 15};
  for (const r of [0, 15, -15])
    for (const s of [0, 25, -25]) {
      const span = tangentSpan(a, r, b, s);
      const d = delta(span.b, span.a);
      assert(Math.abs(dot(d, delta(span.a, a))) < 1e-8);
      assert(Math.abs(dot(d, delta(span.b, b))) < 1e-8);
      assert(Math.abs(distance(span.a, a) - Math.abs(r)) < 1e-8);
      assert(Math.abs(distance(span.b, b) - Math.abs(s)) < 1e-8);
    }
  assert.deepEqual(tangentSpan(a, 10, a, -10), {a, b: a});
});
test("splitting a curved grade preserves the positions and angles of all attached marks", async () => {
  const m = makeIncline(280, 140);
  m.knots[0].out = {x: 95, y: 0};
  m.knots[1].in = {x: -65, y: 0};
  m.bands = [{from: 0.37, to: 0.81, thickness: 12}];
  m.stations = [{at: 0.72, radius: 3}];
  const a = inclineLayout(m);
  const next = splitIncline(m, 0, 0.4),
    after = inclineLayout(next);
  for (const [i, t] of a.bodies.entries()) {
    const b = after.bodies[i];
    assert(distance(t.center, b.center) < 1e-6);
    assert(Math.abs(t.angle - b.angle) < 1e-5);
  }
  assert(distance(a.stations[0].a, after.stations[0].a) < 1e-6);
  assert(distance(a.bands[0].b.a, after.bands[0].b.a) < 1e-6);
  assert.equal(next.wheels![0].at, 2);
  const svg = await renderSVG(validate(next));
  assert(!/NaN|Infinity/.test(svg));
  assert.equal(m.knots.length, 3);
});
test("wheel and mass removal release suspended loads and remove dangling ropes", () => {
  const m = makeIncline(240, 130, 0.78);
  const old = inclineLayout(m);
  const n = removeInclinePart(m, "wheels:P1");
  assert.equal(n.wheels!.length, 0);
  assert.deepEqual(n.cords![0].via, []);
  assert.deepEqual(n.bodies![2].at, old.body("C").center);
  const q = removeInclinePart(n, "bodies:B");
  assert.equal(q.cords!.length, 0);
  validate(q);
  assert.throws(() => inclineLayout({...m, wheels: []}), /존재하지/);
  assert.throws(() => inclineLayout({...m, knots: m.knots.slice(0, 1)}), /두 점/);
  assert.throws(() => inclineLayout({...m, stations: [{at: 7}]}), /경로 밖/);
});
test("dragging slides bodies along a surface, detaches them on request, and changes only the length of a suspension", () => {
  const m = draftIncline(300, 20, -240, 120, 18, 1.2);
  assert.deepEqual([m.x, m.y, m.knots[1].x], [60, 140, 240]);
  let q = addIncline(m, "block", 0.25).next;
  q = addIncline(q, "wheel", 1).next;
  q = addIncline(q, "load", 1).next;
  q = joinIncline(q, "A", "B", [{wheel: "P1"}]).next;
  const a = moveInclineBody(q, 0, 60, -30);
  assert.equal(a.at, 0.5);
  const f = moveInclineBody(q, 0, 60, -30, true);
  assert.equal(typeof f.at, "object");
  const h = moveInclineBody(q, 1, 20, 21);
  assert(typeof h.at === "object" && "length" in h.at);
  assert.equal(h.at.length, 18 * 3.3 + 21);
  const bound = bindIncline(q, 0, "left", "P1");
  assert.equal(typeof bound.at, "object");
  const old = inclineLayout(q);
  const long = extendIncline(q, {x: -60, y: 20}, true);
  assert.deepEqual(inclineLayout(long).bodies[0].center, old.bodies[0].center);
  const shortened = removeInclinePart(long, "knots:1");
  assert.equal(shortened.knots.length, 2);
  validate(shortened);
});

test("cut and reconnect the chosen segment while both terminals stay attached", async () => {
  const m = makeIncline(298, 213);
  const c = m.cords![0];
  m.cords![0] = toggleInclineCut(c, 1);
  const layout = inclineLayout(m);
  const [first, last] = layout.cords[0].paths;
  assert(!first.cut);
  assert(last.cut && last.d.includes("C"));
  assert(Math.abs(distance(last.a, last.cut.start) / last.length - 0.36) < 1e-4);
  const svg = await renderSVG(validate(m));
  assert(!svg.includes("NaN"));
  const short = removeInclinePart(m, "wheels:P1");
  assert.equal(short.cords![0].cut!.segment, 0);
  validate(short);
  assert.deepEqual(toggleInclineCut(m.cords![0]), c);
  m.cords![0].cut!.end = 0.1;
  assert.throws(() => inclineLayout(m), /순서/);
});
test("dashed position copies reuse geometry without extra letters, arrows or suspension lines", () => {
  const m = makeIncline(210, 130);
  const a = priorInclineBody(m, "A", 0.38, {x: 22, y: 15});
  assert.equal(a.key, "bodies:A1");
  const b = a.next.bodies.at(-1)!;
  assert.deepEqual([b.at, b.label, b.caption, b.arrow, b.fill], [0.38, undefined, undefined, undefined, "none"]);
  const c = priorInclineBody(a.next, "C", 1, {x: 23, y: 35}).next;
  const part = inclineLayout(c).body("C1");
  assert.equal(part.hang!.pulley, "P1");
  assert.equal(part.q.hideThread, true);
  assert(Math.abs(part.center.y - 35) < 1e-5);
  assert.equal(m.bodies!.length, 3);
  validate(c);
});

test("a cord follows the selected pulley groove through a resize", () => {
  const m = makeIncline(300, 180);
  const w = m.wheels![0];
  w.groove = 0.8;
  for (const radius of [17, 24]) {
    w.radius = radius;
    const a = inclineLayout(m);
    const {center, contactRadius} = a.wheels[0];
    assert.equal(contactRadius, radius * 0.8);
    const rope = a.cords[0].paths;
    assert(Math.abs(distance(rope[0].b, center) - radius * 0.8) < 1e-6);
    assert(Math.abs(rope[1].a.x - a.body("C").center.x) < 1e-6);
    validate(m);
  }
  w.groove = 2;
  assert.throws(() => validate(m));
});

test("drawing between magnet points creates a local measurement that survives edits, splits and removals", () => {
  let m = draftIncline(95, 217, 244, -135, 17, 1.1);
  for (const at of [0.18, 0.5, 0.7]) m = addIncline(m, "dot", at).next;
  const guide = {kind: "dimension", from: {x: 0, y: 0}, to: {x: 123, y: -52}, axis: "aligned", baseline: 26} as const;
  const {key, next} = measureIncline(m, "station:0", "station:2", guide, 23);
  assert.equal(key, "guides:0");
  assert(!m.guides);
  assert.equal(next.guides[0].fontSize, 23);
  const a = inclineLayout(next).guides[0];
  assert.deepEqual(
    a.a,
    drawingAnchors(next)
      .filter((q) => q.key === "station:0")
      .map(({x, y}) => ({x, y}))[0],
  );
  next.stations![2].at = 0.91;
  const b = inclineLayout(next).guides[0];
  assert.notDeepEqual(a.b, b.b);
  const more = measureIncline(next, "knot:0", "knot:1", {...guide, axis: "y", baseline: -22}, 19).next;
  const split = splitIncline(more, 0);
  assert.equal(split.guides![1].to, "knot:2");
  assert.equal(split.guides![1].baseline, -22);
  const drop = removeInclinePart(split, "stations:0");
  assert.equal(drop.guides![0].to, "station:1");
  assert(typeof drop.guides![0].from === "object");
  assert(distance(inclineLayout(drop).guides[0].a, a.a) < 1e-5);
  validate(drop);
  assert.throws(() => inclineLayout({...m, guides: [{...guide, from: "body:unknown"}]}), /존재하지/);
});
test("linked endpoints become fixed points at their last valid position when an attached body disappears", () => {
  let m = makeIncline(200, 180);
  const g = {kind: "dimension", from: {x: 0, y: 0}, to: {x: 70, y: 0}, axis: "x", baseline: 25} as const;
  m = measureIncline(m, "foot:B", "wheel:P1", g, 22).next;
  const {a, b} = inclineLayout(m).guides.at(-1)!;
  assert.equal(m.guides!.at(-1)?.baseline, a.y + 25);
  const n = removeInclinePart(removeInclinePart(m, "bodies:B"), "wheels:P1");
  const last = n.guides!.at(-1)!;
  assert.deepEqual(last.from, a);
  assert.deepEqual(last.to, b);
  validate(n);
});
