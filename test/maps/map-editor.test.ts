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
import {layerResize} from "../../src/workspace/layer-resize.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {composeKorea, recomposeKorea} from "../../src/maps/map-compose.js";
import {inBox, dragMap} from "../../src/maps/map-drag.js";
import {legendBox, scaleBox} from "../../src/maps/map-labels.js";
import {regionFill} from "../../src/maps/map-regions.js";
const korea: KoreaMapMark = {type: "koreaMap", x: 0, y: 0, width: 340, height: 300, level: "city", fontSize: 14};
test("the Jeju inset may fit the main island while preserving both cities, map scale and print borders", () => {
  const box = {area: "jeju" as const, width: 80, height: 50, x: 251, y: 238, padding: 5};
  const full = {...korea, frameWidth: 1.25, insets: [box]};
  const main = {...full, insets: [{...box, mainIsland: true}]};
  const simple = koreaLayout(main),
    original = koreaLayout(full);
  const jeju = (map: typeof simple) => map.paths.filter((r) => r.id.startsWith("50"));
  assert.equal(jeju(simple).length, 2);
  assert(jeju(simple).every((p) => p.x > box.x && p.y > box.y && p.x < 331 && p.y < 288));
  assert(jeju(simple).every((p) => p.d.split("M").length === 2));
  assert(jeju(original).some((p) => p.d.split("M").length > 2));
  assert.deepEqual(simple.view, original.view);
  assert.equal(scaleMap(main, 2).frameWidth, 2.5);
  assert.equal(koreaMap(main).marks!.filter((q) => q.type === "rect").length, 2);
});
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

test("automatic fitting clears legends, scale and island insets without moving a hand-framed view", () => {
  const m: KoreaMapMark = {
    ...korea,
    width: 250,
    height: 238,
    insets: [
      {area: "ulleung", x: 208, y: 8, width: 33, height: 33},
      {area: "dokdo", x: 208, y: 46, width: 33, height: 33},
      {area: "jeju", x: 181, y: 193, width: 61, height: 37},
    ],
    scaleBar: {x: 10, y: 226, km: 100, fontSize: 12},
    classes: {breaks: [10, 20, 30], colors: ["#fff", "#ddd", "#aaa", "#888"], legend: {x: 6, y: 6, fontSize: 10}},
  };
  const f = composeKorea(m);
  assert.ok(f.view);
  const fixtures = [...f.insets!, scaleBox(f)!, legendBox(f)!];
  let points = 0;
  koreaLayout(f).footprint((x, y) => {
    ++points;
    assert.ok(x >= 5.9 && y >= 5.9 && x <= 244.1 && y <= 232.1);
    assert.ok(!fixtures.some((b) => inBox({x, y}, b)));
  });
  assert.ok(points > 500);
  assert.deepEqual(composeKorea(f), f);
  const adjusted = {...f, view: {...f.view, km: f.view.km * 1.8}};
  assert.equal(recomposeKorea(adjusted, {...adjusted, classes: undefined}).view, adjusted.view);
  assert.deepEqual(recomposeKorea(f, {...f, classes: undefined}), composeKorea({...f, classes: undefined}));
});
test("map grips keep labels, positions, scale units and ellipse axes independently editable", () => {
  const a = {x: 0, y: 0},
    b = {x: 18, y: -5};
  const base = {
    ...korea,
    regions: [
      {id: "11", label: "A"},
      {id: "26", label: "B"},
    ],
    insets: [{area: "jeju" as const, x: 220, y: 231, width: 82, height: 54}],
    scaleBar: defaultBar(korea),
  };
  const drag = (part: Parameters<typeof dragMap>[1]["part"], id = "", shift = false, alt = false) =>
    dragMap(base, {part, id}, a, b, ["11", "26"], shift, alt) as KoreaMapMark;
  assert.ok(drag("label", "11", true).regions!.every((r) => r.dx === 18 && r.dy === 0 && r.leader));
  assert.ok(!drag("label", "11", false, true).regions![0].leader);
  const box = drag("corner", "jeju").insets![0];
  assert.ok(Math.abs(box.width / box.height - 82 / 54) < 0.001);
  assert.equal(drag("corner", "jeju", true).insets![0].height, 49);
  assert.equal(drag("scale").scaleBar!.km, base.scaleBar.km);
  assert.ok(drag("km", "", false, true).scaleBar!.km > base.scaleBar.km);
  const p = {lon: 132, lat: 0, label: "P", area: {rx: 6, ry: 9, angle: 90}};
  const m = {...world, pins: [p]};
  const after = dragMap(m, {part: "rx", id: "pin:0"}, a, b, []) as WorldMapMark;
  assert.deepEqual(after.pins![0].area, {...p.area, rx: 1});
  const moved = dragMap(m, {part: "point", id: "pin:0"}, a, b, [], true) as WorldMapMark;
  assert.equal(moved.pins![0].lat, 0);
  assert.ok(moved.pins![0].lon > p.lon);
  assert.deepEqual(moved.pins![0].area, p.area);
});

test("scaling a mixed group reflows paper lengths while keeping real distances and observations fixed", () => {
  const a: KoreaMapMark = {
    ...composeKorea(korea),
    scaleBar: defaultBar(korea),
    classes: {breaks: [12], colors: ["white", "gray"], legend: {x: 2, y: 5}},
    regions: [{id: "11", label: "A", dx: 8, value: 15}],
  };
  const b: WorldMapMark = {
    ...world,
    x: 340,
    y: 5,
    pins: [{lon: 150, lat: 8, label: "P", area: {rx: 10, ry: 20, angle: 34}}],
  };
  const group = layerResize(
    {marks: [a, b]},
    ["0", "1"],
    new Map([
      ["0", {x: 0, y: 0, w: 340, h: 300}],
      ["1", {x: 340, y: 5, w: 440, h: 222}],
    ]),
  )!;
  assert.ok(group.uniform);
  const [[, ra], [, rb]] = group.apply({x: 10, y: 20, w: 390, h: 150});
  const ka = ra as KoreaMapMark,
    wb = rb as WorldMapMark;
  assert.deepEqual([ka.x, ka.y, wb.x, wb.y], [10, 20, 180, 22.5]);
  assert.deepEqual(ka.view, a.view);
  assert.equal(ka.scaleBar?.km, a.scaleBar?.km);
  assert.equal(ka.classes?.legend?.y, 2.5);
  assert.equal(ka.regions?.[0].value, 15);
  assert.equal(ka.regions?.[0].dx, 4);
  assert.deepEqual(wb.pins?.[0].area, {rx: 5, ry: 10, angle: 34});
  assert.deepEqual(wb.pins?.[0].lon, b.pins?.[0].lon);
  const old = mapProjection(b)([150, 8])!;
  assert.deepEqual(
    mapProjection(wb)([150, 8])!,
    old.map((x) => x / 2),
  );
  assert.deepEqual(wb, {...scaleMap(b, 0.5), x: 180, y: 22.5});
  assert.equal(b.pins![0].area!.ry, 20);
});
