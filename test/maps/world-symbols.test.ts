import assert from "node:assert/strict";
import test from "node:test";
import {compileFigure, renderSVG, type WorldMapMark} from "../../src/index.js";
import {geoIdentity} from "d3-geo";
import {mapPath} from "../../src/maps/map-path.js";
import {waterChoices, findWater, waterPath, chooseWater} from "../../src/maps/water-choices.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {mapItems, labelBox, changeLabels} from "../../src/maps/map-labels.js";
import {worldMap} from "../../src/maps/world-map.js";
import {fitWorld} from "../../src/maps/map-edit.js";

const base: WorldMapMark = {
  type: "worldMap",
  x: 10,
  y: 8,
  width: 460,
  height: 350,
  centralMeridian: 120,
  scale: 4,
  equator: 210,
};
const east = fitWorld(base, "동아시아");

test("small omitted islands leave well formed SVG when the first ring vanishes", () => {
  const poly = (r: number) => [
    [
      [0, 0],
      [0, r],
      [r, r],
      [r, 0],
      [0, 0],
    ],
  ];
  const path = mapPath(geoIdentity(), 0.4, 1.1);
  assert.equal(path({type: "MultiPolygon", coordinates: [poly(1), poly(20), poly(0.5)]}), "M0,0L0,20L20,20L20,0Z");
  assert.equal(path({type: "MultiPolygon", coordinates: [poly(0.1), poly(0.3)]}), null);
  const coast = mapPath(geoIdentity(), 0.4, 1.1, true);
  assert.equal(coast({type: "MultiLineString", coordinates: [...poly(0.3), ...poly(0.7)]}), null);
  assert.equal(
    coast({
      type: "LineString",
      coordinates: [
        [0, 0],
        [0.8, 0],
        [0.8, 0.2],
      ],
    }),
    "M0,0L0.8,0L0.8,0.2",
  );
  assert.match(coast({type: "MultiLineString", coordinates: [...poly(0.3), ...poly(20)]})!, /^M0,0L0,20/);
  const polar = {...fitWorld(base, "북극 중심"), islandMinArea: 1.1, detail: 0.35};
  const land = worldMap(polar).marks![1];
  assert.ok(land.type === "path");
  assert.match((land.encode!.update!.path as {value: string}).value, /^M(?!.*ZZ)/);
});

test("Korean river search groups reaches, projects only selected features and invalidates its cache", () => {
  const rivers = waterChoices(east, "rivers");
  const [huang] = findWater(rivers, "황하");
  assert.deepEqual(new Set(huang.names), new Set(["Huang", "Yellow"]));
  assert.ok(huang.visible);
  assert.ok(huang.visibleNames.includes("Yellow"));
  const segment = chooseWater(["Yangtze", ...huang.names], huang.names, ["Yellow"]);
  assert.deepEqual(segment, ["Yangtze", "Yellow"]);
  const all = chooseWater(segment, huang.names);
  assert.deepEqual(all, ["Yangtze", ...huang.names]);
  assert.deepEqual(chooseWater(all, huang.names), ["Yangtze"]);
  assert.ok(waterPath(east, "rivers", ["Yellow"]).startsWith("M"));
  assert.notEqual(waterPath(east, "rivers", ["Yellow"]), waterPath(east, "rivers", huang.names));
  assert.equal(waterPath(east, "rivers", ["Nile"]), "");
  assert.equal(waterPath(east, "lakes", []), "");
  assert.ok(findWater(rivers, "요하")[0].names.includes("Xiliao"));
  const layer = (names: string[]) =>
    JSON.stringify(
      worldMap({...east, rivers: {names, stroke: "#765432"}}).marks!.filter((row) =>
        JSON.stringify(row).includes("#765432"),
      ),
    );
  const a = layer(huang.names);
  assert.ok(a.length > 500);
  assert.notEqual(a, layer(["Liao"]));
  assert.equal(layer(["Nile"]), "[]");
  assert.equal(a, layer(huang.names));
  const lakes = waterChoices(east, "lakes");
  assert.ok(findWater(lakes, "바이칼")[0].label.includes("바이칼"));
});

test("soft region, leader, rotated caption, text-only anchor and point symbols export and scale without changing their coordinates", async () => {
  const m: WorldMapMark = {
    ...east,
    detail: 0.37,
    islandMinArea: 1.2,
    rivers: {names: ["Huang", "Yellow"]},
    pins: [
      {
        lon: 125,
        lat: 36,
        label: "(가)",
        area: {rx: 42, ry: 22, angle: 23, edge: "soft"},
        dy: 0,
        haloWidth: 5,
        fill: "#666666",
      },
      {lon: 118, lat: 39, label: "A", symbol: "star", fontSize: 16, labelFill: "#123abc", leader: true, dx: -8, dy: 24},
      {lon: 135, lat: 36, label: "동해", symbol: "none", labelAngle: 90, dy: 0},
    ],
  };
  const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 500, height: 380}, marks: [m]}));
  assert.match(svg, /radialGradient/);
  assert.match(svg, /rotate\(23\).*?scale\(42,22\)/);
  assert.match(svg, /#123abc/);
  assert.doesNotMatch(svg, /NaN|undefined|Infinity|<image/);
  const box = labelBox(mapItems(m, [])[2]);
  assert.ok(box.height > box.width);
  const enlarged = scaleMap(m, 2);
  assert.equal(enlarged.pins![1].fontSize, 32);
  assert.equal(enlarged.pins![0].area!.ry, 44);
  assert.equal(enlarged.pins![0].haloWidth, 10);
  assert.equal(enlarged.islandMinArea, 4.8);
  assert.deepEqual(enlarged.rivers!.names, m.rivers!.names);
  const changed = changeLabels(m, ["pin:0", "pin:1"], () => ({haloWidth: 3}));
  assert.equal(changed.type === "worldMap" && changed.pins?.[1].haloWidth, 3);
  assert.equal(m.pins![0].haloWidth, 5);
});
