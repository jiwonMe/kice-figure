import test from "node:test";
import assert from "node:assert/strict";
import "../../src/index.js";
import type {WorldMapMark} from "../../src/maps/world-types.js";
import {mapBoundaries, mapMagnets} from "../../src/maps/point-snap.js";
import {snapSite} from "../../src/maps/routes/draw.js";

const m: WorldMapMark = {
  type: "worldMap",
  x: 0,
  y: 0,
  width: 720,
  height: 360,
  equator: 180,
  centralMeridian: 0,
  projection: "equirectangular",
  scale: 2,
  pins: [
    {lon: 0, lat: 0, label: "A"},
    {lon: 30, lat: 0, label: "B"},
    {lon: 0, lat: -20, label: "C"},
    {lon: -25, lat: 0, label: "D"},
  ],
  routes: [
    {from: 0, to: 1, mode: "straight"},
    {from: 0, to: 2, mode: "straight"},
    {from: 2, to: 3, mode: "straight"},
  ],
};

test("a moving pin omits both incident routes and all selected pins without hiding other features", () => {
  const rows = mapBoundaries(m, [], new Set(["pin:0", "pin:1"]));
  assert.deepEqual(
    rows.map((r) => r.id),
    ["route-2", "pin"],
  );
  assert.deepEqual(rows.at(-1)?.vertices, [
    {x: 360, y: 220},
    {x: 310, y: 180},
  ]);
  const guide = mapMagnets(m, [{id: "meridian", d: "M380 140V220"}]);
  const point = {x: 382, y: 182};
  assert.equal(guide(point, 1)?.kind, "intersection");
  const moving = new Set(["pin:0"]);
  assert.equal(guide(point, 1, {moving})?.kind, "border");
  assert.equal(guide({x: 360, y: 180}, 1, {moving}), undefined);
  assert.equal(guide(point, 1)?.kind, "intersection");
});

test("a map enlargement uses its own screen projection and attraction radius", () => {
  const map = {...m, enlargements: [{x: 13, y: 39, width: 200, height: 100, lon: 0, lat: 0, zoom: 3}]};
  const guide = mapMagnets(map, [{id: "guide", d: "M145 0V100"}]);
  const p = {x: 162, y: 93};
  assert.deepEqual(guide(p, 1, {detail: 0})?.at, {x: 158, y: 89});
  assert.equal(guide(p, 1, {detail: 0})?.kind, "intersection");
  assert.equal(guide(p, 2, {detail: 0}), undefined);
  assert.equal(guide(p, 1), undefined);
  assert.equal(guide({x: 110, y: 90}, 1, {detail: 0, moving: new Set(["pin:0"])}), undefined);
});

test("Shift only accepts contacts on the active ray, including reusable route endpoints", () => {
  const guide = mapMagnets(m, [{id: "guide", d: "M380 0V270"}]);
  const axis = {x: 320, y: 176};
  assert.deepEqual(guide({x: 381, y: 176}, 1, {axis})?.at, {x: 380, y: 176});
  assert.equal(snapSite(m, {x: 361, y: 177}, 9, axis, true).pin, undefined);
  assert.equal(snapSite(m, {x: 361, y: 177}, 9, {x: 320, y: 180}, true).pin, 0);
  assert.equal(snapSite(m, {x: 361, y: 177}, 9).pin, 0);
});

test("only the printed frame is magnetic and touch increases the screen radius", () => {
  const guide = mapMagnets(m);
  const frame = mapBoundaries(m).find((q) => q.label === "도곽");
  assert.equal(frame?.edges.length, 4);
  assert.equal(
    mapBoundaries({...m, frame: false}).some((q) => q.label === "도곽"),
    false,
  );
  const edge = {x: 2, y: 239};
  assert.equal(guide(edge, 1)?.at.x, 0);
  const isolated = mapMagnets(m, [{id: "coast", d: "M100 50V270"}]);
  assert.equal(isolated({x: 108, y: 150}, 1), undefined);
  assert.equal(isolated({x: 108, y: 150}, 1, {touch: true})?.kind, "border");
});
