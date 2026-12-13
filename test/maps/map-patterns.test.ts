import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {legendForMap} from "../../src/maps/map-key.js";
import {koreaMap, type KoreaMapMark} from "../../src/maps/korea-map.js";
import {worldMap, type WorldMapMark} from "../../src/maps/world-map.js";
import {scaleMap} from "../../src/maps/map-size.js";

const page = {width: 450, height: 275};
const frame = {x: 0, y: 0, ...page};
const pattern = {kind: "hatch" as const, spacing: 6, angle: 45, phase: 2, size: 1};
const korea: KoreaMapMark = {
  type: "koreaMap",
  level: "province",
  ...frame,
  regions: [
    {id: "41", pattern},
    {id: "51", pattern},
    {id: "11", fill: "#555"},
  ],
};
test("one continuous projected pattern covers multiple provinces and remains editable after export", async () => {
  const m = koreaMap(korea);
  assert.equal(m.marks!.filter((x) => x.type === "group" && x.clip).length, 1);
  const copy = scaleMap(korea, 2);
  assert.equal(copy.regions![0].pattern!.spacing, 12);
  assert.equal(copy.regions![1].pattern!.spacing, 12);
  assert.equal(copy.regions![0].pattern!.angle, 45);
  assert.equal(copy.regions![0].pattern!.phase, 4);
  const legend = legendForMap(copy, page);
  assert.equal(legend.entries.length, 2);
  assert.deepEqual(legend.entries[0].pattern, copy.regions![0].pattern);
  assert.notEqual(legend.entries[0].pattern, copy.regions![0].pattern);
  const svg = await renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, marks: [korea, legend]})));
  assert.match(svg, /clipPath/);
  assert.doesNotMatch(svg, /NaN|Infinity|<image/);
});
test("world country shading keeps the difference between cross, dot and tile swatches", () => {
  const world: WorldMapMark = {
    type: "worldMap",
    ...frame,
    scale: 1.25,
    equator: 180,
    centralMeridian: 130,
    countries: [
      {id: "124", pattern: {kind: "dots", spacing: 6}},
      {id: "840", pattern: {kind: "crosses", spacing: 8}},
      ...["356", "764"].map((id, i) => ({
        id,
        pattern: {kind: "tile" as const, spacing: 7, symbols: [{kind: "vee" as const, u: i / 2, v: 0.2}]},
      })),
    ],
  };
  assert.equal(worldMap(world).marks!.filter((q) => q.type === "group" && q.clip).length, 4);
  assert.equal(legendForMap(world, page).entries.length, 4);
  assertFigureSchema({figureVersion: 1, marks: [world]});
});
