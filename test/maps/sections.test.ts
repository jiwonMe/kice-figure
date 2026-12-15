import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {compileFigureInput, type MarkSources} from "../../src/compile.js";
import {sectionSelection, sectionSheet, type SectionOptions} from "../../src/maps/sections/layout.js";
import {transectLines} from "../../src/maps/sections/links.js";
import {sampleElevation} from "../../src/charts/elevation/data.js";
import type {WorldMapMark} from "../../src/maps/world-types.js";
import type {KoreaMapMark} from "../../src/maps/korea-map.js";
import type {FigureGroupMark} from "../../src/types.js";
const world = (): WorldMapMark => ({
  type: "worldMap",
  x: 20,
  y: 30,
  width: 530,
  height: 300,
  centralMeridian: 0,
  scale: 1.4,
  equator: 160,
  pins: [
    {lon: -90, lat: 25, label: "A"},
    {lon: 15, lat: 42, label: "B"},
    {lon: 62, lat: 11, label: "C", anchorId: "section-1"},
  ],
});
const box = {width: 610, height: 370, x: 20, y: 17};
const options: SectionOptions = {
  mode: "ocean",
  points: sampleElevation(10200),
  place: "top",
  guides: true,
  filledStart: true,
  reverse: false,
};
const figure = (group: FigureGroupMark) => ({
  figureVersion: 1 as const,
  page: {width: 680, height: 430},
  marks: [group],
});
const render = (group: FigureGroupMark) => renderSVG(compileFigure(assertFigureSchema(figure(group))));

test("a transect keeps endpoint identities, chart data and layer bounds independent", async () => {
  const m = world(),
    before = structuredClone(m);
  for (const ids of [[1], [1, 1], [0, 1, 2], [1, 55]]) assert(!sectionSelection(m, ids));
  const pick = sectionSelection(m, [1, 0])!;
  assert.equal(pick.from, 0);
  assert.equal(pick.to, 1);
  assert(pick.distance > 8500 && pick.distance < 10600);
  for (const place of ["top", "right", "bottom"] as const) {
    const {group, profile, map} = sectionSheet(m, pick, {...options, place}, box);
    assert.deepEqual(
      map.pins!.map((p) => p.anchorId),
      ["section-2", "section-3", "section-1"],
    );
    assert.deepEqual(
      map.pins!.map((p) => p.symbol),
      ["dot", "ring", undefined],
    );
    assert.equal(map.routes![0].mode, "straight");
    assert.equal(profile.xAxis.max, 10200);
    assert.equal(profile.transect?.from, map.pins![0].anchorId);
    assert.equal(group.marks!.length, 2);
    const sources: MarkSources = new Map();
    const layer = compileFigureInput(figure(group), sources).marks![0];
    assert(layer.type === "group" && layer.marks!.length > 3);
    assert.deepEqual(sources.get("marks[0].marks"), [0, 1]);
    const svg = await render(group);
    assert(svg.includes("stroke-dasharray") && !/NaN|Infinity|<image/.test(svg));
    assert.deepEqual(m, before);
  }
});

test("guides move with either sibling and never drift to reindexed, removed or ambiguous sites", () => {
  const m = world();
  const {map, profile, group} = sectionSheet(m, sectionSelection(m, [0, 1])!, options, box);
  const read = () => transectLines(group.marks!);
  const first = read();
  assert(first.length >= 2);
  map.pins![0].lon += 34;
  const moved = read();
  assert.notDeepEqual(moved, first);
  const pins = map.pins!;
  map.pins = [pins[2], pins[0], pins[1]];
  assert.deepEqual(read(), moved);
  map.pins.push({...pins[0], lon: 35});
  const single = read();
  assert(single.length > 0 && single.length < moved.length);
  map.pins.pop();
  map.pins.splice(1, 1);
  assert.deepEqual(read(), single);
  profile.x += 15;
  assert.notDeepEqual(read(), single);
  profile.transect!.hidden = true;
  assert.deepEqual(read(), []);
  profile.transect!.hidden = false;
  map.pins[1].anchorId = undefined;
  assert.deepEqual(read(), []);
});
test("existing routes keep their bends while distance sums each waypoint leg", async () => {
  const m = world();
  m.routes = [{from: 1, to: 0, via: [{lon: -20, lat: -30}], mode: "straight", dash: [3, 2]}];
  const choice = sectionSelection(m, [], 0)!;
  assert.equal(choice.from, 1);
  assert.equal(sectionSelection(m, [0, 1])!.distance, choice.distance);
  assert(choice.distance > sectionSelection(world(), [0, 1])!.distance);
  const {map, profile, group} = sectionSheet(m, choice, {...options, reverse: true, guides: false}, box);
  assert.equal(map.routes?.length, 1);
  assert.deepEqual(map.routes![0].via, m.routes[0].via);
  assert.equal(profile.transect!.from, map.pins![0].anchorId);
  assert(!transectLines(group.marks!).length);
  assert(!/NaN|Infinity/.test(await render(group)));
});
test("Korean maps can carry linked sections with no change to observations", async () => {
  const m: KoreaMapMark = {
    type: "koreaMap",
    x: 10,
    y: 40,
    width: 384,
    height: 410,
    level: "province",
    pins: [
      {lon: 127, lat: 37.5, label: "가"},
      {lon: 129, lat: 35.1, label: "나"},
    ],
  };
  const q = sectionSelection(m, [0, 1])!;
  assert(q.distance > 300 && q.distance < 345);
  const {group} = sectionSheet(
    m,
    q,
    {...options, mode: "land", place: "right", points: sampleElevation(q.distance)},
    box,
  );
  assert(transectLines(group.marks!).length >= 2);
  const svg = await render(group);
  assert(svg.includes("stroke-dasharray") && !/NaN|Infinity/.test(svg));
});
