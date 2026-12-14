import test from "node:test";
import assert from "node:assert/strict";
import {compileFigure, assertFigureSchema, renderSVG} from "../../src/index.js";
import {mapProjection, type WorldMapMark} from "../../src/maps/world-map.js";
import {worldBarLayout, distanceAt, defaultWorldBar, worldBarMarks} from "../../src/maps/world-distance.js";
import {dragDetail, detailMap, addDetail, overviewMap} from "../../src/maps/world-enlargement.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {switchGrid} from "../../src/maps/coordinate-grid.js";
import {projectionNames} from "../../src/maps/world-projection.js";

const m: WorldMapMark = {
  type: "worldMap",
  width: 360,
  height: 180,
  x: 2,
  y: 3,
  projection: "equirectangular",
  centralMeridian: 0,
  equator: 90,
  scale: 1,
  scaleBar: {x: 12, y: 90, km: 1000, fontSize: 10},
};
const close = (a: number, b: number) => assert(Math.abs(a - b) < 0.00001, a + " vs " + b);
test("scale distances follow latitude and recompute with the paper scale", () => {
  const w = worldBarLayout(m)!;
  close(w.width, (1000 * 180) / (Math.PI * 6371.0088));
  const n = {...m, scaleBar: {...m.scaleBar!, y: 30}};
  assert(worldBarLayout(n)!.width > w.width * 2);
  const larger = scaleMap(n, 2.7);
  close(worldBarLayout(larger)!.width, worldBarLayout(n)!.width * 2.7);
  assert.equal(larger.scaleBar!.km, 1000);
  assert.equal(larger.scaleBar!.fontSize, 27);
  assert.equal(worldBarLayout(switchGrid(n, true)), undefined);
});
test("round distances stay on the projected surface for every projection; invalid ends never print false values", () => {
  for (const projection of Object.keys(projectionNames) as (keyof typeof projectionNames)[]) {
    const map = {...m, projection};
    const bar = defaultWorldBar(map)!;
    assert(bar, projection);
    const q = worldBarLayout(map, bar)!;
    assert(q, projection);
    close(distanceAt(map, bar, q.width)!, q.bar.km);
    assert.match(String(q.bar.km), /^(?:1|2|25|5)0*$/);
  }
  const globe = {...m, projection: "orthographic" as const};
  assert.equal(worldBarLayout(globe), undefined);
  assert.equal(worldBarMarks(globe).length, 0);
  assert.equal(worldBarLayout(m, {x: 358, y: 60, km: 5000}), undefined);
  assert.equal(worldBarLayout(m, {x: 12, y: 70, km: 24000}), undefined);
  assert.equal(worldBarLayout(m, {x: -5, y: 70, km: 1}), undefined);
});
test("two inset rulers keep independent lengths, moves and units when they share the same geographic layer", async () => {
  const panel = (x: number, lon: number, lat: number, zoom: number) => ({
    x,
    lon,
    lat,
    zoom,
    y: 190,
    width: 150,
    height: 100,
    scaleBar: {x: 13, y: 87, km: 50, fontSize: 9, framed: true},
    overviewPins: false,
  });
  const a = panel(11, -76, 43, 80),
    b = panel(187, -51, 64, 35);
  const chart: WorldMapMark = {
    ...m,
    enlargements: [a, b],
    pins: [
      {lon: -76, lat: 43, label: "inside", area: {rx: 10, ry: 7}},
      {lon: 12, lat: 8, label: "outside"},
    ],
  };
  const overview = overviewMap(chart);
  assert.equal(overview.pins![0].symbol, "none");
  assert.equal(overview.pins![0].area, undefined);
  assert.equal(overview.pins![1].label, "outside");
  const u = detailMap(chart, a),
    v = detailMap(chart, b);
  assert.equal(u.pins![0].area!.rx, 10);
  assert(worldBarLayout(u)!.width > worldBarLayout(v)!.width);
  const move = (part: "scale" | "km", dx: number, dy: number, alt = false) =>
    dragMap(chart, {id: "", part, detail: 1}, {x: 0, y: 0}, {x: dx, y: dy}, [], true, alt) as WorldMapMark;
  const resized = dragDetail(chart, 0, "detailCorner", 75, 50);
  const newBar = resized.enlargements![0].scaleBar!;
  assert.equal(newBar.km, 50);
  close(newBar.x, 1.5 * a.scaleBar.x);
  close(newBar.y, 1.5 * a.scaleBar.y);
  const moved = move("scale", 9, -17);
  assert.deepEqual(moved.enlargements![1].scaleBar, {...b.scaleBar, y: 70});
  assert.deepEqual(moved.enlargements![0], a);
  assert.deepEqual(moved.scaleBar, m.scaleBar);
  assert.equal(move("km", 40, 0).enlargements![1].scaleBar!.km, 100);
  const precise = move("km", 7, 0, true).enlargements![1].scaleBar!.km!;
  assert(precise > 50 && precise < 70);
  const fitted = scaleMap(chart, 1.8);
  assert.equal(fitted.enlargements![0].scaleBar!.km, 50);
  close(worldBarLayout(detailMap(fitted, fitted.enlargements![0]))!.width, worldBarLayout(u)!.width * 1.8);
  const doc = (mark: WorldMapMark) => ({figureVersion: 1 as const, page: {width: 380, height: 320}, marks: [mark]});
  const svg = await renderSVG(compileFigure(assertFigureSchema(doc(chart))));
  assert.equal(svg.match(/>50</g)?.length, 2);
  assert.equal(svg.match(/>km</g)?.length, 3);
  assert.equal(svg.match(/>inside</g)?.length, 1);
  assert.equal(svg.match(/>outside</g)?.length, 1);
  assert.throws(() => assertFigureSchema(doc({...chart, scaleBar: {x: 12, y: 45, km: 0}})));
});
test("automatic placement avoids a scale bar, even if the bar was added after the inset", () => {
  const bg = {...m, scaleBar: {x: 17, y: 166, km: 1000, fontSize: 10}};
  const [x, y] = mapProjection(bg)([39, 25])!;
  const withPanel = addDetail(bg, {x, y, width: 40, height: 23});
  const panel = withPanel.enlargements![0];
  assert(panel.y + panel.height < 151 || panel.x > 100);
  const below = {...withPanel, enlargements: [{...panel, x: 10, y: 99}]};
  const ruler = defaultWorldBar(below)!;
  assert(ruler.x > panel.width + 10 || ruler.y < 99);
});
