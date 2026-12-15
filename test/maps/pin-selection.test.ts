import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema} from "../../src/index.js";
import {editPoints, pointSelection, setPointSymbol} from "../../src/maps/pin-selection.js";
import {dragMap} from "../../src/maps/map-drag.js";
import type {WorldMapMark} from "../../src/maps/world-types.js";

const base: WorldMapMark = {
  type: "worldMap",
  x: 0,
  y: 0,
  width: 600,
  height: 410,
  scale: 2,
  centralMeridian: 120,
  equator: 240,
  fontSize: 14,
  countries: [{id: "410", label: "A"}],
  pins: [
    {lon: 125, lat: 36, label: "경성", anchorId: "end-A"},
    {lon: 120, lat: 28, label: "B", symbol: "capital"},
    {lon: 140, lat: 35, label: "C", symbol: "ring", fill: "white"},
    {lon: 115, lat: 35, label: "", symbol: "none", routeAnchor: true},
  ],
  routes: [
    {from: 0, to: 1},
    {from: 1, to: 2},
    {from: 2, to: 3},
  ],
};
test("page point selection respects ordering and does not collect construction pins", () => {
  assert.deepEqual(pointSelection(base, ["pin:1", "pin:0", "pin:1"]), [1, 0]);
  assert.equal(pointSelection(base, ["pin:0", "via:1:2"]), undefined);
  assert.equal(pointSelection(base, ["pin:3"]), undefined);
  const all = editPoints(base, [1], "select")!;
  assert.deepEqual(all.keys, ["pin:0", "pin:1", "pin:2"]);
  assert.deepEqual(
    editPoints(base, [2, 0], "latin")!.next.pins!.map((p) => p.label),
    ["D", "B", "C", ""],
  );
  assert.deepEqual(
    editPoints(base, [2, 0], "korean")!.next.pins!.map((p) => p.label),
    ["(나)", "B", "(가)", ""],
  );
  assert.equal(editPoints(base, [2, 0], "capital")!.next.pins![2].fill, "#111111");
  assert.deepEqual(setPointSymbol(base, base.pins![1], "capital"), {});
});
test("selected positions move together, copies do not steal routes or transects, deletion remaps indices", () => {
  const m = dragMap(base, {part: "point", id: "pin:1"}, {x: 10, y: 5}, {x: 20, y: 6}, ["pin:1", "pin:0"], true);
  assert.deepEqual(
    m.pins!.map((q) => q.lon),
    [130, 125, 140, 115],
  );
  assert.deepEqual(
    m.pins!.map((q) => q.lat),
    base.pins!.map((q) => q.lat),
  );
  const copies = editPoints(m, [1, 0], "duplicate")!;
  assert.deepEqual(copies.keys, ["pin:4", "pin:5"]);
  const q = copies.next.pins!;
  assert.deepEqual(q.slice(0, 4), m.pins);
  assert.equal(q[5].label, "경성");
  assert.equal(q[5].anchorId, undefined);
  assert.equal(q[0].anchorId, "end-A");
  assert.notEqual(q[5].lat, q[0].lat);
  assert.equal(q[4].symbol, "capital");
  assert.deepEqual(copies.next.routes, m.routes);
  const keep = editPoints(copies.next, [1], "remove")!.next;
  assert.deepEqual(keep.routes, [{from: 1, to: 2}]);
  const clean = editPoints(keep, [1], "remove")!.next;
  assert.equal(
    clean.pins!.some((p) => p.routeAnchor),
    false,
  );
  assert.equal(clean.pins!.length, 3);
  for (const m of [keep, clean, copies.next]) assertFigureSchema({figureVersion: 1, marks: [m]});
});
