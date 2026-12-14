import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {
  coordinateGrid,
  configureGrid,
  coordinateView,
  gridGuides,
  gridRows,
  switchGrid,
} from "../../src/maps/coordinate-grid.js";
import {coordinateLines} from "../../src/maps/coordinate-lines.js";
import {shiftGraticule} from "../../src/maps/graticule-edit.js";
import {framePins, moveMap, resetWorld} from "../../src/maps/map-edit.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {revealLocation} from "../../src/maps/world-cities.js";
import {worldPaths, type WorldMapMark} from "../../src/maps/world-map.js";
import {mapProjection, locationAt} from "../../src/maps/world-projection.js";

const atlas: WorldMapMark = {
  type: "worldMap",
  x: 50,
  y: 25,
  width: 360,
  height: 180,
  centralMeridian: 147,
  scale: 1.9,
  equator: 100,
  projection: "orthographic",
  centerLatitude: 30,
  countries: [{id: "410", label: "SECRET_REGION", fill: "#d83646"}],
  graticules: [{degrees: 45, axis: "lat", label: "SECRET_GUIDE"}],
  pins: [
    {lon: -90, lat: 45, label: "A", value: 17, readout: {}},
    {lon: 127, lat: -30, label: "B"},
  ],
  routes: [{from: 0, to: 1, mode: "straight"}],
};
const m = switchGrid(atlas, true);
const near = (a: number, b: number) => assert(Math.abs(a - b) < 1e-5, a + " vs " + b);
const doc = (map: WorldMapMark) => ({figureVersion: 1 as const, page: {width: 460, height: 230}, marks: [map]});

test("a blank coordinate sheet preserves geographical data but prints no region or atlas features", async () => {
  assert.equal(worldPaths(m).length, 0);
  const sheet = await renderSVG(compileFigure(assertFigureSchema(doc(m))));
  assert.doesNotMatch(sheet, /SECRET|d83646|NaN|Infinity|ms-label-hit|data-ms/);
  for (const label of ["90°N", "90°S", "180°W", "180°E", "A", "B", "17"])
    assert(sheet.includes(">" + label + "<"), label);
  const guides = coordinateLines(m);
  assert.equal(guides.filter((g) => g.text === "0").length, 1);
  assert.equal(guides.filter((g) => !g.g.dash && g.linePath).length, 2);
  const hidden = configureGrid(m, {labels: false});
  assert.doesNotMatch(await renderSVG(compileFigure(assertFigureSchema(doc(hidden)))), /90°N|180°E/);
  const globe = switchGrid(hidden, false);
  assert(!coordinateGrid(globe));
  assert.deepEqual(globe, {...atlas, coordinateGrid: globe.coordinateGrid});
  assert.deepEqual(switchGrid(globe, true), hidden);
});

test("projection, inverse, zoom and pan agree on the plane, including the poles and antimeridian", () => {
  const p = mapProjection(m);
  for (const [lon, lat] of [
    [-180, -90],
    [180, 90],
    [0, 0],
    [127, 35],
    [-90, 45],
    [-179.98, 86.1],
  ]) {
    const [x, y] = p([lon, lat])!;
    near(x, 180 + lon);
    near(y, 90 - lat);
    const hit = locationAt(m, x, y)!;
    near(hit[0], lon);
    near(hit[1], lat);
  }
  const a = {x: 224, y: 63},
    b = {x: 214, y: 70};
  const closer = moveMap(m, a, b, 3) as WorldMapMark;
  const ll = locationAt(closer, b.x, b.y)!;
  near(ll[0], 44);
  near(ll[1], 27);
  const next = revealLocation(closer, {lon: -149, lat: -70});
  assert.equal(next.centralMeridian, 147);
  assert.equal(coordinateView(next).zoom, 3);
  const pos = mapProjection(next)([-149, -70])!;
  assert(pos[0] >= 0 && pos[1] <= 180);
  assert.equal(revealLocation(next, {lon: -149, lat: -70}), next);
  assert.equal(coordinateView(framePins(m, [1])).zoom, 4);
  assert.equal(coordinateView(resetWorld(next)).zoom, 1);
});
test("label edits follow the same degree after an interval change, scale with paper, and never move a fixed line", () => {
  const a = {x: 5, y: 1},
    b = {x: 10, y: 3};
  assert.equal(shiftGraticule(m, 1, "graticule", a, b, false, false), m);
  const moved = shiftGraticule(m, 1, "graticuleLabel", a, b, true, false);
  const finer = configureGrid(moved, {latitude: 15});
  assert.equal(gridGuides(finer).length, 20);
  const t = gridGuides(finer)[2];
  assert.equal(t.degrees, -60);
  assert.equal(t.dx, 5);
  assert.equal(t.dy, 0);
  const bigger = scaleMap(finer, 2);
  near(gridGuides(bigger)[2].dx!, 10);
  near(coordinateLines(bigger)[2].label.x, 2 * coordinateLines(finer)[2].label.x);
  assert.equal(gridGuides(m)[1].dx, undefined);
  assert.equal(gridRows({latitude: 5, longitude: 5}).length, 110);
  assertFigureSchema(doc(configureGrid(m, {latitude: 5, longitude: 5})));
  for (const c of [{latitude: 4}, {longitude: 190}, {zoom: 35}, {centerLat: 95}])
    assert.throws(() => assertFigureSchema(doc({...m, coordinateGrid: c})));
  assert.throws(() => gridRows({longitude: 0}), RangeError);
});
