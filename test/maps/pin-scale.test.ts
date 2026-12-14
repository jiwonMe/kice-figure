import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {TextSources} from "../../src/print/text-source.js";
import type {KoreaMapMark} from "../../src/maps/korea-map.js";
import type {WorldMapMark} from "../../src/maps/world-map.js";
import {mapItems} from "../../src/maps/map-labels.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {pinDataText, readPinData} from "../../src/maps/pin-data.js";
import {pinCircle, pinScaleEntries, scaledPin, validatePinScale, type PinScale} from "../../src/maps/pin-scale.js";
import {makePinScale, updateBands} from "../../src/maps/pin-scale-edit.js";
import {pinLegendLayout} from "../../src/maps/pin-legend.js";
import {recordSheet} from "../../src/workspace/sheet.js";
const korea: KoreaMapMark = {
  type: "koreaMap",
  x: 8,
  y: 8,
  width: 355,
  height: 427,
  level: "province",
  regions: [],
  fontSize: 14,
};
const world: WorldMapMark = {
  type: "worldMap",
  x: 8,
  y: 8,
  width: 445,
  height: 235,
  centralMeridian: 0,
  scale: 1.2,
  equator: 116,
  equatorSide: "right",
};
const bands: PinScale = {
  mode: "bands",
  bands: [
    {min: 10, radius: 3, fill: "#fff"},
    {min: 200, radius: 5, fill: "#999"},
    {min: 1000, radius: 9, fill: "#333", label: "대도시"},
  ],
  legend: {title: "인구 규모", unit: "(만 명)", fontSize: 12},
};
const p = {lon: 126.98, lat: 37.57, label: "A", radius: 2};
const m: KoreaMapMark = {
  ...korea,
  pinScale: bands,
  pins: [
    {...p, value: 200},
    {label: "B", lon: 129.08, lat: 35.18, band: 3},
  ],
};

test("geographic circle areas track values and keep authored sizes, labels, zeroes and blank observations distinct", () => {
  const pinScale: PinScale = {mode: "area", referenceRadius: 8, referenceValue: 100, legend: {}};
  const result = readPinData(
    korea,
    "기호,경도,위도,값\nA,126.98,37.57,100\nB,129.08,35.18,400\nC,126.84,35.15,0\nD,127.38,36.3,",
  );
  assert.deepEqual(result.errors, []);
  assert.equal(result.map.pinScale!.mode, "area");
  const map = {...result.map, pinScale};
  assert.deepEqual(
    mapItems(map, []).map((q) => q.row.radius),
    [8, 16, 0, 5],
  );
  assert.equal(scaledPin(map, p), p);
  assert.equal(scaledPin(map, {...p, value: 0}).symbol, "none");
  const larger = dragMap(map, {part: "pinRadius", id: "pin:0"}, {x: 10, y: 3}, {x: 12.1, y: 16}, [], true);
  assert.deepEqual(larger.pins, map.pins);
  assert.deepEqual(
    mapItems(larger, []).map((q) => q.row.radius),
    [10, 20, 0, 5],
  );
  assert.deepEqual(
    pinLegendLayout(larger)!.entries.map((t) => t.radius),
    [10, 5, 2.5],
  );
  assert.equal(pinScale.referenceRadius, 8);
  assert.throws(() => validatePinScale({...map, pins: [{...p, value: 1e50}]}), /기준값/);
});

test("symbol classes include their lower bound and share the legend without inventing city totals", () => {
  assert.deepEqual(
    [9, 10, 199.99, 200, 999.9, 1000].map((value) => pinCircle(bands, {...p, value})!.radius),
    [0, 3, 3, 5, 5, 9],
  );
  assert.deepEqual(
    pinScaleEntries(bands).map((t) => t.label),
    ["대도시", "200 ~ 1,000 미만", "10 ~ 200 미만"],
  );
  const next = dragMap(m, {id: "pin:0", part: "pinRadius"}, {x: 10, y: 3}, {x: 13, y: 0}, []);
  assert.deepEqual(
    pinLegendLayout(next)!.entries.map((t) => t.radius),
    [9, 8, 3],
  );
  assert(!("value" in next.pins![1]));
  const k = pinLegendLayout(next)!;
  const moved = dragMap(next, {id: "", part: "pinLegend"}, {x: 0, y: 0}, {x: -20, y: 16}, [], true);
  const at = pinLegendLayout(moved)!;
  assert(Math.abs(at.x - k.x + 20) < 0.01 && Math.abs(at.y - k.y) < 0.01);
  const twice = scaleMap(moved, 2);
  const key = pinLegendLayout(twice)!;
  assert.deepEqual(
    key.entries.map((t) => t.radius),
    [18, 16, 6],
  );
  assert.equal(key.x, at.x * 2);
  assert.deepEqual(twice.pins, [
    {...m.pins![0], radius: 4, dy: -36},
    {...m.pins![1], radius: 10, dy: -36},
  ]);
  assert.throws(() => makePinScale(m, "area"), /구간/);
  assert.throws(() => validatePinScale({...m, pinScale: updateBands(bands, 2)}), /구간 번호/);
  assert.throws(
    () => validatePinScale({...m, pinScale: {...bands, bands: [bands.bands[0], bands.bands[0]]}}),
    /작은 값/,
  );
  assert.throws(() => validatePinScale({...m, pins: [{...p, band: 1, value: 2}]}), /하나만/);
});

test("CSV, TSV and data cells retain a published range but reject conflicting observations", () => {
  const csv = "경도,위도,구간\n-58,-34,1\n-71,-33,4";
  const parsed = readPinData(world, csv, true, "area");
  assert.deepEqual(parsed.errors, []);
  const s = parsed.map.pinScale!;
  assert(s.mode === "bands" && s.bands.length === 4);
  assert.equal(s.bands[3].label, "4구간");
  const data = readPinData(m, pinDataText(m));
  assert.deepEqual(data.errors, []);
  assert.deepEqual(data.map.pins, m.pins);
  const table = "경도,위도,값,구간\n128,36,";
  for (const ends of ["-1,", "3,2", ",0", ",1.2", ",10", ",4"]) {
    const err = readPinData(m, table + ends);
    assert(err.errors.length);
    assert.equal(err.map, m);
  }
  assert.equal(readPinData(korea, table + '"12,500",').map.pins![0].value, 12500);
  const sheet = recordSheet({figureVersion: 1, marks: [m]}, ["marks", 0, "pins"], "pins")!;
  const pos = {row: 1, col: sheet.headers.indexOf("값")};
  assert.throws(() => sheet.write(pos, [["500", "3"]]), /하나만/);
  const pins = sheet.write(pos, [["500"]])[0][1] as typeof m.pins;
  assert.equal(pins![1].value, 500);
  assert.equal(pins![1].band, undefined);
});

test("linked legend and point labels stay editable in both map compilers", async () => {
  for (const map of [m, {...world, pinScale: bands, pins: m.pins}]) {
    const doc = assertFigureSchema({figureVersion: 1, page: {width: 480, height: 460}, marks: [map]});
    const labels: TextSources = new Map();
    compileFigureInput(doc, new Map(), labels);
    const paths = new Set(Array.from(labels.values(), (p) => p.join(".")));
    for (const k of [
      "pins.0.label",
      "pins.1.label",
      "pinScale.legend.title",
      "pinScale.legend.unit",
      "pinScale.bands.1.label",
      "pinScale.bands.2.label",
    ])
      assert(paths.has("marks.0." + k), k);
    const svg = await renderSVG(compileFigure(doc));
    assert(!/NaN|Infinity/.test(svg));
    assert.match(svg, /대도시/);
  }
});
