import test from "node:test";
import assert from "node:assert/strict";
import {Resvg} from "@resvg/resvg-js";
import {compileFigure, renderSVG} from "../../src/index.js";
import {strataLayout} from "../../src/earth/strata-geometry.js";
import {bedAt} from "../../src/earth/strata-fault.js";
import type {StrataMark} from "../../src/earth/strata-types.js";
import {
  draftStrata,
  placeIntrusion,
  insertStation,
  shapeIntrusion,
  resizeSection,
  removeStrataPart,
  splitBed,
} from "../../src/earth/strata-edit.js";

function section() {
  const m = draftStrata(2, 2, 200, 160, 20, 1, 4);
  m.beds.forEach((b, i) => (b.fill = ["#fffacc", "#efdfbb", "#d8ebb9", "#bddefa"][i]));
  return m;
}
async function ink(m: StrataMark) {
  const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 204, height: 164}, marks: [m]}));
  assert.doesNotMatch(svg, /NaN|undefined|<image/);
  const pixels = new Resvg(svg).render().pixels;
  return (x: number, y: number) => {
    const k = ((y + 2) * 204 + x + 2) * 4;
    return "#" + pixels.subarray(k, k + 3).toString("hex");
  };
}
function slipped() {
  const m = section();
  m.fault = {first: "B1", last: "B4", startX: 60, endX: 140, along: true, throw: 24, strokeWidth: 3};
  return m;
}
function filled(m: StrataMark, x = 100) {
  const {next} = placeIntrusion(m, {x, y: 0})!;
  const b = next.intrusions![0];
  b.sections.forEach((p) => (p.width = 12));
  b.fill = "#efe8ff";
  delete b.pattern;
  return next;
}
test("intrusions snap to contacts in either direction and allow independent edge and center drags", () => {
  const {next: m, key} = placeIntrusion(section(), {x: 30, y: 120}, {x: 100, y: 39})!;
  const [spec] = m.intrusions!;
  assert.equal(key, "intrusions:I1");
  assert.deepEqual([spec.first, spec.last], ["B2", "B3"]);
  const before = spec.sections[1];
  const moved = shapeIntrusion(m, 0, 1, 9, 16);
  const after = moved.intrusions![0].sections[1];
  assert.deepEqual([after.center, after.at, after.width], [74, 0.7, before.width]);
  const wider = shapeIntrusion(moved, 0, 1, -16, 4, -1);
  const left = wider.intrusions![0].sections[1];
  assert.equal(left.center + left.width / 2, after.center + after.width / 2);
  const symmetric = shapeIntrusion(wider, 0, 1, 8, 9, 1, true);
  assert.deepEqual(symmetric.intrusions![0].sections[1], {...left, width: left.width + 16});
  const profile = strataLayout(symmetric).bodies[0];
  assert.match(profile.faces[0].stroke, /C/);
  const sample = profile.at(0.35),
    add = insertStation(symmetric, 0, 0)!;
  const station = add.next.intrusions![0].sections[1];
  assert(Math.abs(sample.center - station.center) < 0.001);
  assert(Math.abs(sample.width - station.width) < 0.001);
  assert.deepEqual(removeStrataPart(add.next, add.key), symmetric);
  assert.deepEqual(removeStrataPart(m, key).intrusions, []);
  const scaled = resizeSection(symmetric, 300);
  assert.equal(scaled.intrusions![0].sections[1].width, left.width * 1.5 + 24);
  assert.equal(splitBed(m, 2, 45, 100)!.next.intrusions![0].last, "B5");
  assert.equal(placeIntrusion(section(), {x: 15, y: 0}, {x: 110, y: 100}, true)!.body.spec.sections[2].center, 15);
});
test("fault slip moves older material parallel to the fracture and newer material covers it", async () => {
  const m = filled(slipped());
  const a = m.intrusions![0];
  a.faulted = true;
  const f = strataLayout(m).fault!;
  assert.equal(f.dx, 12);
  const before = await ink(m);
  assert.equal(before(112, 36), a.fill);
  assert.equal(before(100, 35), m.beds[0].fill);
  assert.equal(before(100, 132), a.fill);
  assert.equal(before(100, 80), "#000000");
  a.faulted = false;
  const after = await ink(m);
  assert.equal(after(100, 35), a.fill);
  assert.equal(after(112, 35), m.beds[0].fill);
  assert.equal(after(100, 80), a.fill);
  a.faulted = true;
  assert.equal(removeStrataPart(m, "fault").intrusions![0].faulted, undefined);
});
test("partial intrusions stop at the exposed contacts on the shifted side", async () => {
  const m = slipped();
  m.beds[0].bottom.endY = 60;
  const {contacts, fault} = strataLayout(m);
  const q = fault!.contactAt(1, 172)!;
  assert.deepEqual(q, {x: 172, y: 80, original: 160});
  assert.deepEqual(fault!.edgePoint(1, 160), {x: 172, y: 80});
  assert.equal(bedAt(contacts, fault, {x: 172, y: 79}), 0);
  assert.equal(bedAt(contacts, fault, {x: 172, y: 81}), 1);
  const {next, body} = placeIntrusion(m, {x: 172, y: 80}, {x: 172, y: 144})!;
  const b = next.intrusions![0];
  assert.deepEqual([b.first, b.last, body.y, body.endY], ["B2", "B3", 80, 144]);
  delete b.pattern;
  const color = await ink(next);
  for (const [y, expected] of [
    [65, m.beds[0].fill],
    [85, b.fill],
    [104, b.fill],
    [141, b.fill],
    [149, m.beds[3].fill],
  ] as const)
    assert.equal(color(172, y), expected);
});
test("the two outer edges of the section stay fixed for clipped dikes and invalid depths are rejected", async () => {
  const m = filled(slipped(), 3);
  m.intrusions![0].faulted = true;
  assert.equal((await ink(m))(-2, 38), (await ink(slipped()))(-2, 38));
  m.intrusions![0].sections[1].at = 1;
  assert.throws(() => strataLayout(m));
});

test("dragging to an adjacent bed extends a conduit, and joining its roof preserves the detached style", async () => {
  const {next} = placeIntrusion(section(), {x: 50, y: 80}, {x: 50, y: 160})!;
  const m = shapeIntrusion(next, 0, 0, 3, -42);
  assert.equal(m.intrusions![0].first, "B2");
  assert.equal(shapeIntrusion(m, 0, 0, 3, 46, 0, true).intrusions![0].first, "B2");
  const q = shapeIntrusion(m, 0, 2, 0, -37);
  assert.equal(q.intrusions![0].last, "B3");
  const b = q.intrusions![0];
  delete b.pattern;
  b.joinTop = true;
  const linked = await ink(q);
  assert.equal(linked(50, 58), q.beds[0].fill);
  assert.equal(linked(50, 39), q.beds[0].fill);
  assert.equal(linked(50, 128), q.beds[3].fill);
  q.beds[0].fill = "#777777";
  assert.equal((await ink(q))(50, 58), "#777777");
  b.joinTop = false;
  assert.equal((await ink(q))(50, 58), b.fill);
});
