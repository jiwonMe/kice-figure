import test from "node:test";
import assert from "node:assert/strict";
import {compileFigure, assertFigureSchema, renderSVG} from "../../src/index.js";
import {cardDock, dockGrip, elbowLeader} from "../../src/diagrams/card-dock.js";
import {coordinateCards, coordinateLineAt, coordinateLines} from "../../src/maps/coordinate-cards.js";
import {parseCoordinate} from "../../src/maps/coordinate-input.js";
import {formatCoordinate, coordinateFooter, mapCardLayout} from "../../src/maps/coordinate-label.js";
import {mapItems, labelBox, labelIssues, changeLabels} from "../../src/maps/map-labels.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {scaleMap} from "../../src/maps/map-size.js";
import type {WorldMapMark} from "../../src/maps/world-types.js";

test("rounded DMS, DM and decimal representations retain hemispheres, carry into degrees and parse back", () => {
  const deg = (x: number) => formatCoordinate(x, "lat", {axis: "lat"});
  assert.equal(deg(43.01), "43° 00′ 36″N");
  assert.equal(deg(-0.0000003), "0° 00′ 00″");
  assert.equal(deg(-89.999999), "90° 00′ 00″S");
  assert.equal(formatCoordinate(179.999999, "lon", {axis: "lon", format: "dm"}), "180° 00′E");
  assert.equal(parseCoordinate("  서경 124도 39분 36초 ", "lon"), -124.66);
  assert.equal(parseCoordinate("0° 30' 00\" S", "lat"), -0.5);
  assert.equal(parseCoordinate("북위 37.54°", "lat"), 37.54);
  for (const axis of ["lon", "lat"] as const) {
    for (const format of ["dms", "dm", "decimal"] as const) {
      for (const value of [-89.99999, -1.76, 0, 1 / 3600, 12.35, 45.123456, 68.1]) {
        const t = formatCoordinate(value, axis, {axis, format, digits: 4});
        const scale = format === "dms" ? 3600 : format === "dm" ? 60 : 1;
        assert(Math.abs(parseCoordinate(t, axis)! - value) <= 0.0000501 / scale, t);
      }
    }
  }
});
test("reject conflicting signs, invalid precision, wrong axes and coordinates out of range", () => {
  for (const t of [
    "",
    "동경 120도",
    "37E",
    "-11°N",
    "89° 60′",
    "0° 0′ 60″",
    "37.2° 12′",
    "91",
    "90° 1′",
    "1N0",
    "N33N",
    "-",
    "2° 12″",
  ]) {
    assert.equal(parseCoordinate(t, "lat"), undefined, t);
  }
  assert.equal(parseCoordinate("180° 00′ 00.1″W", "lon"), undefined);
});
test("a right-angle leader stops at the marker edge, including when the bend is inside the circle", () => {
  const c = {width: 90, connector: "elbow" as const};
  const tip = {x: 22, y: -48},
    dock = cardDock(c, {width: 90, height: 42, fs: 15}, tip)!;
  assert.deepEqual(elbowLeader(dock, tip, 4), [
    {x: 0, y: -48},
    {x: 18, y: -48},
  ]);
  assert.deepEqual(elbowLeader(dock, {x: -3, y: -48}, 5), [{x: 0, y: -44}]);
  assert.equal(dockGrip(dock, tip, 8).angle, -90);
  const side = {x: 80, y: 6},
    other = cardDock(c, {width: 90, height: 42, fs: 15}, side)!;
  assert.deepEqual(elbowLeader(other, side, 2), [
    {x: 80, y: 0},
    {x: 80, y: 4},
  ]);
});
const scene: WorldMapMark = {
  type: "worldMap",
  x: 0,
  y: 0,
  width: 500,
  height: 280,
  centralMeridian: 20,
  scale: 1.35,
  equator: 139,
  fontSize: 16,
  pins: [
    {lon: -32, lat: 34, label: "(가)"},
    {lon: 0, lat: -21, label: ""},
    {lon: 110, lat: 0, label: "C"},
  ],
};
test("setting coordinates on multiple sites places new cards once without storing their derived values", async () => {
  const ids = ["pin:0", "pin:1"];
  const m = coordinateCards(scene, mapItems(scene, []), ids, {axis: "both", fontSize: 12});
  const items = mapItems(m, []);
  assert.deepEqual(m.pins![2], scene.pins![2]);
  assert(!labelIssues(m, items).has("pin:1"));
  for (const it of items.slice(0, 2)) {
    const box = labelBox(it);
    const metrics = mapCardLayout(it.row.card!, it.row.label!, it.size, it.pin);
    assert.equal(metrics.onlyFooter, !it.row.label);
    const names = coordinateLines(it)!;
    assert.equal(coordinateLineAt(it, names.rows[0].y), "lat");
    assert.equal(coordinateLineAt(it, names.rows[1].y), "lon");
    if (it.row.label) assert.equal(coordinateLineAt(it, box.y + 1), undefined);
    assert.equal(box.height, metrics.height);
    assert.equal(box.width, metrics.width);
    assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= m.width && box.y + box.height <= m.height);
    assert(Math.abs(it.dx) > box.width / 2 || Math.abs(it.dy) > box.height / 2);
  }
  const moved = dragMap(m, {part: "label", id: ids[0]}, {x: 0, y: 0}, {x: -14, y: 7}, ids);
  const edited = coordinateCards(moved, mapItems(moved, []), ids, {format: "decimal", digits: 2});
  const point = edited.pins![0];
  assert.equal(point.dx, moved.pins![0].dx);
  assert.equal(point.dy, moved.pins![0].dy);
  assert.deepEqual(coordinateFooter(point, 16)?.lines, ["34.00°N", "32.00°W"]);
  const scaled = scaleMap(edited, 1.5);
  assert.equal(scaled.pins![0].card!.coordinates!.fontSize, 18);
  assert.equal(point.card!.coordinates!.fontSize, 12);
  const shifted = dragMap(edited, {part: "point", id: ids[0]}, items[0], {x: items[0].x + 18, y: items[0].y}, ids);
  assert.notDeepEqual(coordinateFooter(shifted.pins![0], 16)?.lines, coordinateFooter(point, 16)?.lines);
  assert.equal(shifted.pins![0].label, "(가)");
  const renamed = changeLabels(edited, ids, () => ({label: "나"}));
  assert.deepEqual(renamed.pins![0].card, point.card);
  assert.deepEqual(coordinateCards(edited, mapItems(edited, []), ids).pins![0].card?.coordinates, undefined);
  const doc = {figureVersion: 1, page: {width: 510, height: 290}, marks: [edited]};
  assert(!JSON.stringify(doc).includes("34.00°N"));
  const svg = await renderSVG(compileFigure(assertFigureSchema(doc)));
  assert.match(svg, /34\.00°N/);
  assert.doesNotMatch(svg, /NaN|Infinity/);
  assert.throws(() =>
    assertFigureSchema({
      ...doc,
      marks: [{...edited, pins: [{...point, card: {width: 50, coordinates: {axis: "both", digits: 7}}}]}],
    }),
  );
});
