import assert from "node:assert/strict";
import test from "node:test";
import type {MultiPolygon} from "geojson";
import {rejoinDateLine} from "../../src/maps/date-line.js";
import {worldMap, worldPaths, type WorldMapMark} from "../../src/maps/world-map.js";
import {geoArea, geoContains} from "d3-geo";

const west = [
  [177, 3],
  [177, 8],
  [180, 8],
  [180, 3],
  [177, 3],
];
const east = [
  [-180, 8],
  [-176, 8],
  [-176, 3],
  [-180, 3],
  [-180, 8],
];
const lake = [
  [178, 5],
  [179, 5],
  [179, 6],
  [178, 6],
  [178, 5],
];
test("date-line stitching keeps islands and holes, removes only the matched artificial edges, and leaves source rings alone", () => {
  const island = [
    [160, 4],
    [160, 5],
    [161, 5],
    [161, 4],
    [160, 4],
  ];
  const input: MultiPolygon = {type: "MultiPolygon", coordinates: [[west, lake], [island], [east]]};
  const saved = structuredClone(input);
  for (const order of [input.coordinates, input.coordinates.toReversed()]) {
    const joined = {...input, coordinates: rejoinDateLine(order)};
    assert.deepEqual(input, saved);
    assert.equal(joined.coordinates.length, 2);
    assert.equal(joined.coordinates[0].length, 2);
    assert.deepEqual(joined.coordinates[1], [island]);
    assert.ok(Math.abs(geoArea(joined) - geoArea(input)) < 1e-10);
    assert(!geoContains(joined, [178.5, 5.4]));
    assert(geoContains(joined, [179.96, 5.4]));
    assert(geoContains(joined, [-179.96, 5.4]));
    assert(!geoContains(joined, [0, 5.4]));
  }
  const ambiguous = [[west], [east], [east]];
  assert.equal(rejoinDateLine(ambiguous), ambiguous);
  const unmatched = [[west], [island]];
  assert.equal(rejoinDateLine(unmatched), unmatched);
  const quantized = [[west], [east.map(([x, y]) => [x, y + 0.001])]];
  assert.equal(rejoinDateLine(quantized), quantized);
  assert.equal(rejoinDateLine(quantized, 0.00101).length, 1);
});

test("there is no straight coast along 180° inside the Chukchi Peninsula on a full atlas, a country crop or its hit area", () => {
  const map: WorldMapMark = {
    type: "worldMap",
    x: 0,
    y: 0,
    width: 160,
    height: 132,
    centralMeridian: 180,
    scale: 10,
    equator: 732,
    projection: "equirectangular",
    detail: 0.1,
    countries: [{id: "643", fill: "#dedede"}],
  };
  const check = (path: string) => {
    assert(path.includes("M"));
    assert.doesNotMatch(path, /NaN|Infinity/);
    const xy = Array.from(path.matchAll(/[ML]([\d.-]+),([\d.-]+)/g), (p) => [Number(p[1]), Number(p[2])]);
    assert(xy.length > 30);
    for (let i = 1; i < xy.length; i++) {
      const [x, y] = xy[i],
        [prev, b] = xy[i - 1];
      assert(
        !(Math.abs(x - 80) < 0.03 && Math.abs(prev - 80) < 0.03 && Math.abs(y - b) > 25),
        "unexpected line crossing land",
      );
    }
  };
  for (const m of [map, {...map, include: ["643"]}]) {
    const [area] = worldPaths(m, ["643"]);
    check(area.d);
    const marks = worldMap(m).marks!.filter((row) => row.type === "path");
    assert(marks.length >= 2);
    for (const entry of marks) check((entry.encode!.update!.path as {value: string}).value);
  }
});
