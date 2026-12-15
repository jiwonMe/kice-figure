import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import type {WorldMapMark} from "../../src/maps/world-types.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {pinGauges} from "../../src/maps/pin-grips.js";
import {keyLayout} from "../../src/diagrams/key-geometry.js";
import {legendForMap, makeMapLegend} from "../../src/maps/map-key.js";

const page = {width: 660, height: 353};
const frame = {x: 12, y: 12, width: 395, height: 300};
test("a map key is centered at insertion, relayouts for longer captions and prints native hatching", async () => {
  const legend = makeMapLegend(285, 121);
  const {box} = keyLayout(legend);
  assert.ok(Math.abs(legend.x + box.x + box.width / 2 - 285) < 1e-6);
  assert.ok(Math.abs(legend.y + box.y + box.height / 2 - 121) < 1e-6);
  const e = legend.entries[0];
  e.pattern = {kind: "hatch", spacing: 4, angle: 45};
  e.height = 30;
  legend.title = "지역별 인구 증감률 분포";
  const withHeading = keyLayout(legend);
  assert.ok(withHeading.box.width > box.width && withHeading.box.height > box.height);
  assert.ok(withHeading.title!.y < -e.height / 2);
  const spec = assertFigureSchema({figureVersion: 1, marks: [legend]});
  const svg = await renderSVG(compileFigure(spec));
  assert.match(svg, /clipPath/);
  assert.doesNotMatch(svg, /NaN|Infinity|<image/);
});
test("distinct map symbols are sampled once and private labels are not turned into answers", () => {
  const m = legendForMap(
    {
      type: "worldMap",
      ...frame,
      equator: 175,
      centralMeridian: 110,
      scale: 2,
      countries: [
        {id: "410", fill: "#999", label: "한국"},
        {id: "392", fill: "#999", label: "일본"},
      ],
      pins: [
        {symbol: "star", label: "서울", lon: 127, lat: 37},
        {symbol: "star", label: "도쿄", lon: 139, lat: 35},
        {symbol: "none", label: "동해", lon: 131, lat: 37},
      ],
      routes: [{from: 0, to: 1, stroke: "#222"}],
    },
    page,
  );
  assert.deepEqual(
    m.entries.map((e) => e.symbol),
    ["swatch", "star", "line"],
  );
  assert.doesNotMatch(JSON.stringify(m), /한국|일본|서울|도쿄|동해/);
  const {box} = keyLayout(m);
  assert.ok(m.x + box.x >= frame.x + frame.width);
  assert.ok(m.x + box.x + box.width <= page.width);
  assertFigureSchema({figureVersion: 1, marks: [m]});
});
test("explicit statistical classes retain order, unused ranges and custom labels", () => {
  const classes = {
    breaks: [20, 40],
    colors: ["#ddd", "#aaa", "#888"],
    legend: {x: 0, y: 0, labels: ["하", "중", "상"]},
  };
  const m = legendForMap(
    {
      type: "koreaMap",
      level: "province",
      ...frame,
      classes,
      regions: [
        {id: "11", value: 0},
        {id: "41", value: 23},
      ],
    },
    page,
  );
  assert.deepEqual(
    m.entries.map((e) => e.text),
    classes.legend.labels,
  );
  assert.deepEqual(
    m.entries.map((e) => e.fill),
    classes.colors,
  );
});

test("only a complete card sequence produces a student-facing order key", async () => {
  function sample(...codes: string[]) {
    return legendForMap(
      {
        type: "worldMap",
        ...frame,
        equator: 175,
        centralMeridian: 110,
        scale: 2,
        pins: codes.map((badge, i) => ({lon: i + 110, lat: 35, label: "출제자 메모", card: {badge, width: 124}})),
      },
      page,
    );
  }
  const map = sample("3", "1", "2");
  const seq = map.entries.find((e) => e.symbol === "sequence");
  assert.ok(seq);
  assert.equal(seq.firstBadge, "1");
  assert.equal(seq.lastBadge, "3");
  const {indent, rows} = keyLayout(map);
  const row = rows.find((r) => r.entry === seq)!;
  assert.ok(indent > row.symbol / 2);
  assert.ok(row.symbolHeight < row.symbol / 2);
  assert.equal(rows[0].entry.symbol, "dot");
  const svg = await renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, page, marks: [map]})));
  assert.doesNotMatch(svg, /출제자|NaN|Infinity/);
  assert.match(svg, /순서/);
  for (const list of [["1"], ["1", "3"], ["1", "1"], ["1", "안내"]])
    assert.ok(!sample(...list).entries.some((e) => e.symbol === "sequence"));
});
test("capital dots preserve their white casing and relative size on both map and anonymous key", async () => {
  const pin = {
    symbol: "capital" as const,
    lon: 127,
    lat: 37,
    label: "한양",
    radius: 5,
    fill: "#421c36",
    coreRatio: 0.5,
  };
  const m: WorldMapMark = {
    type: "worldMap",
    ...frame,
    equator: 210,
    scale: 2,
    centralMeridian: 120,
    pins: [pin, {...pin, lon: 120, label: "금릉"}],
  };
  const key = legendForMap(m, page);
  assert.equal(key.entries.length, 1);
  const item = key.entries[0];
  assert.equal(item.text, "수도");
  assert.equal(item.symbol, "capital");
  assert.equal(item.size, 10);
  assert.equal(item.coreRatio, 0.5);
  assert.doesNotMatch(JSON.stringify(key), /한양|금릉/);
  const spec = assertFigureSchema({figureVersion: 1, marks: [m, key]});
  const svg = await renderSVG(compileFigure(spec));
  assert.equal(svg.match(/fill="#421c36"/g)?.length, 3);
  assert.doesNotMatch(svg, /NaN|Infinity|<image/);
  assert.throws(() => assertFigureSchema({figureVersion: 1, marks: [{...m, pins: [{...pin, coreRatio: 1.2}]}]}));
  assert.throws(() => assertFigureSchema({figureVersion: 1, marks: [{...key, entries: [{...item, coreRatio: -0.1}]}]}));
});
test("pin handles face inwards near frame edges and adjust only the selected compatible symbols", () => {
  const pin = {symbol: "capital" as const, lon: 127, lat: 37, label: "", radius: 4};
  const m: WorldMapMark = {
    type: "worldMap",
    ...frame,
    equator: 210,
    scale: 2,
    centralMeridian: 120,
    pins: [pin, {...pin, lon: 120}, {lon: 132, lat: 29, label: "", symbol: "star"}, {...pin, lat: 20, symbol: "none"}],
  };
  const origin = {x: 394, y: 299};
  const [outer, inner] = pinGauges(m, pin, origin, 1 / 2);
  assert.ok(outer.direction.x < 0 && inner.direction.y < 0);
  const all = m.pins!.map((_, i) => "pin:" + i);
  const width = dragMap(
    m,
    {part: outer.part, id: "pin:0", normal: outer.direction},
    origin,
    {x: 391.2, y: 299},
    all,
    true,
  );
  assert.deepEqual(
    width.pins!.map((q) => q.radius),
    [7, 7, 8, 4],
  );
  const core = dragMap(
    m,
    {part: inner.part, id: "pin:0", normal: inner.direction, scale: 2},
    origin,
    {x: 394, y: 295},
    all,
    true,
  );
  assert.deepEqual(
    core.pins!.map((q) => q.coreRatio),
    [0.8, 0.8, undefined, undefined],
  );
  assert.deepEqual(pinGauges(m, {...pin, symbol: "none"}, origin, 1), []);
  assert.equal(pinGauges(m, {...pin, symbol: "star"}, origin, 1).length, 1);
  assert.equal(dragMap(m, {part: "pinCore", id: "pin:0"}, origin, origin, []), m);
  assert.equal(dragMap(m, {part: "pinCore", id: "pin:0"}, origin, {x: 394, y: 250}, []).pins![0].coreRatio, 0);
  assert.equal(dragMap(m, {part: "pinCore", id: "pin:0"}, origin, {x: 394, y: 350}, []).pins![0].coreRatio, 1);
});
