import test from "node:test";
import assert from "node:assert/strict";
import {compileFigure, renderSVG} from "../../src/index.js";
import {compose} from "../../src/authoring/compose.js";
import {collisionResult} from "../../src/authoring/science/collision.js";
import {benchLayout} from "../../src/physics/waves/bench-geometry.js";
import {motionLayout} from "../../src/physics/mechanics/motion-geometry.js";
import {signalLayout} from "../../src/charts/signal-geometry.js";
import {swingPoint} from "../../src/physics/mechanics/pendulum-geometry.js";

const composeOne = (tool: string, args: object) => compose({panels: [{tool, args}]}).doc.marks![0];
const near = (v: number, w: number) => assert(Math.abs(v - w) < 1e-6, v + " vs " + w);
test("shared motion axes keep units, baselines and intervals across captions, with independent opt out", () => {
  const first = {
    tool: "motion",
    args: {
      data: [
        [0, 0],
        [2, 4],
        [4, -3],
      ],
    },
  };
  const next = {
    tool: "motion",
    args: {
      data: [
        [0, 2],
        [1, 3],
        [12, 0],
      ],
    },
  };
  const other = {tool: "motion", args: {...next.args, shared: false}};
  const [a, b, c] = compose({panels: [first, next, other]}).doc.marks!;
  assert(a.type === "signalPlot" && b.type === "signalPlot" && c.type === "signalPlot");
  assert.equal(a.xAxis.unit, b.xAxis.unit);
  assert.equal(a.yAxis.unit, b.yAxis.unit);
  assert.equal(a.y, b.y);
  assert.notEqual(a.yAxis.unit, c.yAxis.unit);
  assert.throws(
    () =>
      composeOne("motion", {
        data: [
          [0, 0],
          [1, 0.0000001],
        ],
      }),
    /단위/,
  );
});

test("a question can keep a lens construction live without printing the solution", async () => {
  const m = composeOne("thinLens", {distance: 20, focal: 10});
  assert(m.type === "opticalBench" && m.construction);
  assert.equal(m.parts.length, 2);
  assert.equal(m.construction.showImage, false);
  assert.equal(m.construction.showRays, false);
  m.construction.imageLabel = {text: "SolutionHere"};
  const draw = () => renderSVG(compileFigure({figureVersion: 1, marks: [m]}));
  const s = await draw();
  assert(!s.includes("SolutionHere"));
  const a = benchLayout(m).construction!;
  m.parts[0].at += 8;
  const b = benchLayout(m).construction!;
  near(b.left.x - a.left.x, 8);
  m.construction.showImage = true;
  assert.match(await draw(), /SolutionHere/);
  for (const [profile, distance, status] of [
    ["convex", 10, "infinity"],
    ["concave", 8, "virtual"],
    ["convex", 25, "real"],
    ["convex", 7, "virtual"],
  ] as const) {
    const item = composeOne("thinLens", {profile, distance, focal: 10, view: "rays"});
    assert(item.type === "opticalBench");
    const c = benchLayout(item).construction!;
    assert.equal(c.status, status);
    assert(status === "infinity" ? !c.image : c.visible);
  }
});

test("a pendulum keeps the length fixed and takes its height from endpoints", () => {
  const m = composeOne("swing", {angle: 36, at: "center", arrow: true});
  assert(m.type === "pendulum");
  assert.deepEqual(
    m.positions.map((q) => q.ghost),
    [true, false, true],
  );
  const [a, b, c] = m.positions.map((s) => swingPoint(m.length, s.angle));
  near(a.y, c.y);
  near(b.y - a.y, m.length * (1 - Math.cos(Math.PI / 5)));
  assert.equal(m.heights?.[0]?.to, "center");
});
test("periodic points follow the phase and guides stay on the time scale", () => {
  const config = {period: 4, end: 10, amplitude: 2, crest: 1, points: [1, 4, 7], letters: ["P", "Q", "R"], shift: 0.5};
  const m = composeOne("wave", config);
  assert(m.type === "signalPlot");
  const layout = signalLayout(m);
  const [a, b] = layout.traces;
  near(a.points[0].knot.y, 2);
  near(a.points[1].knot.y, 0);
  near(a.points[2].knot.y, -2);
  near(b.wave!.value(1.5), 2);
  assert(a.points[2].knot.label!.dy! > 0);
  assert(m.series[0].kind === "wave");
  m.series[0].amplitude = 1;
  near(signalLayout(m).traces[0].points[0].knot.y, 1);
  const same = composeOne("wave", {...config, shift: 4});
  assert(same.type === "signalPlot");
  assert.equal(same.series.length, 1);
  assert.throws(() => composeOne("wave", {...config, points: [1, 2, 11]}), /범위 안/);
});
test("collision conserves momentum with a bounded restitution, attached bodies share one arrow and a hidden value leaks no direction", () => {
  for (const e of [0, 0.1, 0.5, 1]) {
    const [a, b] = collisionResult([2, 3], [2, -5], e);
    near(2 * a + 3 * b, -11);
    near(b - a, e * 7);
  }
  const initial = {masses: [1, 2], velocities: [3, 0], restitution: 0, hide: "none", display: "after"};
  const joined = composeOne("collision", initial);
  assert(joined.type === "motionTrack");
  const [a, b] = motionLayout(joined).positions;
  near(a.box.right, b.box.left);
  assert(!a.arrow && b.arrow);
  assert.equal(b.body.arrow!.label!.text, "1 m/s");
  const hidden = composeOne("collision", {...initial, hide: "left"});
  assert(hidden.type === "motionTrack");
  assert(hidden.bodies.every((q) => !q.arrow));
  const before = composeOne("collision", {...initial, display: "before", velocities: [2, -3]});
  assert(before.type === "motionTrack");
  const [left, right] = motionLayout(before).positions;
  assert(left.arrow!.tip.x + 30 < right.arrow!.tip.x);
  assert.throws(() => composeOne("collision", {...initial, velocities: [2, 3]}), /가까워/);
});
