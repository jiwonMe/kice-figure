import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {addStatePart, removeStatePart, stateSheet, splitProcess, validStateLinks} from "../../src/charts/state-edit.js";
import {stateLayout} from "../../src/charts/state-geometry.js";
import type {StatePathMark} from "../../src/charts/state-types.js";
import {directedCurve, bendProcess, reverseCurve, nearestCurveParameter} from "../../src/drawing/directed-curve.js";

const m: StatePathMark = {
  type: "statePath",
  x: 20,
  y: 210,
  xUnit: 64,
  yUnit: 40,
  xAxis: {length: 250, breakAt: 11},
  yAxis: {length: 190, title: {text: "압력"}},
  points: [
    {id: "A", x: 1, y: 2, label: {text: "A", dx: -10}, xGuide: {}},
    {id: "B", x: "A", y: 4},
    {id: "C", x: 3, y: "A"},
    {id: "D", x: "C", y: 1},
  ],
  paths: [
    {id: "ab", from: "A", to: "B"},
    {
      id: "bc",
      from: "B",
      to: "C",
      out: {x: 45, y: 46},
      in: {x: -50, y: -13},
      at: 0.4,
      labelAt: 0.78,
      label: {text: "단열"},
    },
  ],
  guides: [{from: {state: "A", axis: "x"}, to: "A"}],
};
const close = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, a + " ≠ " + b);

test("state axes resolve shared coordinates independently and reject cycles", async () => {
  const layout = stateLayout(m);
  assert.deepEqual(layout.points[1].p, {x: 64, y: -160});
  assert.deepEqual(layout.points[2].footY, {x: 0, y: -80});
  assert.deepEqual(
    validStateLinks(m, 0, "x").map((s) => s.id),
    ["C", "D"],
  );
  assert.deepEqual(
    validStateLinks(m, 0, "y").map((s) => s.id),
    ["B", "D"],
  );
  const bad = structuredClone(m);
  bad.points[0].x = "B";
  assert.throws(() => stateLayout(bad), /Circular/);
  bad.points[0].x = "Z";
  assert.throws(() => stateLayout(bad), /Unknown/);
  bad.points[0] = {...bad.points[1]};
  assert.throws(() => stateLayout(bad), /Duplicate/);
  assert.throws(() => stateLayout({...m, paths: [{id: "X", from: "C", to: "C"}]}), /distinct/);
  const spec = {figureVersion: 1 as const, marks: [m]};
  assertFigureSchema(spec);
  assert.throws(() => assertFigureSchema({...spec, marks: [{...m, xUnit: 0}]}));
  assert.throws(() => assertFigureSchema({...spec, marks: [{...m, paths: [{...m.paths[0], at: 2}]}]}));
  assert.doesNotMatch(await renderSVG(compileFigure(spec)), /<image|data-gizmo|NaN/);
});
test("curve reversal and closest-point dragging keep endpoints and label anchors", () => {
  const c = stateLayout(m).paths[1];
  const rev = directedCurve(reverseCurve(c.curve), c.b, c.a, 26);
  close(rev.pos.x, c.pos.x);
  close(rev.pos.y, c.pos.y);
  close(rev.label.x, c.label.x);
  close(rev.label.y, c.label.y);
  for (const t of [0.13, 0.34, 0.71, 0.83]) {
    const p = c.segment.at(t);
    close(nearestCurveParameter(c, p), t, 1e-5);
    const bent = directedCurve(bendProcess(c, t, 3, -7), c.a, c.b, 26);
    close(bent.segment.at(t).x, p.x + 3);
    close(bent.segment.at(t).y, p.y - 7);
    close(bent.segment.at(0).x, c.a.x);
    close(bent.segment.at(1).y, c.b.y);
  }
});
test("subdividing a process preserves the original locus, labels and shared axes", () => {
  const c = stateLayout(m).paths[1],
    t = 0.35;
  const {next, key} = splitProcess(m, 1, t);
  const {paths} = stateLayout(next);
  assert.equal(key, "points:E");
  assert.equal(next.paths.length, 3);
  close(paths[2].label.x, c.label.x);
  close(paths[2].label.y, c.label.y);
  for (let j = 0; j <= 50; j++) {
    const u = j / 50;
    const q = u < t ? paths[1].segment.at(u / t) : paths[2].segment.at((u - t) / (1 - t));
    close(q.x, c.segment.at(u).x);
    close(q.y, c.segment.at(u).y);
  }
  assert.equal(splitProcess(m, 0).next.points.at(-1)?.x, "A");
  assert.equal(m.paths.length, 2);
  const more = addStatePart(m, "points");
  assert.equal(more.next.points.length, 5);
  const withPath = addStatePart(more.next, "paths");
  assert.equal(withPath.next.paths[2].from, "E");
  assert.equal(addStatePart(m, "guides").next.guides?.length, 2);
});
test("deleting a state freezes orphaned guides and keeps independent links intact", () => {
  const result = removeStatePart(m, "points:A");
  assert.deepEqual(result.paths, [m.paths[1]]);
  assert.equal(result.points[0].x, 1);
  assert.equal(result.points[1].y, 2);
  assert.equal(result.points[2].x, "C");
  assert.deepEqual(result.guides, [{from: {x: 64, y: 0}, to: {x: 64, y: -80}}]);
  stateLayout(result);
  assert.equal(m.points.length, 4);
});
test("shared coordinates accept atomic pastes through any dependent and reject conflicts", () => {
  const sheet = stateSheet(m, ["marks", 2]);
  const [[path, points]] = sheet.write({row: 0, col: 1}, [
    ["기체", "1", "2"],
    ["B", "1.2", "3.8"],
  ]);
  assert.deepEqual(path, ["marks", 2, "points"]);
  const p = points as StatePathMark["points"];
  assert.equal(p[0].x, 1.2);
  assert.equal(p[1].x, "A");
  assert.equal(p[1].y, 3.8);
  assert.equal(p[0].label?.dx, -10);
  assert.throws(() => sheet.write({row: 0, col: 2}, [["3"], ["4"]]), /C2/);
  assert.throws(() => sheet.write({row: 2, col: 4}, [["-1"]]), /E3/);
  assert.throws(() => sheet.write({row: 2, col: 1}, [["x", "?"]]), /C3/);
  assert.equal(m.points[0].x, 1);
});
