import test from "node:test";
import assert from "node:assert/strict";
import {compileFigure, assertFigureSchema, renderSVG} from "../../src/index.js";
import {mapProjection, type WorldMapMark} from "../../src/maps/world-map.js";
import {
  addDetail,
  changeDetail,
  detailAt,
  detailLinks,
  detailMap,
  detailPlacement,
  dragDetail,
  fromDetail,
  mapPosition,
  middle,
  overviewMap,
  removeDetail,
  sourceBox,
  visibleSource,
  zoomDetail,
} from "../../src/maps/world-enlargement.js";
import {mapEnvelope, fitMapWindows} from "../../src/maps/map-envelope.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {switchGrid} from "../../src/maps/coordinate-grid.js";

const m: WorldMapMark = {
  type: "worldMap",
  x: 22,
  y: 58,
  width: 360,
  height: 152,
  scale: 1,
  equator: 98,
  centralMeridian: 120,
  pins: [
    {lon: 128, lat: 35, label: "LINKED", radius: 3, dy: -11},
    {lon: 132, lat: 33, label: "B", dx: 11, dy: 0},
  ],
  routes: [{from: 0, to: 1, mode: "straight"}],
  enlargements: [{x: 385, y: -28, width: 183, height: 145, zoom: 5, lon: 129, lat: 36, overviewRadius: 1.4}],
};
const near = (u: number, v: number) => assert(Math.abs(u - v) < 0.0001, u + " vs " + v);
const point = (p: {x: number; y: number}, q: {x: number; y: number}) => {
  near(p.x, q.x);
  near(p.y, q.y);
};
const q = m.enlargements![0];
const doc = (w: WorldMapMark) => ({figureVersion: 1 as const, page: {width: 615, height: 298}, marks: [w]});
test("inset coordinates share one geographic source across projections, pan and pointer-based zoom", () => {
  for (const projection of [
    "miller",
    "conic",
    "equirectangular",
    "orthographic",
    "equalEarth",
    "naturalEarth",
    "azimuthal",
  ] as const) {
    const map = {...m, projection, centerLatitude: 35};
    const panel = detailMap(map, q);
    const ll: [number, number] = [132, 33];
    const [x, y] = mapProjection(map)(ll)!;
    const [a, b] = mapProjection(panel)(ll)!;
    const cursor = {x: q.x + a, y: q.y + b};
    assert.equal(detailAt(map, cursor), 0);
    point(fromDetail(map, q, cursor), {x, y});
    const zoom = zoomDetail(map, 0, 2, cursor);
    point(mapPosition(zoom, cursor), {x, y});
    assert.equal(zoom.scale, map.scale);
    const panned = dragDetail(map, 0, "detailPan", 10, 5);
    const c = middle(sourceBox(map, q));
    point(middle(sourceBox(map, panned.enlargements![0])), {x: c.x - 2, y: c.y - 1});
    assert.equal(panned.pins, map.pins);
  }
});
test("a shared point moves once in page units of the touched window, with Shift and multiple selection", () => {
  const changed = dragMap(
    m,
    {part: "point", id: "pin:0", detail: 0},
    {x: 410, y: 12},
    {x: 425, y: 17},
    ["pin:0", "pin:1"],
    true,
  ) as WorldMapMark;
  near(changed.pins![0].lon, 131);
  near(changed.pins![1].lon, 135);
  near(changed.pins![0].lat, 35);
  assert.deepEqual(changed.enlargements, m.enlargements);
  assert.equal(overviewMap(m).pins![0].label, "");
  assert.equal(overviewMap(m).pins![0].radius, 1.4);
  assert.equal(detailMap(m, q).pins![0].label, "LINKED");
  assert.equal(m.pins![0].radius, 3);
  assert.equal(detailMap(m, {...q, labels: "overview"}).pins![0].label, "");
  const both = changeDetail(m, 0, {labels: "both"});
  assert.equal(overviewMap(both).pins![0].label, "LINKED");
  assert.equal(overviewMap(switchGrid(m, true)).pins![0].label, "LINKED");
});
test("a zoom grip keeps the source centre fixed and paper scaling retains geography and magnification", () => {
  const b = sourceBox(m, q);
  const next = dragDetail(m, 0, "detailZoom", b.width * 0.5, b.height * 0.5);
  near(next.enlargements![0].zoom, 2.5);
  point(middle(sourceBox(next, next.enlargements![0])), middle(b));
  const resized = dragDetail(m, 0, "detailCorner", q.width, q.height);
  near(resized.enlargements![0].zoom, 10);
  near(sourceBox(resized, resized.enlargements![0]).width, b.width);
  const wide = dragDetail(m, 0, "detailCorner", 5, 20, true);
  near(wide.enlargements![0].width, q.width + 5);
  near(wide.enlargements![0].height, q.height + 20);
  const doubled = scaleMap(m, 2);
  const d = doubled.enlargements![0];
  near(d.x, 2 * q.x);
  near(d.width, 2 * q.width);
  near(d.zoom, q.zoom);
  near(d.lon, q.lon);
  near(sourceBox(doubled, d).y, 2 * b.y);
  const moved = dragDetail(m, 0, "detailWindow", -31, 5, true);
  near(moved.enlargements![0].x, q.x - 31);
  near(moved.enlargements![0].y, q.y);
  assert.deepEqual(moved.pins, m.pins);
  assert.equal(removeDetail(moved, 0).enlargements, undefined);
});
test("map and inset fit on one sheet with local clips even beyond the main frame", async () => {
  const page = {width: 340, height: 164};
  const fit = fitMapWindows(m, page);
  const b = mapEnvelope(fit);
  assert(
    fit.x + b.x >= 0 &&
      fit.y + b.y >= 0 &&
      fit.x + b.x + b.width <= page.width &&
      fit.y + b.y + b.height <= page.height,
  );
  assert.equal(fitMapWindows(fit, page), fit);
  const svg = await renderSVG(compileFigure(assertFigureSchema(doc(m))));
  assert.match(svg, /translate\(385,-28\)/);
  assert.match(svg, /width="183" height="145"/);
  assert.match(svg, /LINKED/);
  assert.doesNotMatch(svg, /NaN|Infinity|detailPan|ms-edge/);
  assert.throws(() => assertFigureSchema(doc(changeDetail(m, 0, {zoom: 0}))));
  assert.throws(() => assertFigureSchema(doc({...m, enlargements: Array(9).fill(q)})));
  assert.throws(() => assertFigureSchema(doc(changeDetail(m, 0, {lat: 91}))));
  const hidden = await renderSVG(compileFigure(assertFigureSchema(doc(switchGrid(m, true)))));
  assert(!hidden.includes("translate(385,-28)"));
});
test("a drag creates a bounded independent crop with two noncrossing outer tangents", () => {
  const shape = {x: 100, y: 14, width: 50, height: 26};
  const n = addDetail(m, shape);
  assert.equal(n.enlargements!.length, 2);
  const next = n.enlargements![1];
  assert(visibleSource(n, next));
  near(sourceBox(n, next).width, shape.width);
  point(middle(sourceBox(n, next)), middle(shape));
  assert(detailPlacement(m, next, "right", 1).x > m.width);
  assert(detailPlacement(m, next, "below", 1).y > m.height);
  assert.equal(detailLinks(shape, shape).length, 0);
  const lines = detailLinks(shape, q);
  assert.equal(lines.length, 2);
  const corners = [shape, q].flatMap((s) => [
    {x: s.x, y: s.y},
    {x: s.x + s.width, y: s.y},
    {x: s.x + s.width, y: s.y + s.height},
    {x: s.x, y: s.y + s.height},
  ]);
  for (const l of lines) {
    const sides = corners.map((t) => (l.x2 - l.x) * (t.y - l.y) - (l.y2 - l.y) * (t.x - l.x));
    assert(Math.min(...sides) >= -1e-6 || Math.max(...sides) <= 1e-6);
  }
});

test("large windows and repeated automatic placements leave each source and earlier inset accessible", () => {
  const m1 = addDetail({...m, enlargements: undefined}, {x: 57, y: 35, width: 236, height: 92});
  const first = m1.enlargements![0];
  assert(first.x > m1.width);
  const second = addDetail(m1, {x: 69, y: 21, width: 224, height: 94}).enlargements![1];
  assert(second.x > m1.width);
  assert(second.y > first.y + first.height);
});
test("a panel hidden on the far side cannot steal hits or suppress the visible pin", () => {
  const map: WorldMapMark = {
    ...m,
    projection: "orthographic",
    centralMeridian: 0,
    centerLatitude: 0,
    pins: [{lon: 38, lat: 16, label: "near"}],
    enlargements: [{...q, lon: 142, lat: 16}],
  };
  const a = middle(q);
  assert.equal(overviewMap(map).pins![0].label, "near");
  assert.equal(detailAt(map, a), -1);
  assert.equal(visibleSource(map, map.enlargements![0]), undefined);
});
