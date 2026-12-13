import test from "node:test";
import assert from "node:assert/strict";
import {compileFigure, renderSVG} from "../../../src/index.js";
import {trajectoryArc, trajectoryLayout, snapTime, sweepFromBend} from "../../../src/physics/mechanics/trajectory-geometry.js";
import {
  draftTrajectory,
  continueTrajectory,
  applyPointStyle,
  makeTrajectory,
  sampleTimes,
  addArc,
  addTimePoint,
  moveArcEndpoint,
  removeTrajectoryPart,
  trajectorySheet,
  setArcMode,
} from "../../../src/physics/mechanics/trajectory-edit.js";
import type {TrajectoryMark} from "../../../src/physics/mechanics/trajectory-types.js";
const curve = () => draftTrajectory(70, 243, 320, -50, 23, 1.15);
test("quadratic path passes through its midpoint with constant second differences and a horizontal tangent at the peak", () => {
  const {
    curves: [c],
  } = trajectoryLayout(curve());
  assert.deepEqual(c.at(0.5), c.middle);
  assert.deepEqual(c.at(1), c.b);
  assert(Math.abs(c.angle(c.peak)) < 1e-8);
  const v = c.at(0.25),
    u = c.at(0.75);
  assert(Math.abs(c.a.y - 2 * v.y + c.middle.y - (c.middle.y - 2 * u.y + c.b.y)) < 1e-9);
  assert.equal(snapTime(c, c.at(c.peak), 1), "peak");
  assert.equal(snapTime(c, c.at(0.422), 1, false, true), 0.422);
  for (const mode of ["levelStart", "levelEnd"] as const)
    assert(Math.abs(trajectoryArc({...c.arc, mode}).angle(mode === "levelStart" ? 0 : 1)) < 1e-8);
});
test("dragging a point follows the nearest branch, including sideways and reversed paths", () => {
  const a = curve().arcs[0];
  for (const opts of [
    {sway: 210, rise: -5},
    {sway: -80, rise: 251},
    {start: a.end, end: a.start},
    {end: {x: 0, y: 86}, sway: 68},
  ]) {
    const c = trajectoryArc({...a, ...opts});
    for (const t of [0.001, 0.08, 0.36, 0.68, 0.81, 0.999]) assert(Math.abs(c.closest(c.at(t)).t - t) < 1e-5);
  }
});
test("shared endpoints, vectors and apex labels follow reshaping and can be detached", () => {
  const m = makeTrajectory(250, 200),
    a = m.arcs[0];
  const {key, mark} = addArc(m, {...a, start: a.end, end: {x: 420, y: 84}, rise: 53, mode: "levelStart"});
  const next = moveArcEndpoint(mark, 0, "end", {x: 240, y: 90});
  assert.deepEqual(next.arcs[0].end, next.arcs[1].start);
  const {points} = trajectoryLayout(next);
  assert.equal(points[1].time, points[1].curve.peak);
  assert.equal(points[0].arrow!.angle, points[0].curve.angle(0));
  assert.deepEqual(moveArcEndpoint(mark, 0, "end", {x: 91, y: 5}, true).arcs[1], mark.arcs[1]);
  const aug = addTimePoint(next, next.arcs[1].id, 0.3, "vector", true);
  assert(aug.mark.points[3].vector!.length < 0);
  assert.deepEqual(removeTrajectoryPart(aug.mark, key).points, mark.points);
});
test("equal time samples do not overwrite a named position and a pasted grid stays atomic", () => {
  const m = curve();
  const n = addTimePoint(m, "A", 0.25, "ball");
  const r = sampleTimes(n.mark, "A", 4);
  assert.equal(r.points.length, 5);
  assert.equal(r.points[0].kind, "ball");
  const grid = trajectorySheet(r, ["marks", 0]);
  assert.throws(() =>
    grid.write({row: 0, col: 0}, [
      ["A", "33"],
      ["A", "102"],
    ]),
  );
  assert.equal(r.points[0].at, 0.25);
  const result = grid.write({row: 0, col: 0}, [["A", "최고점", "P", "-21", "v_1"]])[0][1] as TrajectoryMark;
  assert.equal(result.points![0].at, "peak");
  assert.equal(result.points![0].vector!.label!.text, "v_1");
});
test("a trajectory compiles to native vector marks, including the previous position and tangent arrow", async () => {
  const m = makeTrajectory(225, 112);
  const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 470, height: 240}, marks: [m]}));
  assert.match(svg, /stroke-dasharray/);
  assert(!svg.includes("<image"));
});

test("endpoint tangent constraints recompute after a drag, then release without a shape change", () => {
  const start = {x: 123, y: 91},
    end = {x: -36, y: 154};
  for (const mode of ["levelToVertical", "verticalToLevel", "verticalStart", "verticalEnd"] as const) {
    const orig = setArcMode(curve().arcs[0], mode),
      arc = {...orig, start, end};
    const c = trajectoryArc(arc);
    if (mode === "verticalStart" || mode === "verticalToLevel") assert.equal(c.tangent(0).x, 0);
    if (mode === "verticalEnd" || mode === "levelToVertical") assert.equal(c.tangent(1).x, 0);
    if (mode === "levelToVertical") assert.equal(c.tangent(0).y, 0);
    if (mode === "verticalToLevel") assert.equal(c.tangent(1).y, 0);
    assert.equal(trajectoryArc(setArcMode(arc, "free")).path, c.path);
  }
});

test("tangent heads are centred on the path and do not replace a body at the same time", async () => {
  const orig = addTimePoint(curve(), "A", 0.25, "ball").mark;
  const mark = addTimePoint(orig, "A", 0.25, "direction", true).mark;
  assert.equal(mark.points?.[0].kind, "ball");
  const {heading, phi, anchor, radius} = trajectoryLayout(mark).points[1];
  assert(heading);
  assert.equal(heading.angle, phi + 180);
  assert(Math.abs((heading.tip.x + heading.start.x) / 2 - anchor.x) < 1e-7);
  assert(Math.abs((heading.tip.y + heading.start.y) / 2 - anchor.y) < 1e-7);
  assert(Math.abs(Math.hypot(heading.tip.y - heading.start.y, heading.tip.x - heading.start.x) - 2 * radius) < 1e-7);
  mark.arcs[0] = setArcMode(mark.arcs[0], "levelToVertical");
  const changed = trajectoryLayout(mark).points[1];
  assert.notEqual(changed.heading?.angle, heading.angle);
  const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 500, height: 400}, marks: [mark]}));
  assert.doesNotMatch(svg, /NaN|Infinity/);
});

test("signed circular sweeps interpolate on the true circle and keep tangent speeds perpendicular", async () => {
  const m = draftTrajectory(43, 196, 180, 102, 18, 1.1);
  const arc = setArcMode(m.arcs[0], "circular");
  for (const sweep of [30, -90, 180, -180, 305, -275, 359, -359]) {
    const c = trajectoryArc({...arc, sweep});
    const {center, radius} = c.circle!;
    assert.match(c.path, /A/);
    assert.deepEqual(c.at(0), arc.start);
    assert.deepEqual(c.at(1), arc.end);
    for (let i = 0; i <= 30; i++) {
      const t = i / 30,
        p = c.at(t),
        v = c.tangent(t);
      assert(Math.abs(Math.hypot(p.x - center.x, p.y - center.y) - radius) < 1e-7);
      assert(Math.abs((p.x - center.x) * v.x + (p.y - center.y) * v.y) < 1e-5);
      assert(p.y + 1e-7 >= c.at(c.peak).y);
    }
    assert(Math.abs(c.closest(c.at(0.447)).t - 0.447) < 1e-6);
    assert.equal(sweepFromBend(c.a, c.b, c.bend), sweep);
    const q = trajectoryArc(setArcMode(c.arc, "free"));
    assert(Math.abs(c.middle.x - q.middle.x) < 1e-6 && Math.abs(c.middle.y - q.middle.y) < 1e-6);
  }
  m.arcs = [
    {...arc, sweep: -180},
    {...arc, id: "turn", sweep: -180, start: arc.end, end: arc.start},
  ];
  const [a, b] = trajectoryLayout(moveArcEndpoint(m, 0, "end", {x: 333, y: 111})).curves;
  assert.deepEqual(a.a, b.b);
  assert.deepEqual(a.b, b.a);
  assert(Math.abs(a.circle!.center.y - b.circle!.center.y) < 1e-6);
  const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 520, height: 390}, marks: [m]}));
  assert.doesNotMatch(svg, /NaN|Infinity/);
});

test("a circular arc may be pulled through zero or collapsed without producing invalid geometry", () => {
  const arc = setArcMode(curve().arcs[0], "circular");
  for (const q of [
    {...arc, sweep: 0},
    {...arc, start: arc.end},
  ]) {
    const c = trajectoryArc(q);
    assert.equal(c.circle, undefined);
    assert(Number.isFinite(c.angle(0)));
    assert.equal(c.middle.x, (q.start.x + q.end.x) / 2);
    assert.doesNotMatch(c.path, /NaN|Infinity/);
  }
});

test("a rolling body touches the trajectory even when its radius, slope, time and speed change", async () => {
  const m = curve();
  m.points = [{arc: "A", at: 0.44, kind: "ball", radius: 8, contact: {angle: 90, dot: 2}, vector: {length: 26}}];
  const q = trajectoryLayout(m).points[0];
  assert.equal(q.pin.x, q.anchor.x);
  assert.equal(q.pin.y, q.anchor.y + 8);
  m.points[0].radius = 54;
  m.points[0].at = 0.55;
  m.points[0].contact!.angle = 120;
  const s = trajectoryLayout(m).points[0];
  assert.equal(s.pin.x, s.curve.at(0.55).x);
  assert(Math.abs(s.pin.x - s.anchor.x - 27) < 1e-7);
  assert(Math.abs(Math.hypot(s.pin.x - s.anchor.x, s.pin.y - s.anchor.y) - 54) < 1e-7);
  assert.equal(s.arrow?.angle, s.curve.angle(0.55));
  const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 520, height: 390}, marks: [m]}));
  assert.doesNotMatch(svg, /NaN|Infinity/);
});

test("a marked rim or a rolling ball stays normal to the local tangent on both curved and circular paths", async () => {
  const m = curve();
  for (const mode of ["free", "circular"] as const) {
    Object.assign(m.arcs[0], {mode, sweep: -235});
    for (const at of [0, 0.25, 0.6, 1]) {
      m.points = [false, true].map((rim) => ({
        at,
        arc: "A",
        kind: "outline",
        radius: 10,
        contact: {rim, angle: rim ? -90 : 90, relative: true, dot: 2},
      }));
      const positions = trajectoryLayout(m).points;
      for (const {pin, anchor, foot, phi, p} of positions) {
        assert.deepEqual(pin, p.contact!.rim ? anchor : foot);
        const dx = foot.x - anchor.x,
          dy = foot.y - anchor.y,
          r = (phi * Math.PI) / 180;
        assert(Math.abs(Math.hypot(dx, dy) - 10) < 1e-7);
        assert(Math.abs(dx * Math.cos(r) - dy * Math.sin(r)) < 1e-7);
        assert(Math.abs(dx * Math.sin(r) + dy * Math.cos(r) - 10) < 1e-7);
      }
    }
  }
  await renderSVG(compileFigure({figureVersion: 1, page: {width: 600, height: 500}, marks: [m]}));
});

test("distance samples follow the length of a bent path even with a stall, overhang or constant speed", () => {
  for (const spec of [
    {sway: 117, rise: 192},
    {sway: -209, rise: -42},
    {sway: 160, rise: 25, end: {x: 320, y: -50}},
    {sway: 12, rise: -30, end: {x: 0, y: 0}},
    {sway: 0, rise: 0, end: {x: 0, y: 0}},
    {mode: "circular" as const, sweep: -280},
    {mode: "straight" as const},
  ]) {
    const m = curve();
    Object.assign(m.arcs[0], spec);
    const a = trajectoryArc(m.arcs[0]);
    const positions = sampleTimes(m, "A", 7, "outline", "distance").points;
    const distances = positions.slice(1).map(({at}, i) => {
      const lo = Number(positions[i].at),
        hi = Number(at);
      let last = a.at(lo),
        d = 0;
      for (let j = 1; j <= 480; j++) {
        const q = a.at(lo + ((hi - lo) * j) / 480);
        d += Math.hypot(q.x - last.x, q.y - last.y);
        last = q;
      }
      return d;
    });
    assert(Math.max(...distances) - Math.min(...distances) < 0.003, JSON.stringify(distances));
    assert.equal(positions[0].at, 0);
    assert.equal(positions.at(-1)!.at, 1);
  }
});
test("a path extension shares its endpoint and ink and one placed body across the joint", () => {
  const m = curve();
  const a = m.arcs[0];
  Object.assign(a, {stroke: "#263337", strokeWidth: 2.5, line: "solid"});
  const next = continueTrajectory(m, a, a.end, {x: 320, y: 120}, "circular", true);
  assert.equal(next.sweep, 90);
  assert.equal(next.stroke, a.stroke);
  assert.equal(next.strokeWidth, 2.5);
  const joined = addArc(m, next).mark;
  const v = sampleTimes(joined, "A", 2, "outline");
  Object.assign(v.points[2], {radius: 5, strokeWidth: 1.1, center: 2, vector: {length: 33}, label: {text: "P"}});
  const w = sampleTimes(v, joined.arcs[1].id, 4, "outline");
  assert.equal(w.points.length, 7);
  assert.equal(w.points[3].at, 0.25);
  assert.equal(w.points[3].radius, 5);
  assert(!w.points[3].label && !w.points[3].vector);
  const marked = addTimePoint(w, "A", 0.5, "direction").mark;
  const common = applyPointStyle(marked, 2);
  assert.equal(common.points![0].center, 2);
  assert.equal(common.points!.at(-1)!.radius, undefined);
  assert.equal(common.points![2].label!.text, "P");
  assert.equal(v.points[0].center, undefined);
});
