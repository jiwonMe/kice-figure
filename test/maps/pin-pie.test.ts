import test from "node:test";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {TextSources} from "../../src/print/text-source.js";
import type {KoreaMapMark} from "../../src/maps/korea-map.js";
import type {WorldMapMark} from "../../src/maps/world-types.js";
import {mapItems} from "../../src/maps/map-labels.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {mapTerms} from "../../src/assistant/geography.js";
import {pieKey, pieLayout} from "../../src/maps/pie-geometry.js";
import {validatePies} from "../../src/maps/pin-pie.js";
import {detailMap, overviewMap} from "../../src/maps/world-enlargement.js";
const port = (): KoreaMapMark =>
  JSON.parse(readFileSync("examples/reference/2027-CSAT-hangukji-Q09-F01.figure.json", "utf8")).marks[0];
const document = (m: KoreaMapMark | WorldMapMark) => ({
  figureVersion: 1 as const,
  page: {width: m.width, height: m.height},
  marks: [m],
});
const near = (a: number, b: number) => assert(Math.abs(a - b) < 0.0001, a + " vs " + b);

test("port shares, units and common legend remain data-bound with editable print labels", async () => {
  const m = port();
  const d = document(m);
  assertFigureSchema(d);
  const sources: TextSources = new Map();
  compileFigureInput(d, undefined, sources);
  const paths = new Set([...sources.values()].map((p) => p.join("/")));
  for (const path of ["pins/0/pie/center/text", "pins/1/pie/slices/2/text", "pieStyle/series/3/text"])
    assert(paths.has("marks/0/" + path), path);
  const svg = await renderSVG(compileFigure(d));
  for (const word of ["17,487", "75,484", "59,893", "60.0", "0.6", "65.2", "화학공업 생산품"])
    assert(svg.includes(word), word);
  assert(!svg.includes("<image"));
  assert.match(mapTerms([m]), /원그래프.*화학공업 생산품/);
  for (const q of mapItems(m, [])) {
    const l = pieLayout(m.pieStyle!, q.pin!.pie!, q.x, q.y);
    near(l.sum, 100);
    near(
      l.arcs.reduce((t, a) => t + a.span, 0),
      360,
    );
    assert.equal(l.arcs.filter((a) => a.label?.text.includes("(%)")).length, 1);
  }
});

test("sizing the print scales offsets, legends and patterns while preserving shares and geographic coordinates", () => {
  const m = port();
  const next = scaleMap(m, 1.5);
  const s = m.pieStyle!,
    t = next.pieStyle!;
  const key = pieKey(s)!.box,
    other = pieKey(t)!.box;
  for (const k of ["x", "y", "height"] as const) near(other[k], key[k] * 1.5);
  // Native font advances are rounded to fractions of a pixel.
  assert(Math.abs(other.width - key.width * 1.5) < 0.05);
  near(t.series[1].pattern!.size!, s.series[1].pattern!.size! * 1.5);
  for (const [i, p] of next.pins!.entries()) {
    const q = m.pins![i];
    assert.equal(q.lon, p.lon);
    assert.equal(q.lat, p.lat);
    assert.deepEqual(
      q.pie!.slices.map((u) => u.value),
      p.pie!.slices.map((u) => u.value),
    );
    const a = pieLayout(s, q.pie!, 0, 0),
      b = pieLayout(t, p.pie!, 0, 0);
    near(b.center.x, a.center.x * 1.5);
    near(b.center.y, a.center.y * 1.5);
    near(b.arcs[0].label!.dy!, a.arcs[0].label!.dy! * 1.5);
  }
});

test("hidden categories keep their index, small shares leave the ring, and missing charts create no data", async () => {
  const m: WorldMapMark = {
    type: "worldMap",
    x: 0,
    y: 0,
    width: 510,
    height: 269,
    equator: 132,
    centralMeridian: 0,
    scale: 1.3,
    pieStyle: port().pieStyle,
    pins: [
      {lon: 0, lat: 0, label: "", pie: {dx: 129, dy: -6, slices: [0, 5, 2, 93].map((value) => ({value}))}},
      {lon: -20, lat: 4, label: "Y"},
    ],
  };
  const p = m.pins![0].pie!;
  const geom = pieLayout(m.pieStyle!, p, 0, 0);
  assert.deepEqual(
    geom.arcs.map((a) => a.index),
    [1, 2, 3],
  );
  assert(geom.arcs[0].label?.leader && geom.arcs[1].label?.leader);
  const svg = await renderSVG(compileFigure(assertFigureSchema(document(m))));
  assert.match(svg, />93\.0</);
  const detail = {lon: 0, lat: 0, x: 0, y: 0, width: 110, height: 99, zoom: 2};
  assert(!detailMap(m, detail).pieStyle?.legend);
  assert(!overviewMap({...m, enlargements: [detail]}).pins![0].pie);
  p.slices.pop();
  assert.throws(() => validatePies(m), /항목 수/);
  p.slices = [0, 0, 0, 0].map((value) => ({value}));
  assert.throws(() => validatePies(m), /양수/);
  p.slices[2].value = -2;
  assert.throws(() => assertFigureSchema(document(m)));
});
