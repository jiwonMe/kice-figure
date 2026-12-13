import assert from "node:assert/strict";
import test from "node:test";
import {geoArea} from "d3-geo";
import {worldMap, type WorldMapMark, worldProjections} from "../../src/maps/world-map.js";
import {changeProjection, fitWorld, moveMap, resetWorld, groundPoint} from "../../src/maps/map-edit.js";
import {onGlobe, mapProjection, locationAt} from "../../src/maps/world-projection.js";
import {lakePolygons, riverLines} from "../../src/maps/world-water.js";
import {atCity, revealLocation, searchCities} from "../../src/maps/world-cities.js";
import {worldGrid} from "../../src/maps/world-grid.js";

const box: WorldMapMark = {
  type: "worldMap",
  x: 30,
  y: 10,
  width: 540,
  height: 320,
  scale: 1.5,
  centralMeridian: 0,
  equator: 160,
};
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-5, a + " ≠ " + b);

test("the seven projections invert the same point and keep it under the pointer on zoom", () => {
  for (const name of worldProjections) {
    const map = changeProjection(box, name);
    const ll: [number, number] = [10, 31];
    const [x, y] = mapProjection(map)(ll)!;
    const [lon, lat] = locationAt(map, x, y)!;
    near(lon, ll[0]);
    near(lat, ll[1]);
    const to = {x: x + 18, y: y - 14};
    const moved = moveMap(map, {x, y}, to, 1.6) as WorldMapMark;
    const xy = mapProjection(moved)(ll)!;
    near(xy[0], to.x);
    near(xy[1], to.y);
  }
});
test("a globe cannot show or select its far side, and an exterior drag does not create an invalid pin", () => {
  const map = {...fitWorld(box, "지구본 · 동아시아"), centralMeridian: 0, centerLatitude: 0};
  assert.equal(onGlobe(map, 179, 0), false);
  assert.equal(groundPoint(map, {x: 20, y: 10}), undefined);
  assert.deepEqual(groundPoint(map, {x: 270, y: 160}), {lon: 0, lat: 0});
  const marks = worldMap({
    ...map,
    pins: [
      {lon: 0, lat: 0, label: "near"},
      {lon: 179, lat: 0, label: "far"},
    ],
  }).marks!;
  assert.equal(marks[0].type, "path");
  assert.match(JSON.stringify(marks), /near/);
  assert.doesNotMatch(JSON.stringify(marks), /far|NaN|Infinity/);
  assert.equal(resetWorld({...map, clipAngle: 150}).scale, map.scale);
  assert.equal(worldMap({...map, offsetX: 800, grid: undefined}).marks!.length, 0);
});
test("polar latitude rings clip to the selected radius, graticules can hide either axis", () => {
  const polar = fitWorld(box, "북극 중심");
  assert.equal(onGlobe(polar, 180, 48), true);
  assert.equal(onGlobe(polar, 50, -1), false);
  const globe = resetWorld({...polar, clipAngle: undefined});
  near(globe.scale, (320 * 0.48) / 179.99);
  const [x, y] = mapProjection(polar)([90, 60])!;
  near(x, 270 + 30 * polar.scale);
  near(y, 160);
  const grid = worldGrid({...polar, grid: {latitude: 30, longitude: 0, labels: true}}, "parallels");
  assert.match(JSON.stringify(grid), /60°N/);
  assert.doesNotMatch(JSON.stringify(grid), /°E/);
  assert.deepEqual(worldGrid({...polar, grid: {latitude: 0, longitude: 0}}, "off"), []);
  const equal = changeProjection(box, "equalEarth");
  near(equal.equator, 160);
  assert.equal(locationAt(equal, 0, 0), undefined);
});
test("offline water layers retain small spherical interiors and valid geographic coordinates", () => {
  const lakes = lakePolygons(10);
  const rivers = riverLines(10);
  assert.ok(lakePolygons(1).coordinates.length < lakes.coordinates.length);
  assert.ok(riverLines(1).coordinates.length < rivers.coordinates.length);
  assert.ok(lakes.coordinates.length > 1200 && rivers.coordinates.length > 1400);
  for (const coordinates of lakes.coordinates) {
    assert.ok(geoArea({type: "Polygon", coordinates}) < 0.03);
    for (const ring of coordinates) assert.deepEqual(ring.at(-1), ring[0]);
  }
  for (const line of rivers.coordinates)
    for (const [lon, lat] of line) assert.ok(Math.abs(lon) <= 180 && Math.abs(lat) <= 90);
  const layered = worldMap({
    ...fitWorld(box, "동아시아"),
    lakes: {rank: 10, fill: "#5fc8f1"},
    rivers: {rank: 10, stroke: "#925422"},
    grid: {latitude: 15, longitude: 30, labels: true},
  });
  const encoded = JSON.stringify(layered);
  assert.match(encoded, /#5fc8f1/);
  assert.match(encoded, /#925422/);
  assert.doesNotMatch(encoded, /NaN|Infinity/);
});
test("city search is bilingual, accent-insensitive and preserves the frame until a place is outside", () => {
  const tokyo = searchCities("Tokyo")[0];
  assert.deepEqual(searchCities("도쿄")[0], tokyo);
  assert.equal(searchCities("OSAKA")[0].name, "오사카");
  assert.equal(searchCities("북경")[0].english, "Beijing");
  assert.equal(searchCities("서울특별시")[0].name, "서울");
  assert.equal(atCity(tokyo)?.country, "일본");
  assert.equal(atCity({...tokyo, lat: tokyo.lat + 0.001}), undefined);
  const east = fitWorld(box, "동아시아");
  assert.strictEqual(revealLocation(east, tokyo), east);
  for (const m of [east, fitWorld(box, "지구본 · 동아시아")]) {
    const rio = searchCities("리우데자네이루")[0];
    const next = revealLocation(m, rio);
    assert.ok(next !== m);
    const [x, y] = mapProjection(next)([rio.lon, rio.lat])!;
    near(x, next.width / 2);
    near(y, next.height / 2);
  }
});
