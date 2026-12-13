import test from "node:test";
import assert from "node:assert/strict";
import {geoContains} from "d3-geo";
import {feature} from "topojson-client";
import full from "world-atlas/countries-10m.json" with {type: "json"};
import coarse from "world-atlas/countries-110m.json" with {type: "json"};
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {joinedAtlas, type WorldTopology} from "../../src/maps/world-joins.js";
import {atlasAreas, borderingAreas, worldMap, worldPaths, type WorldMapMark} from "../../src/maps/world-map.js";
import {frameCountries} from "../../src/maps/map-edit.js";
import {mapChoices, choiceDefaults} from "../../src/maps/map-choices.js";

const atlas = full as unknown as WorldTopology;
const id = "706";
const joins = [{id, area: "Somaliland"}] as const;
const box = {x: 0, y: 0, width: 480, height: 324};
const original: WorldMapMark = {
  type: "worldMap",
  ...box,
  scale: 7,
  equator: 192,
  centralMeridian: 42,
  borders: true,
  countries: [{id, label: "A", fill: "#adadad"}],
};
const group = {...original, joins: [...joins]};

test("A map joins polygons locally, removing internal arcs without changing the loaded atlas", () => {
  const all = full.objects.countries.geometries;
  assert.deepEqual(
    all
      .filter((g) => g.id == null)
      .map((g) => g.properties.name)
      .sort(),
    Object.keys(atlasAreas).sort(),
  );
  assert.deepEqual(borderingAreas(id), ["Somaliland"]);
  assert.equal(joinedAtlas(atlas), atlas);
  const joined = joinedAtlas(atlas, joins);
  assert.equal(joinedAtlas(atlas, [...joins]), joined);
  const shapes = joined.objects.countries.geometries;
  assert.equal(shapes.length, all.length - 1);
  const selected = shapes.find((g) => g.id === id)!;
  const source = atlas.objects.countries.geometries.find((g) => g.id === id)!;
  const point: [number, number] = [45.1, 9.52];
  assert.ok(geoContains(feature(joined, selected), point));
  assert.ok(!geoContains(feature(atlas, source), point));
  assert.equal(selected.type, "MultiPolygon");
  if (selected.type === "MultiPolygon") assert.equal(selected.arcs.length, 1);
  assert.equal(
    atlas.objects.countries.geometries.find((g) => g.id === id),
    source,
  );
  assert.throws(() => joinedAtlas(atlas, [...joins, {id: "404", area: "Somaliland"}]), /only once/);
  assert.throws(() => joinedAtlas(atlas, [{id: "999", area: "Kosovo"}]), /Unknown/);
});
test("Hit paths, shaded land and an isolated comparison panel use the same joined geography", async () => {
  const get = (m: WorldMapMark) => worldPaths(m).find((p) => p.id === id)!.d;
  const plain = get(original);
  const d = get(group);
  assert.notEqual(plain, d);
  assert.equal(get(original), plain);
  assert.deepEqual(worldMap(group, coarse as unknown as WorldTopology), worldMap(group));
  const focused = frameCountries({...group, include: [id]}, [id]);
  const doc = {figureVersion: 1 as const, page: {width: 480, height: 324}, marks: [focused]};
  assertFigureSchema(doc);
  const svg = await renderSVG(compileFigure(doc));
  assert.ok(svg.includes(get(focused)));
  const {tiles} = mapChoices(group, [[id], ["404"]], box, choiceDefaults(2));
  const panel = tiles[0].map as WorldMapMark;
  assert.deepEqual(panel.joins, group.joins);
  assert.notEqual(get(panel), get({...panel, joins: undefined}));
  assert.throws(() => assertFigureSchema({...doc, marks: [{...group, joins: [{id, area: "Kenya"}]}]}));
});
