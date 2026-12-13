import assert from "node:assert/strict";
import test from "node:test";
import {worldMap, worldPaths, type WorldMapMark} from "../../src/maps/world-map.js";
import {fitWorld, resetWorld} from "../../src/maps/map-edit.js";
import {mapPlaces} from "../../src/maps/map-places.js";
import {legendForMap} from "../../src/maps/map-key.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {pinMarks} from "../../src/maps/world-symbols.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";

const page = {width: 510, height: 310};
const europe = fitWorld(
  {type: "worldMap", x: 0, y: 0, ...page, centralMeridian: 160, equator: 155, scale: 1.4},
  "유럽",
);
const pair: WorldMapMark = {
  ...europe,
  include: ["250", "276"],
  countries: [
    {id: "056", fill: "#8f8f8f", label: "숨겨 둔 지명"},
    {id: "276", fill: "#ddd"},
  ],
  borders: true,
};

test("background selection filters hit regions, shading and the legend without deleting hidden rows", async () => {
  assert.deepEqual(
    worldPaths(pair)
      .map((r) => r.id)
      .sort(),
    ["250", "276"],
  );
  assert.equal(worldPaths(pair, ["056"]).length, 0);
  assert.equal(mapPlaces(pair).length, 2);
  assert.ok(!legendForMap(pair, page).entries.some((e) => e.fill === "#8f8f8f"));
  const draw = (m: WorldMapMark) => renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, page, marks: [m]})));
  const xml = await draw(pair);
  assert.ok(xml.includes("#ddd") && !xml.includes("#8f8f8f") && !xml.includes("숨겨 둔 지명"));
  const restored = {...pair, include: undefined};
  assert.equal(restored.countries?.length, 2);
  assert.ok((await draw(restored)).includes("숨겨 둔 지명"));
  const fitted = resetWorld(pair);
  assert.ok(fitted.scale > pair.scale);
  assert.ok(fitted.centralMeridian > -5 && fitted.centralMeridian < 15);
  const wet = worldMap({...pair, lakes: {rank: 6}, rivers: {rank: 6}});
  assert.ok(
    wet.marks!.some((layer) => layer.type === "group" && typeof layer.clip === "object" && !!layer.marks?.length),
  );
  assert.ok(worldPaths(restored).some((p) => p.id === "056"));
  assert.throws(() => worldMap({...pair, include: ["999"]}), /Unknown country/);
});

test("a single country has no phantom boundaries and the neighboring country shares one interior line", () => {
  const single = worldMap({...pair, countries: [], include: ["276"]}).marks!;
  const both = worldMap({...pair, countries: []}).marks!;
  const hidden = worldMap({...pair, countries: [], borderScope: {ids: pair.include!, mode: "hideWithin"}}).marks!;
  const paths = (marks: typeof both) => marks.filter((q) => q.type === "path").length;
  assert.equal(paths(single), 1);
  assert.equal(paths(both), 2);
  assert.equal(paths(hidden), 1);
});

test("distribution underlays preserve the coast, water hides borders, and caption clearance follows printed size", async () => {
  const area = {rx: 26, ry: 11, underlay: true, edge: "none" as const};
  const pin = {lon: -84.6, lat: 42, area, label: "(라)", fill: "#987654", dx: -65, dy: 10, leader: true, leaderGap: 2};
  const m = fitWorld(
    {
      ...europe,
      hideLakeBorders: true,
      borders: true,
      borderStyle: {stroke: "#741523"},
      lakes: {names: ["미시간호"], fill: "#bbaacc"},
      pins: [pin],
    },
    "북아메리카",
  );
  const svg = await renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, page, marks: [m]})));
  const a = svg.indexOf("#987654"),
    b = svg.indexOf("#741523"),
    c = svg.indexOf("#bbaacc");
  assert.ok(a >= 0 && b > a && c > b && svg.lastIndexOf("#987654") === a);
  const end = (label: string) =>
    Number((pinMarks({...pin, label}, 100, 100, 12, "#111")[0].encode!.update!.x2 as {value: number}).value);
  assert.ok(end("산업 지역") > end("A"));
  assert.equal(scaleMap(m, 1.5).pins?.[0].leaderGap, 3);
});
