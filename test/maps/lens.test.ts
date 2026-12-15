import assert from "node:assert/strict";
import test from "node:test";
import type {KoreaMapMark} from "../../src/maps/korea-map.js";
import {koreaLayout} from "../../src/maps/korea-geography.js";
import {koreaProjector} from "../../src/maps/pin-coordinates.js";
import {moveMap} from "../../src/maps/map-edit.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {lensAt, lensMap, lensSource, lensPosition, lensLinks} from "../../src/maps/lens/geometry.js";
import {addLens, removeLens, lensSelection, zoomLens} from "../../src/maps/lens/edit.js";
import {cardViewport} from "../../src/maps/card-edit.js";
import {compileFigureInput} from "../../src/compile.js";
import {renderSVG} from "../../src/index.js";

const m: KoreaMapMark = {
  type: "koreaMap",
  x: 0,
  y: 0,
  width: 440,
  height: 360,
  level: "city",
  provinces: ["11", "28", "41"],
  regions: [{id: "41270", fill: "#9c9c9c", label: "A"}],
  view: {east: 960000, north: 1940000, km: 170, rotation: 14},
};
const close = (x: number, y: number, eps = 1e-4) => assert(Math.abs(x - y) < eps, x + " != " + y);
const s = lensSelection(["41270"], koreaLayout(m).paths, [])!;
const sheet = addLens(m, s, true);
const q = sheet.lenses![0];

test("the detail reprojects the authored map and follows the ground position through pan, zoom and uniform resizing", async () => {
  const before = lensSource(sheet, q);
  close(before.x, s.x + s.width / 2);
  close(before.y, s.y + s.height / 2);
  assert(q.zoom > 1 && before.visible);
  const d = lensMap(sheet, q);
  assert.equal(d.lenses, undefined);
  assert.equal(d.regions?.[0].label, "A");
  const [x, y] = koreaProjector(d)([q.lon, q.lat]);
  close(x, q.radius);
  close(y, q.radius);
  const moved = moveMap(sheet, {x: 0, y: 0}, {x: 10, y: 5}) as KoreaMapMark;
  close(lensSource(moved, q).x, before.x + 10);
  close(lensSource(moved, q).y, before.y + 5);
  const scaled = scaleMap(sheet, 2);
  assert.equal(scaled.lenses![0].radius, q.radius * 2);
  assert.equal(scaled.lenses![0].zoom, q.zoom);
  assert.equal(scaled.lenses![0].lon, q.lon);
  const svg = await renderSVG(compileFigureInput({figureVersion: 1, page: {width: 450, height: 380}, marks: [sheet]}));
  assert.match(svg, /clip-path/);
  assert(!/NaN|Infinity/.test(svg));
  assert((svg.match(/#9c9c9c/g) ?? []).length >= 2);
});
test("pointer zoom remains fixed, move and pan are independent and removing a detail restores the original map", () => {
  const at = {x: q.x + q.radius * 0.3, y: q.y - q.radius * 0.21};
  assert.equal(lensAt(sheet, at), 0);
  const p = lensPosition(sheet, at);
  const next = zoomLens(sheet, 0, 1.5, at);
  const after = lensPosition(next, at);
  close(after.x, p.x, 0.003);
  close(after.y, p.y, 0.003);
  const anchor = {x: 0, y: 0};
  const move = dragMap(sheet, {part: "lensMove", id: "0"}, anchor, {x: 500, y: 5}, [], true) as KoreaMapMark;
  close(move.lenses![0].x, q.x + 500);
  close(move.lenses![0].y, q.y);
  assert.equal(move.lenses![0].lon, q.lon);
  assert(cardViewport(move, []).w > move.width);
  const pan = dragMap(sheet, {part: "lensPan", id: "0"}, anchor, {x: 20, y: 0}, []) as KoreaMapMark;
  assert.equal(pan.lenses![0].x, q.x);
  close(lensSource(pan, pan.lenses![0]).x, lensSource(sheet, q).x - 20 / q.zoom);
  assert.deepEqual(removeLens(next, 0), m);
});
test("external tangents touch both circles exactly and disappear for overlapping or hidden sources", () => {
  const a = {x: 50, y: 22, radius: 21},
    b = {x: 153, y: 48, radius: 52};
  const lines = lensLinks(a, b);
  assert.equal(lines.length, 2);
  for (const l of lines) {
    close(Math.hypot(l.x - a.x, l.y - a.y), a.radius);
    close(Math.hypot(l.x2 - b.x, l.y2 - b.y), b.radius);
    close((l.x - a.x) * (l.x - l.x2) + (l.y - a.y) * (l.y - l.y2), 0);
  }
  assert.equal(lensLinks(a, b, "none").length, 0);
  assert.equal(lensLinks(a, b, "center").length, 1);
  assert.equal(lensLinks(a, {...b, x: 75}).length, 0);
  assert.throws(() => lensSource(sheet, {...q, lon: -89}), /경위도/);
});
