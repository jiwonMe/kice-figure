import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {
  addManometerPart,
  levelRange,
  manometerSheet,
  removeManometerPart,
  setTubeLevel,
} from "../../src/apparatus/manometer-edit.js";
import {manometerLayout, tubeDimensions} from "../../src/apparatus/manometer-geometry.js";
import type {ManometerMark, UTube} from "../../src/apparatus/manometer-types.js";
import {DiagramPainter} from "../../src/graphics/diagram.js";

const t: UTube = {
  id: "U",
  x: 42,
  y: 120,
  span: 60,
  bore: 12,
  left: {height: 93, level: 71.05, link: {flask: "A", valve: "tap"}},
  right: {height: 75, level: 48.95},
  coupled: true,
};
const scene: ManometerMark = {
  type: "manometer",
  x: 240,
  y: 100,
  tubes: [t],
  flasks: [
    {id: "A", x: -86, y: 138, kind: "bulb", width: 91, level: 0.35},
    {id: "B", x: 170, y: 124, kind: "round", width: 66},
  ],
  guides: [
    {from: {tube: "U", at: "left", dx: 5}, to: {tube: "U", at: "right"}, kind: "dimension", axis: "y"},
    {from: "A", to: "U"},
  ],
};

test("paired menisci conserve total height at both stops and independent arms stay independent", () => {
  assert.deepEqual(levelRange(t, "left"), {lo: 45, hi: 93});
  const low = setTubeLevel(t, "left", 0),
    high = setTubeLevel(low, "right", -50);
  assert.equal(low.left.level, 45);
  assert.equal(low.right.level, 75);
  assert.equal(high.right.level, 27);
  assert.equal(high.left.level, 93);
  const back = setTubeLevel(high, "right", 48.95);
  assert.deepEqual(back, t);
  const unlocked = setTubeLevel({...t, coupled: false}, "left", -10);
  assert.equal(unlocked.left.level, 0);
  assert.equal(unlocked.right.level, t.right.level);
  assert.throws(() => tubeDimensions({...t, bore: t.span}), /inner bend/);
  assert.throws(() => tubeDimensions({...t, drop: 6}), /inner bend/);
  assert.throws(() => tubeDimensions({...t, left: {...t.left, level: 93.01}}), /liquid/);
});

test("a sheet edit moves the peer atomically and rejects inconsistent pairs and impossible dimensions", () => {
  const s = manometerSheet(scene, ["marks", 2]);
  const [path, rows] = s.write({row: 0, col: 5}, [["56"]])[0];
  assert.deepEqual(path, ["marks", 2, "tubes"]);
  assert.deepEqual(rows, [setTubeLevel(t, "left", 56)]);
  assert.deepEqual(s.write({row: 0, col: 6}, [["74.9"]])[0][1], [setTubeLevel(t, "right", 74.9)]);
  assert.deepEqual(s.write({row: 0, col: 5}, [["55", "65"]])[0][1], [setTubeLevel(t, "left", 55)]);
  assert.throws(() => s.write({row: 0, col: 5}, [["56", "65"]]), /연동/);
  assert.throws(() => s.write({row: 0, col: 4}, [["62"]]), /간격/);
  assert.throws(() => s.write({row: 0, col: 5}, [["0"]]), /액면/);
  assert.equal(t.left.level, 71.05);
});

test("measures track the liquid, a removed flask detaches the tube and deleted anchors freeze", () => {
  const m = addManometerPart(scene, "bridges").next;
  const view = manometerLayout(m);
  assert.equal(view.bridges.length, 1);
  assert.equal(view.guides[0].a.x, 17);
  assert.equal(view.guides[0].b.y, 120 - 48.95);
  const next = addManometerPart(m, "membrane").next;
  assert.ok(next.tubes[1].membrane);
  assert.equal(next.tubes[1].left.link, undefined);
  const noFlask = removeManometerPart(next, "flasks:A");
  assert.equal(noFlask.tubes[0].left.link, undefined);
  assert.equal(noFlask.bridges?.length, 0);
  assert.deepEqual(noFlask.guides![1].from, view.guides[1].a);
  const removed = removeManometerPart(noFlask, "tubes:U");
  assert.deepEqual(manometerLayout(removed).guides[0].a, view.guides[0].a);
  assert.equal(removeManometerPart(m, "tubes:U"), m);
  assert.throws(() => manometerLayout({...m, tubes: [t, t]}), /Duplicate/);
  assert.throws(() => manometerLayout({...m, flasks: []}), /Unknown flask/);
  assert.throws(() => manometerLayout({...m, bridges: [{id: "B", from: "A", to: "A", width: 5}]}), /distinct/);
  assert.equal(removeManometerPart(m, "left:U").tubes[0].left.link, undefined);
});

test("every pressure vessel and the dimension annotations compile to printable vector shapes", async () => {
  const sample = addManometerPart(addManometerPart(scene, "cone").next, "guides").next;
  const f = sample.flasks!.at(-1)!;
  f.funnel = {width: 25, height: 72};
  f.particles = 20;
  const spec = {figureVersion: 1 as const, marks: [sample]};
  assertFigureSchema(spec);
  assert.doesNotMatch(await renderSVG(compileFigure(spec)), /<image|NaN|Infinity|data-gizmo/);
  const painter = new DiagramPainter(1);
  painter.annotate([{text: "첫 줄\n둘째 줄", x: 5, y: 60, angle: 90, fontSize: 20}]);
  const lines = painter.marks.map((m) => m.encode?.update as {x: {value: number}; y: {value: number}});
  assert.equal(lines.length, 2);
  assert.equal(lines[0].y.value, lines[1].y.value);
  assert.ok(Math.abs(lines[0].x.value - lines[1].x.value - 24.8) < 1e-7);
});
