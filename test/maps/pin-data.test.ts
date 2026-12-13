import test from "node:test";
import assert from "node:assert/strict";
import type {WorldMapMark} from "../../src/maps/world-map.js";
import {koreaMap, type KoreaMapMark} from "../../src/maps/korea-map.js";
import {mapItems} from "../../src/maps/map-labels.js";
import {isPointTable, pinDataText, placePinData, readPinData} from "../../src/maps/pin-data.js";

const korea: KoreaMapMark = {
  type: "koreaMap",
  x: 0,
  y: 0,
  width: 380,
  height: 470,
  level: "province",
  fontSize: 14,
  regions: [{id: "11", fill: "#bbbbbb"}],
  pins: [
    {
      lon: 126.978,
      lat: 37.5665,
      label: '가\n"수도"',
      symbol: "diamond",
      radius: 3.5,
      dx: 83,
      dy: -44,
      leader: true,
      card: {width: 94, coordinates: {axis: "lat"}, connector: "elbow"},
    },
    {lon: 129.08, lat: 35.18, label: "가", fontSize: 14, area: {rx: 12, ry: 8}, fill: "#aaaaaa"},
  ],
  routes: [{from: 0, to: 1, mode: "curve", bend: 28, arrow: "end"}],
};
const world: WorldMapMark = {
  type: "worldMap",
  x: 0,
  y: 0,
  width: 400,
  height: 245,
  centralMeridian: 30,
  scale: 2,
  equator: 125,
  fontSize: 15,
  projection: "orthographic",
};

test("site paste recognizes a reordered heading and expressions in degrees, with either CSV or TSV", () => {
  const text =
    '\ufeffLatitude,반지름(px),기호,경도(°)\r\n북위 37도 33분,4.2,"서울, 관측소",126.97\r\n35.18,3.5,B,129° 04′ 48″E';
  assert(isPointTable(text));
  assert(!isPointTable("지역\t값\t기호"));
  const result = readPinData(korea, text);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(
    result.entries.map((e) => e.pin),
    [
      {lat: 37.55, lon: 126.97, label: "서울, 관측소", radius: 4.2},
      {lat: 35.18, lon: 129.08, label: "B", radius: 3.5},
    ],
  );
  assert.equal(result.outside, 0);
  assert.equal(result.added, 2);
  const map = placePinData(result) as KoreaMapMark;
  assert.deepEqual(map.regions, korea.regions);
  assert.deepEqual(map.routes, korea.routes);
  assert.deepEqual(map.pins!.slice(0, 2), korea.pins);
  assert.equal(korea.pins!.length, 2);
  assert.doesNotThrow(() => koreaMap(map));
  assert.equal(readPinData(korea, "126.98\t37.55").entries[0].pin.label, "");
});
test("one-based indices survive reordering, quoted cells and labels shared by several sites", () => {
  const text = pinDataText(korea, ["pin:1", "pin:0"]);
  const data = readPinData(korea, text);
  assert.deepEqual(
    data.entries.map((e) => e.i),
    [1, 0],
  );
  assert.deepEqual(placePinData(data), korea);
  const sites = readPinData(korea, "순번\t위도\t경도\n2\t35.3\t129\n\t33.58\t126.1");
  const map = placePinData(sites);
  assert.equal(map.pins!.length, 3);
  assert.deepEqual(map.pins![1], {...korea.pins![1], lon: 129, lat: 35.3});
  assert.deepEqual(map.pins![0], korea.pins![0]);
  assert.equal(sites.added, 1);
  assert.deepEqual(map.routes, korea.routes);
  const small = {...world, pins: [{lon: -1.3e-7, lat: 0, label: "경선"}]};
  assert.deepEqual(readPinData(small, pinDataText(small)).map, small);
});
test("one invalid row prevents partial changes and duplicate or stale indices never redirect a route", () => {
  const original = structuredClone(korea);
  for (const bad of [
    "기호,위도\n가,37.2",
    "lon,lat,lat\n120,37,38",
    "lon,lat,g\n120,37,1",
    "A,127,36\nB,34,129",
    "A,127,89°60′",
    "x,127,39,-1",
    "B,12,22",
    "4,181,43",
    "순번,기호,경도,위도\n1,A,127,37\n1,B,126,34",
    "순번,위도,경도\n3,34,126",
    "순번,위도,경도\n0,34,126",
    "A,127,37\n".repeat(1001),
  ]) {
    const rows = readPinData(korea, bad, true);
    assert(rows.errors.length > 0, bad.slice(0, 42));
    assert.equal(placePinData(rows), korea);
    assert.deepEqual(korea, original);
  }
  assert.match(readPinData(korea, "A,127,36\nB,34,129").errors[0], /^2행 .*순서/);
});
test("off-frame sites are visible in the preview; framing crosses the antimeridian without relocating points", () => {
  const text = "A,178,23\nB,-178,17";
  assert.equal(readPinData(world, text).outside, 2);
  const result = readPinData(world, text, true);
  assert.equal(result.outside, 0);
  const map = placePinData(result);
  assert(map.type === "worldMap");
  assert.equal(Math.abs(map.centralMeridian), 180);
  assert.equal(mapItems(map, []).length, 2);
  assert.equal(map.pins![0].lon, 178);
  assert.equal(map.pins![1].lon, -178);
  assert.equal(world.projection, "orthographic");
});
