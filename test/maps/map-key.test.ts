import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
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
