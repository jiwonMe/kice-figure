import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import type {MapRegion} from "../../src/maps/map-regions.js";
import {koreaPaths, type KoreaMapMark} from "../../src/maps/korea-map.js";
import {landings} from "../../src/maps/map-landings.js";
import {leaderJoint, leaderSegments} from "../../src/maps/map-leader.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {scaleMap} from "../../src/maps/map-size.js";

const row: MapRegion = {
  id: "27710",
  label: "같은 지역",
  fontSize: 13,
  dx: 84,
  dy: -57,
  leader: true,
  leaderStyle: "fork",
  leaderRun: 7,
};
const map: KoreaMapMark = {
  type: "koreaMap",
  x: 15,
  y: 10,
  width: 331,
  height: 337,
  province: "27",
  level: "district",
  regions: [row],
};
const find = (m: KoreaMapMark) => koreaPaths(m).find((p) => p.id === row.id)!;

test("a multiline region leader attaches alongside one line, falling back after shortening the label", () => {
  const label = {...row, label: "D\n(92.3)", leaderLine: 1, leaderRun: 0, fontSize: 20, dx: -128, dy: 42};
  const origin = {x: 180, y: 70};
  const a = leaderJoint(label, origin, 20)!;
  const b = leaderJoint({...label, leaderLine: 2}, origin, 20)!;
  assert.ok(a.horizontal && b.horizontal);
  assert.ok(a.edge.x < b.edge.x);
  assert.ok(Math.abs(b.edge.y - a.edge.y - 22.4) < 1e-5);
  const direct = leaderSegments({...label, leaderStyle: "straight"}, origin, 20, "")!;
  assert.deepEqual(direct, [[a.edge, origin]]);
  assert.deepEqual(
    leaderJoint({...label, label: "D", leaderLine: 2}, origin, 20),
    leaderJoint({...label, label: "D", leaderLine: undefined}, origin, 20),
  );
  const spec = {figureVersion: 1, page: {width: 365, height: 365}, marks: [{...map, regions: [label]}]};
  assert.doesNotThrow(() => assertFigureSchema(spec));
  assert.throws(() => assertFigureSchema({...spec, marks: [{...map, regions: [{...label, leaderLine: 0}]}]}));
});

test("one label connects the two detached parts of Dalseong, preserving ground coordinates during a resize", async () => {
  const p = find(map),
    joints = landings(p.d);
  assert.equal(joints.length, 2);
  const strokes = leaderSegments(row, p, 13, p.d)!;
  assert.equal(strokes.length, 3);
  assert.deepEqual(strokes.map((a) => a[1]).slice(1), joints);
  assert(Math.abs(joints[0].y - joints[1].y) > 30);
  assert.deepEqual(strokes[0][1], strokes[1][0]);
  const resized = scaleMap(map, 1.5);
  assert.equal(resized.regions![0].leaderRun, 10.5);
  assert.equal(resized.regions![0].leaderStyle, "fork");
  const after = landings(find(resized).d);
  assert(after.every((q, i) => Math.abs(q.x - joints[i].x * 1.5) < 0.25 && Math.abs(q.y - joints[i].y * 1.5) < 0.25));
  const svg = await renderSVG(
    compileFigure(assertFigureSchema({figureVersion: 1, page: {width: 400, height: 380}, marks: [map]})),
  );
  assert(svg.includes("같은 지역") && !/NaN|Infinity/.test(svg));
});
test("holes are never leader targets, and concave rings receive interior landings", () => {
  const hole = "M0,0L8,0L8,8L0,8ZM1,1L7,1L7,7L1,7Z";
  const c = landings(hole);
  assert.equal(c.length, 1);
  const {x, y} = c[0];
  assert(x >= 0 && y >= 0 && x <= 8 && y <= 8);
  assert(x < 1 || x > 7 || y < 1 || y > 7);
  assert.equal(landings(hole + "M2,2L6,2L6,6L2,6Z").length, 2);
  const [q] = landings("M0,0L15,0L15,1L1,1L1,15L0,15Z");
  assert(q.x < 1 || q.y < 1);
  assert.deepEqual(landings(""), []);
});
test("elbow grip snaps to quarters of the run and Alt removes its override without moving text or a district", () => {
  const p = find(map),
    joint = leaderJoint(row, p, 13)!;
  const hit = {id: row.id, part: "leaderJoint" as const};
  const a = joint.elbow;
  const moved = dragMap(map, hit, a, {x: a.x - 23, y: a.y + 14}, [], true) as KoreaMapMark;
  const q = moved.regions![0];
  assert(Math.abs(q.leaderRun! - (Math.round((30 * 4) / joint.limit) * joint.limit) / 4) < 0.02);
  assert.equal(q.dx, row.dx);
  assert.equal(q.dy, row.dy);
  const reset = dragMap(moved, hit, a, a, [], false, true) as KoreaMapMark;
  assert.equal(reset.regions![0].leaderRun, undefined);
  const e = {...row, leaderStyle: "elbow" as const};
  const single = leaderSegments(e, p, 13, p.d)!;
  assert.equal(single.length, 2);
  assert.deepEqual(single[1][1], {x: p.x, y: p.y});
  assert.equal(leaderJoint({...e, dx: 0, dy: 0}, p, 13), undefined);
  assert.equal(leaderJoint({...e, leader: false}, p, 13), undefined);
});
