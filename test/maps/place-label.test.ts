import test from "node:test";
import assert from "node:assert/strict";
import {compileFigureInput} from "../../src/compile.js";
import {renderSVG} from "../../src/index.js";
import type {TextSources} from "../../src/print/text-source.js";
import {linkNamedCards} from "../../src/maps/card-edit.js";
import {arrangeLabels, changeLabels, labelIssues, mapItems} from "../../src/maps/map-labels.js";
import {dragMap} from "../../src/maps/map-drag.js";
import type {WorldMapMark} from "../../src/maps/world-map.js";
import type {KoreaMapMark} from "../../src/maps/korea-map.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {pinGauges} from "../../src/maps/pin-grips.js";
import {placeItem, updatePlaces} from "../../src/maps/place-label.js";

const map: WorldMapMark = {
  type: "worldMap",
  x: 20,
  y: 20,
  width: 600,
  height: 300,
  fontSize: 14,
  equator: 150,
  scale: 1.25,
  centralMeridian: 30,
  pins: [
    {lon: 5, lat: 20, label: "도시 A", labelFont: "gothic-native", labelFill: "#414141", radius: 4},
    {lon: 84, lat: 22, label: "도시 B", symbol: "capital", radius: 5},
  ],
};
const ids = ["pin:1", "pin:0"];
const start = {x: 0, y: 0};
test("linking named sites carries their type and their own offsets while the statement and the badge stay independent", async () => {
  const linked = linkNamedCards(map, mapItems(map, []), ids);
  assert.equal(linked.pins![0].placeLabel?.labelFont, "gothic-native");
  assert.equal(linked.pins![0].placeLabel?.labelFill, "#414141");
  assert.equal(linked.pins![0].labelFill, undefined);
  assert.equal(linked.pins![0].label, "");
  assert.deepEqual(
    linked.pins!.map((p) => p.card?.badge),
    ["2", "1"],
  );
  assert.equal(map.pins![0].placeLabel, undefined);
  const named = changeLabels(linked, ids, (id) => ({label: id === ids[0] ? "첫째 단서" : "둘째 단서"}));
  assert.deepEqual(linkNamedCards(named, mapItems(named, []), ids), named);
  const sources: TextSources = new Map();
  const spec = compileFigureInput(
    {figureVersion: 1, page: {width: 700, height: 400}, marks: [named]},
    undefined,
    sources,
  );
  const paths = new Set([...sources.values()].map((p) => p.join("/")));
  for (const field of ["label", "card/badge", "placeLabel/text"])
    assert.ok(paths.has("marks/0/pins/0/" + field), field);
  const svg = await renderSVG(spec);
  assert.match(svg, /도시 A/);
  assert.match(svg, /첫째 단서/);
  assert.doesNotMatch(svg, /NaN|Infinity/);
  const moved = dragMap(named, {part: "placeLabel", id: ids[0]}, start, {x: 8, y: -3}, ids, true);
  for (const [i, p] of moved.pins!.entries()) {
    const before = named.pins![i];
    assert.equal(p.dx, before.dx);
    assert.equal(p.dy, before.dy);
    assert.equal(p.placeLabel!.dx, before.placeLabel!.dx! + 8);
    assert.equal(p.placeLabel!.dy, before.placeLabel!.dy!);
  }
  const larger = scaleMap(moved, 1.5);
  assert.equal(larger.pins![0].placeLabel!.fontSize, 21);
  assert.ok(Math.abs(larger.pins![0].placeLabel!.dx! - moved.pins![0].placeLabel!.dx! * 1.5) < 1e-6);
  const reset = dragMap(moved, {part: "placeLabel", id: ids[0]}, start, {x: 120, y: 0}, [], false, true);
  assert.equal(reset.pins![1].placeLabel!.dx, undefined);
  assert.deepEqual(reset.pins![0], moved.pins![0]);
});
test("local names participate in the print checks, snapping and reassignment without detaching the main statement", () => {
  const m: KoreaMapMark = {
    type: "koreaMap",
    level: "province",
    x: 0,
    y: 0,
    width: 430,
    height: 380,
    fontSize: 14,
    pins: [
      {
        lon: 127.7,
        lat: 36.8,
        radius: 3,
        label: "(가)",
        card: {width: 70},
        dx: 72,
        dy: -29,
        placeLabel: {text: "도시", dx: 72, dy: -29},
      },
    ],
  };
  const items = mapItems(m, []);
  const q = placeItem(items[0])!;
  assert.equal(q.row.card, undefined);
  assert.equal(q.row.label, "도시");
  assert.ok(labelIssues(m, items).get(q.id)?.includes("글자 겹침"));
  const layout = arrangeLabels(m, items, [q.id], {places: true});
  assert.equal(labelIssues(layout, mapItems(layout, [])).size, 0);
  assert.equal(layout.pins![0].label, "(가)");
  assert.equal(layout.pins![0].dx, 72);
  const outside = updatePlaces(layout, [q.id], () => ({text: "바깥", dx: 500}));
  assert.ok(labelIssues(outside, mapItems(outside, [])).get(q.id)?.includes("도곽 밖"));
  const removed = updatePlaces(layout, [q.id], () => ({text: " "}));
  assert.equal(removed.pins![0].placeLabel, undefined);
  assert.equal(removed.pins![0].card?.width, 70);
});
test("capital controls stay on the free side of adjacent names over the whole drag range", () => {
  const gauge = (name: {text: string; dx: number; dy: number; labelAngle?: number}, coreRatio = 0.56) =>
    pinGauges(map, {...map.pins![1], dx: 0, dy: 60, placeLabel: name, coreRatio}, {x: 180, y: 150}, 0.65);
  for (const ratio of [0, 0.56, 1]) assert.ok(gauge({text: "가", dx: 0, dy: -23}, ratio)[1].direction.y > 0);
  assert.ok(gauge({text: "지명", dx: 16, dy: 0, labelAngle: 90})[0].direction.x < 0);
});
