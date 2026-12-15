import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import type {WorldMapMark} from "../../src/maps/world-types.js";
import {degreeText, graticuleLayout} from "../../src/maps/graticule-layout.js";
import {shiftGraticule, presetGraticules, localGraticuleRange} from "../../src/maps/graticule-edit.js";
import {cardViewport} from "../../src/maps/card-edit.js";
import {scaleMap} from "../../src/maps/map-size.js";
const base: WorldMapMark = {
  type: "worldMap",
  x: 10,
  y: 10,
  width: 360,
  height: 180,
  projection: "equirectangular",
  centralMeridian: 150,
  scale: 1,
  equator: 90,
};
const near = (n: number, target: number) => assert(Math.abs(n - target) < 1e-4, n + " vs " + target);
test("projected parallels cross a Pacific map at ±180° without a false seam or a misplaced label", () => {
  const m: WorldMapMark = {
    ...base,
    graticules: [
      {axis: "lat", degrees: 30, mode: "both", edge: "end", outside: true, twin: true, tickLength: 7},
      {axis: "lon", degrees: -170, mode: "ticks", tickLength: 7},
      {axis: "lat", degrees: 0, along: 0.75, label: "적도"},
    ],
  };
  const [n, w, e] = graticuleLayout(m);
  assert.equal(n.tickPath, "M0,60L7,60M360,60L353,60");
  assert.equal(n.linePath.match(/M/g)?.length, 1);
  assert.equal(n.text, "30°N");
  assert(n.label.x > 360);
  assert.equal(w.text, "170°W");
  assert.equal(w.tickPath, "M220,0L220,7");
  assert(!w.linePath);
  near(e.label.x, 270);
  near(e.label.y, 90);
  assert(cardViewport(m, []).w > 360);
  const twice = scaleMap(m, 2);
  const [b] = graticuleLayout(twice);
  assert.equal(b.text, n.text);
  assert.equal(b.tickPath, "M0,120L14,120M720,120L706,120");
  near(b.label.x, n.label.x * 2);
  assert.equal(n.tickLength, 7);
});
test("a hidden meridian never paints across the near hemisphere, and an invalid degree never enters the sheet", () => {
  const m: WorldMapMark = {
    ...base,
    centralMeridian: 0,
    projection: "orthographic",
    graticules: [
      {axis: "lon", degrees: 162},
      {axis: "lat", degrees: -5},
      {axis: "lon", degrees: -4},
    ],
  };
  assert.deepEqual(
    graticuleLayout(m).map((q) => q.i),
    [1, 2],
  );
  for (const g of graticuleLayout(m)) assert.doesNotMatch(g.linePath, /Infinity|NaN/);
  for (const [axis, degrees] of [
    ["lat", 91],
    ["lat", -90.1],
    ["lon", 181],
  ] as const) {
    const mark = {...base, graticules: [{axis, degrees}]};
    assert.throws(() => assertFigureSchema({figureVersion: 1, marks: [mark]}));
    assert.throws(() => graticuleLayout(mark), RangeError);
  }
  assert.equal(degreeText({axis: "lon", degrees: 180}), "180°");
});
test("dragging a guide changes degrees and dragging its text changes only paper offsets", () => {
  const m: WorldMapMark = {...base, graticules: presetGraticules(base, "tropics")};
  const p = {x: 120, y: 66.5};
  const shifted = shiftGraticule(m, 0, "graticule", p, {x: 120, y: 58.23}, true, false);
  assert.equal(shifted.graticules![0].degrees, 30);
  assert.equal(shifted.graticules![0].label, "북회귀선");
  assert.equal(m.graticules![0].degrees, 23.5);
  const precise = shiftGraticule(m, 0, "graticule", p, {x: 120, y: 58.23}, false, true);
  assert.equal(precise.graticules![0].degrees, 31.77);
  const moved = shiftGraticule(m, 0, "graticuleLabel", p, {x: 124, y: 58}, true, false);
  assert.deepEqual(moved.graticules![0], {...m.graticules![0], dx: 0, dy: -8.5});
  const [q] = graticuleLayout(m);
  assert(Math.abs(q.grip.x - q.label.x) > q.label.w / 2);
});
test("external degree text survives the map clip, replaces legacy equator text, and emits no handles", async () => {
  const map = {...base, x: 50, equatorLabel: true, graticules: presetGraticules(base, "ticks")};
  const doc = {figureVersion: 1 as const, page: {width: 480, height: 210}, marks: [map]};
  const svg = await renderSVG(compileFigure(assertFigureSchema(doc)));
  assert.match(svg, /30°N/);
  assert.match(svg, /30°S/);
  assert.doesNotMatch(svg, /graticuleLabel|ms-furniture|part-line/);
  assert.equal(svg.match(/>0°</g)?.length, 2); // outline and ink
});
test("curved labels follow the visible tangent and remain legible as the projection changes", async () => {
  const m: WorldMapMark = {
    ...base,
    width: 375,
    height: 332,
    projection: "conic",
    parallel: 52.4,
    centralMeridian: 10,
    equator: 721,
    scale: 8.96,
    graticules: [
      {axis: "lat", degrees: 60, labelAngle: "auto", along: 0.12},
      {axis: "lat", degrees: 60, labelAngle: "auto", along: 0.88},
      {axis: "lon", degrees: 12, labelAngle: -29},
    ],
  };
  const [a, b, c] = graticuleLayout(m);
  assert.ok(a.label.angle > 19 && a.label.angle < 39);
  assert.ok(b.label.angle < -19 && b.label.angle > -39);
  assert.equal(c.label.angle, -29);
  const s = await renderSVG(
    compileFigure(assertFigureSchema({figureVersion: 1, page: {width: 400, height: 360}, marks: [m]})),
  );
  assert.match(s, /rotate\(-29\)/);
  assert.doesNotMatch(s, /NaN|Infinity/);
  const shifted = shiftGraticule(
    m,
    2,
    "graticuleAngle",
    {x: c.label.x + 16, y: c.label.y},
    {x: c.label.x + 16, y: c.label.y + 16},
    true,
    false,
  );
  assert.equal(shifted.graticules![2].labelAngle, 15);
  assert.equal(m.graticules![2].labelAngle, -29);
  const plain = {...base, graticules: m.graticules};
  const layout = graticuleLayout(plain);
  assert.equal(Math.abs(layout[0].label.angle), 0);
  const twice = graticuleLayout(scaleMap(m, 2));
  assert.ok(Math.abs(twice[0].label.angle - a.label.angle) < 0.3);
  assert.equal(twice[2].label.angle, -29);
  assert.throws(() =>
    assertFigureSchema({
      figureVersion: 1,
      page: {width: 400, height: 360},
      marks: [{...base, graticules: [{axis: "lat", degrees: 60, labelAngle: "bad"}]}],
    }),
  );
});
test("a bounded parallel takes the short eastward arc across the date line and edits do not change its latitude", () => {
  const m: WorldMapMark = {
    ...base,
    graticules: [
      {axis: "lat", degrees: 30, range: [170, -170]},
      {axis: "lon", degrees: -175, range: [-17, 42]},
    ],
  };
  const [a, b] = graticuleLayout(m);
  assert.equal(a.linePath.match(/M/g)?.length, 1);
  near(a.origin.x, 210);
  near(a.origin.y, 60);
  near(a.ends[0].x, 200);
  near(a.ends[1].x, 220);
  near(b.ends[0].y, 107);
  near(b.ends[1].y, 48);
  const q = shiftGraticule(m, 0, "graticuleTo", a.ends[1], {x: 208.43, y: 71}, false, true);
  assert.deepEqual(q.graticules?.[0].range, [170, 178.43]);
  assert.equal(q.graticules?.[0].degrees, 30);
  const short = shiftGraticule(m, 0, "graticuleFrom", a.ends[0], {x: 242, y: 60}, false, false);
  const [c] = graticuleLayout(short);
  assert.ok(c.linePath.length < 42);
  const d = shiftGraticule(m, 1, "graticuleFrom", b.ends[0], {x: 210, y: 136.6}, true, false);
  assert.deepEqual(d.graticules?.[1].range, [-45, 42]);
  const [split] = graticuleLayout({...m, centralMeridian: 0});
  assert.equal(split.linePath.match(/M/g)?.length, 2);
  assert.doesNotMatch(split.linePath, /L180,/);
  const cropped = {...m, scale: 7, equator: 300};
  assert.equal(graticuleLayout(cropped)[0].ends.length, 1);
});
test("trim defaults take a central visible span and reject geographic endpoints outside their axis", () => {
  const lat = {axis: "lat" as const, degrees: 24};
  const westEast = localGraticuleRange(base, lat)!;
  assert.ok(westEast[0] > westEast[1]);
  const [item] = graticuleLayout({...base, graticules: [{...lat, range: westEast}]});
  near(item.origin.x, 180);
  const lon = {axis: "lon" as const, degrees: 150};
  assert.deepEqual(localGraticuleRange(base, lon), [-64.8, 64.8]);
  for (const g of [
    {...lat, range: [0, 181]},
    {...lon, range: [5, 91]},
    {...lat, range: [12, 12]},
  ]) {
    assert.throws(() =>
      assertFigureSchema({figureVersion: 1, page: {width: 400, height: 196}, marks: [{...base, graticules: [g]}]}),
    );
  }
});
