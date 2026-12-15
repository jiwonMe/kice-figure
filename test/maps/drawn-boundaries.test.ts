import assert from "node:assert/strict";
import test from "node:test";
import {Resvg} from "@resvg/resvg-js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {drawnBoundaries, defaultBoundary, asDrawnBoundary} from "../../src/maps/boundaries/drawn.js";
import {legendForMap} from "../../src/maps/map-key.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {appendSites} from "../../src/maps/routes/draw.js";
import {mapProjection} from "../../src/maps/world-map.js";
import {routePath} from "../../src/maps/routes/path.js";
import {setRoute, removeRoute} from "../../src/maps/routes/edit.js";
import type {MapRoute, WorldMapMark} from "../../src/maps/world-types.js";
import type {KoreaMapMark} from "../../src/maps/korea-map.js";

const base: WorldMapMark = {
  type: "worldMap",
  x: 0,
  y: 0,
  width: 420,
  height: 240,
  centralMeridian: 115,
  equator: 370,
  projection: "equirectangular",
  scale: 9,
  borders: false,
};
const sites = [
  {lon: 105, lat: 32},
  {lon: 112, lat: 32},
  {lon: 136, lat: 32},
];
const m = appendSites(base, sites, {...defaultBoundary(), dash: [], strokeWidth: 4, stroke: "#e70810"});
const r = m.routes![0];
const ink = async (map: WorldMapMark | KoreaMapMark) =>
  renderSVG(
    compileFigure(
      assertFigureSchema({
        figureVersion: 1,
        page: {width: map.width, height: map.height},
        marks: [map],
      }),
    ),
  );
test("drawn frontiers stop precisely at the shoreline, with no extra line or mark over water", async () => {
  const clipped = await ink(m);
  const free = await ink(setRoute(m, 0, {...r, boundary: "free"}));
  assert.equal(clipped.match(/stroke="#e70810"/g)?.length, 1);
  function isRed(svg: string, lon: number) {
    const [x, y] = mapProjection(m)([lon, 32])!;
    const raster = new Resvg(svg).render();
    const pos = 4 * (Math.round(y) * raster.width + Math.round(x));
    const [a, b, c] = raster.pixels.subarray(pos, pos + 3);
    return a > 180 && b < 45 && c < 45;
  }
  assert.equal(isRed(clipped, 110), true);
  assert.equal(isRed(clipped, 127), false);
  assert.equal(isRed(free, 127), true);
  assert.doesNotMatch(clipped, /NaN|Infinity|<image/);
  assert.equal(drawnBoundaries(m, "").length, 0);
  assert.equal(drawnBoundaries(m, undefined).length, 1);
  assert.equal(drawnBoundaries({...m, routes: [r, r]}, "M0,0h30v15Z").length, 1);
  assert.equal(drawnBoundaries({...m, routes: [r, {...r, boundary: "free"}, r]}, "M0,0h30v15Z").length, 3);
  const mixed = appendSites(
    m,
    [
      {lon: 109, lat: 20},
      {lon: 120, lat: 29},
    ],
    {arrow: "end"},
  );
  assert.deepEqual(
    legendForMap(mixed, {width: 700, height: 340}).entries.map((v) => v.symbol),
    ["arrow"],
  );
});
test("paper styling scales without moving source sites and remains geographic after projection changes", async () => {
  const styled: MapRoute = {
    ...r,
    dash: [4, 3, 1, 2],
    dashOffset: 1.2,
    cap: "square",
    join: "bevel",
    opacity: 0.74,
    casing: {stroke: "#f8f8fa", width: 1.3, solid: true},
  };
  const map = setRoute(m, 0, styled);
  const svg = await ink(map);
  assert.match(svg, /stroke-linecap="square"/);
  assert.match(svg, /stroke-opacity="0.74"/);
  assert.match(svg, /stroke="#f8f8fa"/);
  assert.match(svg, /stroke-dashoffset="1.2"/);
  const twice = scaleMap(map, 2).routes![0];
  assert.equal(twice.strokeWidth, 8);
  assert.equal(twice.casing?.width, 2.6);
  assert.deepEqual(twice.dash, [8, 6, 2, 4]);
  assert.equal(twice.dashOffset, 2.4);
  assert.deepEqual(twice.via, styled.via);
  assert.notEqual(routePath(map, styled)?.d, routePath({...map, projection: "conic", parallel: 35}, styled)?.d);
  assert.throws(() => assertFigureSchema({figureVersion: 1, marks: [setRoute(m, 0, {...styled, opacity: 1.2})]}));
});
test("turn a route into a boundary without losing the projected sites or retaining track decorations", () => {
  const road: MapRoute = {
    from: 0,
    to: 1,
    via: r.via,
    mode: "curve",
    track: "rail",
    arrow: "both",
    tieSpacing: 4,
    headSize: 10,
  };
  const edge = asDrawnBoundary(road, "land");
  assert.equal(edge.arrow, undefined);
  assert.equal(edge.track, undefined);
  assert.equal(routePath(m, edge)?.d, routePath(m, road)?.d);
  const plain = asDrawnBoundary(
    {...edge, dash: [], cap: "round", opacity: 0.4, casing: {stroke: "#fff", width: 2}},
    undefined,
  );
  assert.equal(plain.boundary, undefined);
  assert.equal(plain.casing, undefined);
  assert.equal(plain.opacity, undefined);
  assert.equal(plain.dash, undefined);
  assert.equal(removeRoute(m, 0).pins?.length ?? 0, 0);
});
test("administrative and coordinate-only maps can display drawn frontiers", async () => {
  const korea: KoreaMapMark = {type: "koreaMap", level: "province", x: 0, y: 0, width: 370, height: 430};
  const map = appendSites(
    korea,
    [
      {lon: 126, lat: 37},
      {lon: 128, lat: 36},
    ],
    {...defaultBoundary(), stroke: "#2d2d37"},
  );
  assert.match(await ink(map), /stroke="#2d2d37"/);
  assert.match(await ink({...m, coordinateGrid: {}}), /stroke="#e70810"/);
});
