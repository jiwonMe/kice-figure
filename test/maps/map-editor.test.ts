import assert from "node:assert/strict";
import test from "node:test";
import {koreaLayout, koreaMap, type KoreaMapMark} from "../../src/maps/korea-map.js";
import {mapProjection, worldPaths, worldMap, type WorldMapMark} from "../../src/maps/world-map.js";
import {
  fitWorld,
  mapSymbols,
  moveMap,
  removeMapItems,
  rowsOf,
  defaultBar,
  frameKorea,
  worldViews,
} from "../../src/maps/map-edit.js";
import {readMapData, mapDataText, mapBreaks} from "../../src/maps/map-data.js";
import {mapPlaces, searchPlaces} from "../../src/maps/map-places.js";
import {labelIssues, mapItems, arrangeLabels, changeLabels, nudgeLabels} from "../../src/maps/map-labels.js";
import {regionFill} from "../../src/maps/map-regions.js";
const korea: KoreaMapMark = {type: "koreaMap", x: 0, y: 0, width: 340, height: 300, level: "city", fontSize: 14};
const world: WorldMapMark = {
  type: "worldMap",
  x: 0,
  y: 0,
  width: 440,
  height: 222,
  scale: 1.25,
  centralMeridian: 132,
  equator: 126,
  fontSize: 15,
};

test("region lookup disambiguates names by province and resolves padded world codes", () => {
  const places = mapPlaces(korea);
  assert.equal(searchPlaces(places, "고성군", true).length, 2);
  assert.deepEqual(
    searchPlaces(places, "강원도 고성군", true).map((p) => p.id),
    ["51820"],
  );
  assert.equal(searchPlaces(places, "경남 고성군", true).length, 1);
  assert.equal(searchPlaces(places, "충북 청주시")[0].id, "43110");
  for (const q of ["터키", "TR", "792", "튀르키예"]) assert.equal(searchPlaces(mapPlaces(world), q, true)[0].id, "792");
  assert.equal(searchPlaces(mapPlaces(world), "한국", true)[0].id, "410");
});
test("bulk data is atomic, numeric zero is significant and out-of-scope or ambiguous text never silently remaps", () => {
  const data = "지역\t값\t기호\r\n서울\t0\tA\r\n청주시\t1,234\tB\r\n대구\t18\t(가)";
  const {map, errors} = readMapData(korea, data);
  assert.deepEqual(errors, []);
  assert.deepEqual(
    rowsOf(map).map((r) => [r.id, r.value, r.label]),
    [
      ["11", 0, "A"],
      ["43110", 1234, "B"],
      ["27", 18, "(가)"],
    ],
  );
  assert.ok(map.classes?.legend);
  assert.equal(regionFill(rowsOf(map)[0], map.classes), map.classes.colors[0]);
  assert.deepEqual(rowsOf(readMapData(korea, mapDataText(map)).map), rowsOf(map));
  assert.deepEqual(mapBreaks([-3, 0, 10, 11, 23, 23], 3, "quantile"), [0, 11]);
  assert.doesNotThrow(() => koreaMap(map as KoreaMapMark));
  for (const bad of ["고성군,5", "청주시,5\n충북 청주시,3", "청주시,51\n서울,NaN", "괴산군,값,기호,4"]) {
    const result = readMapData(korea, bad);
    assert.ok(result.errors.length, bad);
    assert.equal(result.map, korea);
  }
  assert.equal(readMapData({...korea, province: "11"}, "청주시,1").errors.length, 1);
  assert.equal(readMapData(world, "국가,기호,값\n36,X,7").entries.get("036")?.label, "X");
  assert.equal(readMapData(world, "국가,기호\n미국,B").map.classes, undefined);
});
test("geographic view edits retain the cursor's ground point through rotated national and conic frames", () => {
  const p = {x: 201, y: 103},
    to = {x: 192, y: 122};
  const map = {...korea, view: {...koreaLayout(korea).view, rotation: 29}};
  const ground = koreaLayout(map).transform.invert([p.x, p.y])!;
  const edited = moveMap(map, p, to, 1.72) as KoreaMapMark;
  const [x, y] = koreaLayout(edited).transform(ground)!;
  assert.ok(Math.hypot(to.x - x, to.y - y) < 0.0001);
  const bar = defaultBar(map);
  assert.ok(bar.km > 0 && bar.km * koreaLayout(map).scale < map.width * 0.25);
  for (const projection of ["conic", "miller", "equirectangular"] as const) {
    const m = fitWorld({...world, projection}, "동아시아");
    const pt = mapProjection(m).invert!([p.x, p.y])!;
    const next = moveMap(m, p, to, 1.72) as WorldMapMark;
    const [x, y] = mapProjection(next)(pt)!;
    assert.ok(Math.hypot(to.x - x, to.y - y) < 0.0001, projection);
  }
  for (const key of Object.keys(worldViews)) {
    const m = fitWorld(world, key);
    assert.ok(Number.isFinite(m.scale + m.equator) && m.scale > 0);
  }
  const alone = frameKorea({...korea, insets: [{area: "jeju", x: 0, y: 0, width: 20, height: 20}]}, ["50110"]);
  assert.equal(koreaLayout(alone).paths.length, 1);
});
test("sequence, multi-move and collision layout work across country, city and point labels", () => {
  const paths = ["11", "26", "27", "28"].map((id, i) => ({id, x: i === 3 ? 15 : 100 + i * 3, y: 100}));
  const ids = paths.map((x) => x.id);
  const m = changeLabels(korea, ids, (_, i) => ({label: mapSymbols(korea, "latin", 4)[i]}));
  assert.deepEqual(mapSymbols(m, "latin", 2), ["E", "F"]);
  assert.deepEqual(mapSymbols(m, "latin", 2, ["11", "27"]), ["A", "C"]);
  assert.deepEqual(mapSymbols(m, "korean", 2), ["(가)", "(나)"]);
  assert.equal(mapSymbols(m, "latin", 23).at(-1), "AA");
  assert.equal(labelIssues(m, mapItems(m, paths)).size, 3);
  const clean = arrangeLabels(m, mapItems(m, paths), ids.slice(0, 2));
  assert.equal(labelIssues(clean, mapItems(clean, paths)).size, 0);
  assert.deepEqual(rowsOf(clean)[2], rowsOf(m)[2]);
  const shifted = nudgeLabels(m, ids.slice(2), 20, -5, true);
  assert.equal(rowsOf(shifted)[2].leader, true);
  assert.equal(rowsOf(shifted)[1].dx, undefined);
  const pins = [0, 1, 2, 3].map((i) => ({lon: 126, lat: 37, label: "P" + i}));
  const connected = {
    ...world,
    pins,
    routes: [
      {from: 0, to: 1},
      {from: 0, to: 2},
      {from: 3, to: 2},
    ],
  };
  const after = removeMapItems(connected, ["pin:1"]) as WorldMapMark;
  assert.deepEqual(after.routes, [
    {from: 0, to: 1},
    {from: 2, to: 1},
  ]);
  assert.equal(after.pins![1].label, "P2");
  const moved = nudgeLabels(after, ["410", "pin:1"], 12, 16) as WorldMapMark;
  assert.equal(moved.pins![1].dy, -2);
  assert.equal(moved.countries![0].dy, 16);
});
test("world editor and renderer use identical geographic points, including symbols without labels", () => {
  const m = fitWorld({...world, countries: [{id: "410", radius: 3}]}, "동아시아");
  const pos = worldPaths(m, ["410"])[0];
  assert.ok(pos.d.startsWith("M"));
  const mark = worldMap(m).marks!.find((k) => k.type === "symbol")!;
  const enc = mark.encode?.update as Record<string, {value: number}>;
  assert.equal(pos.x, enc.x.value);
  assert.equal(pos.y, enc.y.value);
});
