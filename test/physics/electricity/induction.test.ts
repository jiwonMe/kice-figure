import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../../src/index.js";
import {
  makeInductionLoop,
  repeatPosition,
  changeLoopKind,
  convertLoop,
  resizeLoop,
  inductionSheet,
  removeInductionPart,
} from "../../../src/physics/electricity/induction-edit.js";
import {inductionLayout} from "../../../src/physics/electricity/induction-geometry.js";
import type {InductionLoopMark} from "../../../src/physics/electricity/induction-types.js";
import type {DiagramPoint} from "../../../src/graphics/diagram-types.js";

const near = (a: DiagramPoint, b: DiagramPoint) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-6);

test("the opposite edge stays fixed and velocity stays attached when resizing a rotated frame", () => {
  const m = makeInductionLoop(100, 100);
  m.positions[0].angle = 34;
  const original = inductionLayout(m).positions;
  const next = resizeLoop(m, 0, "right", 30, -5, true);
  const [a, b] = inductionLayout(next).positions;
  near(a.site({edge: "left"}), original[0].site({edge: "left"}));
  near(a.marker!, a.site({edge: "right"}));
  near(a.marker!, a.velocity!.anchor);
  near(b.center, original[1].center);
  const {shape: s} = next;
  assert.ok(s.kind === "frame");
  assert.ok(s.width > 117);
  assert.equal(b.dimension("top").length, s.width);
  assert.ok(Math.abs(s.width / s.height - 117 / 99) < 1e-8);
  assert.ok(m.shape.kind === "frame" && m.shape.width === 117);
});
test("notch and sector locations can be picked, including after changing to a different profile", async () => {
  const m: InductionLoopMark = {
    type: "inductionLoop",
    x: 120,
    y: 180,
    shape: {kind: "frame", width: 70, height: 90, notch: {top: 0.3, bottom: 0.62, depth: 0.72}},
    positions: [
      {
        id: "q",
        x: 20,
        y: 48,
        angle: 120,
        marker: {edge: "inset", at: 0.312},
        velocity: {site: {edge: "stepBottom"}, angle: 35, length: 48},
      },
    ],
  };
  const segment = convertLoop(m, {kind: "sector", radius: 55, sweep: 112, returnRadius: 43});
  for (const next of [m, segment, changeLoopKind(segment, "ring"), changeLoopKind(segment, "frame")]) {
    const {nearest, site, edges} = inductionLayout(next).positions[0];
    for (const edge of edges)
      for (const t of [0.1, 0.32, 0.56, 0.85]) {
        const p = edge.point(t);
        near(p, site(nearest(p, false)));
      }
    const spec = {figureVersion: 1 as const, marks: [next]};
    assertFigureSchema(spec);
    assert.doesNotMatch(await renderSVG(compileFigure(spec)), /NaN|Infinity|<image/);
  }
  assert.throws(() => inductionLayout({...m, shape: {kind: "frame", width: 48, height: 72}}), /Unknown/);
  assert.throws(
    () =>
      inductionLayout({...m, shape: {kind: "frame", width: 60, height: 80, notch: {top: 0.7, bottom: 0.2, depth: 1}}}),
    /notch/,
  );
});
test("position changes preserve all dependent properties and keep the last instance", () => {
  const m = makeInductionLoop(0, 0),
    {key, next} = repeatPosition(m, 0);
  assert.equal(next.positions.length, 3);
  assert.equal(next.positions[2].dimensions, undefined);
  assert.deepEqual(removeInductionPart(next, key), m);
  const p = removeInductionPart(m, "positions:P2");
  assert.equal(removeInductionPart(p, "positions:P1"), p);
  assert.deepEqual(inductionSheet(m, ["marks", 0]).write({row: 1, col: 1}, [["4", "6", "8"]])[0][1], [
    m.positions[0],
    {...m.positions[1], x: 4, y: 6, angle: 8},
  ]);
  assert.throws(() => inductionLayout({...m, coreWidth: 5}), /core/);
  assert.throws(() => inductionLayout({...m, positions: [m.positions[0], m.positions[0]]}), /Duplicate/);
});
