import test from "node:test";
import assert from "node:assert/strict";
import {compileFigureInput} from "../../src/compile.js";
import {renderSVG} from "../../src/index.js";
import {worldMap, worldPaths, type WorldMapMark} from "../../src/maps/world-map.js";
import {
  divisionGroup,
  divisionKey,
  divisionRows,
  divisionParent,
  displayedDivisions,
} from "../../src/maps/division-index.js";
import {visibleCountries} from "../../src/maps/world-scope.js";
import {focusDivisions, frameCountries, withWorldDivisions, fitWorld, rowsOf} from "../../src/maps/map-edit.js";
import {readMapData, mapDataText} from "../../src/maps/map-data.js";
import {mapPlaces, searchPlaces} from "../../src/maps/map-places.js";
import {usedCategories} from "../../src/maps/categories/key.js";
import {defaultCategories} from "../../src/maps/categories/palette.js";
import {paintRegions} from "../../src/maps/categories/edit.js";

const m: WorldMapMark = fitWorld(
  {type: "worldMap", x: 0, y: 0, width: 440, height: 222, scale: 1.2, centralMeridian: 150, equator: 100},
  "세계 · 태평양 중심",
);
const world = withWorldDivisions(m);
test("the pan-world administration layer covers every unique first-order record and retains the camera", () => {
  assert.equal(divisionKey(world.divisions!), "world");
  assert.equal(world.scale, m.scale);
  const ids = new Set(worldPaths(world).map((p) => p.id));
  assert.equal(ids.size, 4515);
  for (const [id] of divisionRows("world")) assert(ids.has(id) && divisionParent(id));
  const places = mapPlaces(world);
  assert.equal(searchPlaces(places, "대한민국").length, 17);
  assert.equal(searchPlaces(places, "강원특별자치도", true)[0].id, "KR-42");
  assert.equal(searchPlaces(places, "미국 캘리포니아주", true)[0].id, "US-CA");
  assert.equal(searchPlaces(places, "US-CA")[0].id, "US-CA");
  const a = frameCountries(world, ["KR-11", "KR-41"]);
  assert(a.scale > m.scale * 20);
  assert(worldPaths(a).some((r) => r.id === "KR-11"));
  assert.throws(() => worldMap({...world, divisions: {country: "world", scheme: "language"}}), /권역/);
  assert.throws(() => worldPaths({...world, divisions: {country: "world", countries: ["999"]}}), /주·도/);
  assert.throws(() => worldMap({...world, divisions: {country: "world", regions: [{id: "US-ABCDEF"}]}}), /Unknown/);
  assert.throws(() => worldMap({...world, divisions: {country: "840", countries: ["410"]}}), /여러 국가/);
});

test("showing a group keeps existing country data, hidden rows and swatches, with a single union for the print background", async () => {
  const korea = focusDivisions({...m, countries: [{id: "392", label: "㉠"}]}, "410");
  const empty = defaultCategories(korea);
  const k = paintRegions(korea, empty, ["KR-11"], "g1");
  assert(k.type === "worldMap");
  const mixed = withWorldDivisions(k, ["410", "392", "156", "840"]);
  const all = paintRegions(mixed, empty, ["US-TX"], "g2");
  assert(all.type === "worldMap");
  const chosen = divisionGroup(["410", "392", "156", "410"]);
  assert.equal(chosen, "world:156,392,410");
  const east = focusDivisions(all, chosen);
  assert.deepEqual(east.countries, korea.countries);
  assert.equal(worldPaths(east).length, 95);
  assert.deepEqual(
    rowsOf(east).map((q) => q.id),
    ["KR-11", "US-TX"],
  );
  assert.deepEqual(
    displayedDivisions(east).map((q) => q.id),
    ["KR-11"],
  );
  assert.deepEqual([...usedCategories(east)], ["g1"]);
  const restored = withWorldDivisions(east);
  assert.equal(rowsOf(restored).length, 2);
  assert.deepEqual([...usedCategories(restored)], ["g1", "g2"]);
  const region = {...east, divisions: {...east.divisions!, isolate: true, boundaries: "contrast" as const}};
  assert.deepEqual(visibleCountries(region), ["156", "392", "410"]);
  const svg = await renderSVG(compileFigureInput({figureVersion: 1, page: {width: 440, height: 222}, marks: [region]}));
  assert.match(svg, /#b2b2b2/i);
  assert.doesNotMatch(svg, /#e1e1e1|NaN|Infinity/);
});

test("mixed-country imports accept qualified names and codes, and round-trip ambiguous names safely", () => {
  const raw = "지역,값,기호\n미국 캘리포니아주,1,A\nKR-11,2,B\nCN-SN,3,C\nCN-SX,4,D\nJapan Tokyo,5,E";
  const result = readMapData(world, raw);
  assert.deepEqual(result.errors, []);
  assert.equal(result.entries.get("JP-13")?.value, 5);
  const text = mapDataText(result.map);
  assert.match(text, /CN-SN/);
  assert.deepEqual(readMapData(world, text).entries, result.entries);
  const bad = readMapData(world, "중국 산시성,0");
  assert.match(bad.errors[0], /CN-SN/);
  assert.match(bad.errors[0], /CN-SX/);
  assert.equal(bad.map, world);
  const all = readMapData(
    world,
    divisionRows("world")
      .map(([id], i) => id + "," + i)
      .join("\n"),
  );
  assert.deepEqual(all.errors, []);
  assert.equal(rowsOf(all.map).length, 4515);
  assert(all.map.type === "worldMap");
  assert.doesNotThrow(() => worldMap(all.map as WorldMapMark));
});
