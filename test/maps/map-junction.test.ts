import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {koreaPaths, type KoreaMapMark} from "../../src/maps/korea-map.js";
import {worldPaths, type WorldMapMark} from "../../src/maps/world-map.js";
import {changeLabels, linkedLabels, mapItems, nudgeLabels} from "../../src/maps/map-labels.js";
import {rowsOf, moveMap} from "../../src/maps/map-edit.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {joinLeaders, junctionArms, uniqueJunctions, oneJunction, unjoinLeaders} from "../../src/maps/map-junction.js";
import {leaderSegments} from "../../src/maps/map-leader.js";
const map: KoreaMapMark = {
  type: "koreaMap",
  x: 12,
  y: 8,
  width: 380,
  height: 243,
  level: "city",
  provinces: ["46", "48"],
  classes: {breaks: [10], colors: ["#eeeeee", "#777777"]},
  regions: [
    {id: "46780", label: "가", fill: "#888888", dx: 13, dy: 23},
    {id: "46800", label: "나", value: 11},
  ],
};
const ids = ["46780", "46800"];
const paths = koreaPaths(map);
const items = mapItems(map, paths);
const joined = joinLeaders(map, items, ids) as KoreaMapMark;
const a = joined.regions![0].leaderHub!;
test("a shared map junction survives saved files, projection changes, drag and scaling without moving individual anchors", async () => {
  const doc = assertFigureSchema(
    JSON.parse(JSON.stringify({figureVersion: 1, page: {width: 410, height: 280}, marks: [joined]})),
  );
  const svg = await renderSVG(compileFigure(doc));
  assert(!/NaN|Infinity/.test(svg));
  assert(a.x > 0 && a.x < map.width && a.y > 0 && a.y < map.height);
  const plus = moveMap(joined, {x: 178, y: 100}, {x: 187, y: 111}, 1.15) as KoreaMapMark;
  for (const m of [joined, plus]) {
    const ps = koreaPaths(m);
    const qs = mapItems(m, ps).filter((q) => ids.includes(q.id));
    assert.equal(qs.length, 2);
    assert.equal(qs.filter(uniqueJunctions()).length, 1);
    assert.equal(junctionArms(qs, ps)(qs[0])!.length, 2);
    assert(oneJunction(new Map(qs.map((q) => [q.id, q])), ids));
    for (const q of qs) {
      const segments = leaderSegments(q.row, q, q.size, ps.find((p) => p.id === q.id)!.d)!;
      assert.equal(segments.length, 1);
      assert.deepEqual(segments[0][0], a);
    }
  }
  const larger = scaleMap(joined, 2);
  assert.deepEqual(
    larger.regions!.map((r) => r.leaderHub),
    ids.map(() => ({x: a.x * 2, y: a.y * 2})),
  );
  const shifted = dragMap(joined, {id: ids[0], part: "leaderJoint"}, a, {x: a.x + 9, y: a.y - 3}, [], true);
  assert.deepEqual(
    rowsOf(shifted).map((q) => q.leaderHub),
    ids.map(() => ({x: a.x + 9, y: a.y})),
  );
  assert.deepEqual(rowsOf(nudgeLabels(joined, ids, 9, 0)), rowsOf(shifted));
  const split = dragMap(joined, {id: ids[0], part: "leaderJoint"}, a, {x: a.x + 19, y: a.y - 3}, [], false, true);
  assert.deepEqual(linkedLabels(split, [ids[1]]), [ids[1]]);
  assert.deepEqual(rowsOf(split)[1].leaderHub, a);
  assert.deepEqual(rowsOf(joined)[0].leaderHub, a);
  assert.deepEqual(JSON.parse(JSON.stringify(unjoinLeaders(joined, ids))), map);
});
test("replacing one caption detaches only that region, and hidden regions, points and cards are never silently grouped", () => {
  const fresh = changeLabels(joined, [ids[1]], () => ({label: "새 이름"}));
  assert.equal(rowsOf(fresh)[1].leaderHub, undefined);
  assert.deepEqual(rowsOf(fresh)[0].leaderHub, a);
  assert.equal(joinLeaders(map, items, [ids[0], "hidden"]), map);
  const card = changeLabels(map, [ids[0]], () => ({card: {width: 75}}));
  assert.equal(joinLeaders(card, mapItems(card, paths), ids), card);
  const world: WorldMapMark = {
    type: "worldMap",
    x: 0,
    y: 0,
    width: 720,
    height: 360,
    equator: 180,
    scale: 2,
    centralMeridian: 0,
    pins: [{lat: 10, lon: 5, label: "P"}],
  };
  const places = mapItems(world, worldPaths(world, ["250", "276"]));
  assert.equal(joinLeaders(world, places, ["250", "pin:0"]), world);
  const both = joinLeaders(world, places, ["250", "276"]);
  assert.deepEqual(linkedLabels(both, ["250"]), ["250", "276"]);
  assert.deepEqual(both.pins, world.pins);
});
