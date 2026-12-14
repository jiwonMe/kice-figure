import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {mapTerms} from "../../src/assistant/geography.js";
import type {KoreaMapMark} from "../../src/maps/korea-map.js";
import type {WorldMapMark} from "../../src/maps/world-types.js";
import {mapItems, occupiedLabelBox, overlap} from "../../src/maps/map-labels.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {validateWind} from "../../src/maps/wind/model.js";
import {windLayout, windKey} from "../../src/maps/wind/geometry.js";
import {windControls} from "../../src/maps/wind/controls.js";
import {
  directionsOf,
  pasteWind,
  setWindValue,
  toggleWindKey,
  windTotal,
  windTable,
  withWind,
} from "../../src/maps/wind/edit.js";
import {windMap} from "../../src/maps/wind/preset.js";
import {detailMap} from "../../src/maps/world-enlargement.js";

const sample = () => windMap(300, 180, 1);
const row = (m: KoreaMapMark | WorldMapMark, i = 0) => m.pins![i].windRose!;
const near = (a: number, b: number) => assert(Math.abs(a - b) < 1e-5, a + " != " + b);
const doc = (m: KoreaMapMark | WorldMapMark) => ({
  figureVersion: 1 as const,
  page: {width: 620, height: 380},
  marks: [m],
});
test("both wind map comparisons retain 16 geographic bearings, paired stations and one shared scale", async () => {
  for (const [id, count] of [
    ["2026-JUN-hangukji-Q02-F01", 4],
    ["2025-SEP-hangukji-Q15-F01", 3],
  ] as const) {
    const spec = JSON.parse(readFileSync("examples/reference/" + id + ".figure.json", "utf8"));
    assertFigureSchema(spec);
    const maps: KoreaMapMark[] = spec.marks.filter((m: KoreaMapMark) => m.type === "koreaMap");
    const [a, b] = maps;
    assert.equal(maps.length, 2);
    assert.equal(a.pins!.length, count);
    assert.deepEqual(a.view, b.view);
    assert(windKey(a.windStyle));
    assert(!windKey(b.windStyle));
    assert.match(mapTerms(maps), /풍향별 관측/);
    const points = (m: KoreaMapMark) => m.pins!.map((p) => [p.lon, p.lat]);
    assert.deepEqual(points(a), points(b));
    for (const m of maps)
      for (const p of m.pins!) {
        assert.equal(p.windRose!.values.length, 16);
        assert(windTotal(p.windRose!) <= 100);
      }
    const svg = await renderSVG(compileFigure(spec));
    for (const name of ["북", "남", "서", "동", "풍향별", "백분율(%)"])
      assert(svg.replace(/<[^>]+>/g, "").includes(name), name);
    assert(!svg.includes("NaN"));
  }
});
test("directional chart uses the central zero and a shared scale with no hidden normalization", () => {
  const m = sample(),
    p = {values: [0, 5, 10, 11, 20, 9, 3, 7]};
  const g = windLayout({radius: 60}, p, {x: 30, y: 20});
  near(g.samples[0].y, -20);
  near(g.samples[2].x, 40);
  near(g.samples[4].y, 60);
  assert.equal(g.samples[7].name, "북서");
  const scaled = scaleMap(m, 1.8);
  assert.equal(scaled.windStyle!.radius, 63);
  near(scaled.windStyle!.legend!.x, m.windStyle!.legend!.x * 1.8);
  const observations = (m: KoreaMapMark) => m.pins!.map(({lon, lat, windRose}) => ({lon, lat, windRose}));
  assert.deepEqual(observations(scaled), observations(m));
  assert.deepEqual(scaled.view, m.view);
  const key = windKey(scaled.windStyle)!;
  near(key.r, 37 * 1.8);
  const bigger = windLayout({radius: 50}, {values: [0, 0, 0, 0, 26, 0, 0, 0]}, {x: 10, y: 30});
  assert(bigger.box.height > 100);
  assertFigureSchema(doc(m));
  assert.throws(() => assertFigureSchema(doc({...m, pins: [{...m.pins![0], windRose: {values: [1, 2, 3]}}]})));
  assert.throws(() => validateWind({...m, windStyle: undefined}), /공통 눈금/);
});
test("radial handles preserve stations, apply equal percentage-point changes across sites and support Alt", () => {
  const m = sample(),
    p = row(m),
    at = {x: 67, y: 18};
  const controls = windControls(m.windStyle!, p, at, 1.4);
  const value = controls.grips.find((q) => q.tip === 0)!;
  const next = dragMap(
    m,
    {part: "windValue", id: "pin:0", tip: 0},
    value,
    {x: value.x + 25, y: value.y - 3.2 * controls.g.px},
    ["pin:0", "pin:1"],
    true,
  );
  for (const i of [0, 1]) {
    near(row(next, i).values[0], row(m, i).values[0] + 3);
    assert.deepEqual(row(next, i).values.slice(1), row(m, i).values.slice(1));
    assert.equal(m.pins![i].lon, next.pins![i].lon);
  }
  assert.deepEqual(row(next, 2), row(m, 2));
  const lock = dragMap(
    m,
    {part: "windValue", id: "pin:0", tip: 0},
    value,
    {x: value.x, y: value.y - 10},
    [],
    false,
    true,
  );
  near(windTotal(row(lock)), windTotal(p));
  assert(row(lock).values[0] > p.values[0]);
  const shifted = dragMap(m, {part: "wind", id: "pin:1"}, at, {x: 100, y: 22}, [], true);
  assert.equal(row(shifted, 1).dx, 33);
  assert.equal(row(shifted, 1).dy, 0);
  assert.equal(row(m, 1).dx, undefined);
  assert.equal(controls.grips.filter((q) => q.part === "windValue").length, 16);
});
test("tabular input is atomic and supports 8 or 16 bearings, headings and transposed rows", () => {
  const m = sample(),
    ids = ["pin:2", "pin:1"];
  const n = pasteWind(
    m,
    ids,
    "북\t9\t15\n북동\t0\t0\n동\t8%\t1\n남동\t10\t1\n남\t2\t3\n남서\t1\t8\n서\t7\t7\n북서\t1\t2",
  );
  assert.deepEqual(row(n, 2).values, [9, 0, 8, 10, 2, 1, 7, 1]);
  assert.equal(row(n, 1).values[0], 15);
  assert.deepEqual(pasteWind(n, ids, windTable(m, ids)), m);
  const p = row(m);
  near(windTotal(directionsOf(p, 8)), windTotal(p));
  assert.deepEqual(directionsOf(directionsOf(row(n, 2), 16), 8), row(n, 2));
  assert.throws(() => pasteWind(m, ids, "2 3"), /2곳/);
  assert.throws(() => pasteWind(m, [ids[0]], "50 0 0 0 0 -3 1 9"), /6열/);
  near(windTotal(setWindValue(p, 0, 96, true)), windTotal(p));
});
test("station charts and the common key avoid existing site labels and one another", () => {
  const m = sample();
  const pins = m.pins!.map((p, i) => ({...p, windRose: undefined, label: ["A", "B", "C"][i]}));
  const next = toggleWindKey(withWind({...m, pins}, ["pin:0", "pin:1", "pin:2"], true), true);
  const points = mapItems(next, []);
  const taken = [...points.map(occupiedLabelBox), windKey(next.windStyle)!.box];
  for (const q of points) {
    const b = windLayout(next.windStyle!, q.pin!.windRose!, q).box;
    for (const box of taken) near(overlap(b, box), 0);
    taken.push(b);
  }
});

test("world-map stations share rose style and enlarged areas cannot duplicate the common legend", () => {
  const base: WorldMapMark = {
    type: "worldMap",
    x: 0,
    y: 0,
    width: 520,
    height: 250,
    equator: 125,
    centralMeridian: 0,
    scale: 1.38,
    pins: [{lon: 10, lat: 0, label: "A"}],
    enlargements: [{lon: 10, lat: 0, x: 0, y: 0, width: 70, height: 53, zoom: 2}],
  };
  const m = toggleWindKey(withWind(base, ["pin:0"], true), true) as WorldMapMark;
  assertFigureSchema(doc(m));
  assert(windKey(m.windStyle));
  assert(!windKey(detailMap(m, m.enlargements![0]).windStyle));
  assert(!withWind(m, ["pin:0"], false).windStyle);
});
