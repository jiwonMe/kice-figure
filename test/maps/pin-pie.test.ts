import test from "node:test";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {TextSources} from "../../src/print/text-source.js";
import type {KoreaMapMark} from "../../src/maps/korea-map.js";
import type {WorldMapMark} from "../../src/maps/world-types.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {changeSeries, pastePies, pieData, renameSeries, setPies, withPieKey} from "../../src/maps/pie-edit.js";
import {pieControls} from "../../src/maps/pie-controls.js";
import {labelIssues, mapItems} from "../../src/maps/map-labels.js";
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

test("drag targets clear the 0.6% port label and collisions use printed circles and labels", () => {
  const m = port(),
    items = mapItems(m, []);
  const grips = pieControls(m.pieStyle!, m.pins![0].pie!, items[0], 1.286).grips;
  const tiny = grips.find((g) => g.part === "pieValue" && g.tip === 3)!;
  assert.equal(tiny.value, "0.6");
  for (const g of grips.filter((g) => g.part === "pieAngle" || g.part === "pieEdge"))
    assert(Math.abs(tiny.x - g.x) > tiny.width! / 2 + 5 || Math.abs(tiny.y - g.y) > tiny.height! / 2 + 5, g.title);
  assert.equal(labelIssues(m, items).size, 0);
  const move = dragMap(m, {part: "pie", id: "pin:0"}, {x: 8, y: 9}, {x: 11, y: 48}, ["pin:0", "pin:2"], true);
  for (const i of [0, 2]) {
    const p = move.pins![i],
      q = m.pins![i];
    assert.equal(p.lon, q.lon);
    assert.equal(p.lat, q.lat);
    near(p.pie!.dx, q.pie!.dx);
    near(p.pie!.dy, q.pie!.dy + 39);
  }
  assert.equal(move.pins![1], m.pins![1]);
  assert(labelIssues(move, mapItems(move, [])).get("pin:1")?.includes("원그래프 겹침"));
});

test("composition tables follow selection order and reject incomplete, negative and all-zero rows atomically", () => {
  const m = port(),
    ids = ["pin:1", "pin:0"];
  const old = pieData(m, ids);
  assert.throws(() => pastePies(m, ids, "20,40,0,40"), /2행/);
  assert.throws(() => pastePies(m, ids, "20,40,0\n0,0,0,0"), /4개/);
  assert.throws(() => pastePies(m, ids, "20,40,0,40\n0,0,0,0"), /양수/);
  assert.throws(() => pastePies(m, ids, "20,40,0,40\n1,-1,0,0"), /2행 2열/);
  assert.equal(pieData(m, ids), old);
  const a = pastePies(m, ids, "0\t5\t5\t2\n20%\t8.9%\t50%\t21.1%");
  assert.equal(pieData(a, ids), "0\t5\t5\t2\n20\t8.9\t50\t21.1");
  assert.equal(a.pins![2], m.pins![2]);
  const changed = changeSeries(a);
  assert(changed.pins!.every((q) => q.pie?.slices[4].value === 0));
  assert.equal(pieData(changeSeries(changed, 4), ids), pieData(a, ids));
  assert.equal(changeSeries(a, 0).pieStyle?.series[0].text, "B");
});

test("create, rename and remove charts without covering a site with the new key or moving geographic anchors", () => {
  const keys = ["pin:0", "pin:1", "pin:2"];
  const m = setPies(port(), keys, "remove");
  assert.equal(m.pieStyle, undefined);
  const charts = setPies(m, keys, "add");
  const next = withPieKey(charts, true);
  const key = pieKey(next.pieStyle)!.box;
  assert(!labelIssues(next, mapItems(next, [])).size);
  const edited = renameSeries(next, 1, "원료");
  const after = pieKey(edited.pieStyle)!.box;
  const side = key.x + key.width / 2 > m.width / 2 ? 1 : 0;
  assert(Math.abs(key.x + key.width * side - after.x - after.width * side) < 0.003);
  assert.equal(edited.pieStyle?.series[1].text, "원료");
  assert.equal(setPies(edited, ["pin:1"], "remove").pins![1].pie, undefined);
  assert.deepEqual(setPies(edited, keys, "remove"), m);
});
