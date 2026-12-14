import assert from "node:assert/strict";
import test from "node:test";
import {compileFigure, assertFigureSchema, renderSVG} from "../../src/index.js";
import type {WorldMapMark, MapEnlargement} from "../../src/maps/world-types.js";
import {
  cornerOf,
  detailLinks,
  insideFrame,
  sourceIndicator,
  radiusHandle,
  windowMat,
  nearestCorner,
} from "../../src/maps/enlargement-frame.js";
import {mapItems, arrangeLabels, labelIssues} from "../../src/maps/map-labels.js";
import {regionWindow} from "../../src/maps/enlargement-selection.js";
import {
  addDetail,
  changeDetail,
  detailAt,
  detailMap,
  dragDetail,
  overviewMap,
  visibleSource,
  middle,
} from "../../src/maps/world-enlargement.js";
import {mapProjection} from "../../src/maps/world-projection.js";
import {scaleMap} from "../../src/maps/map-size.js";
const map: WorldMapMark = {
  type: "worldMap",
  width: 440,
  height: 222,
  centralMeridian: 150,
  scale: 440 / 360,
  equator: 137.64,
  x: 16,
  y: 20,
  fontSize: 16,
};
const panel: MapEnlargement = {
  lon: 103.77,
  lat: 1.4,
  x: 0,
  y: 0,
  width: 150,
  height: 90,
  cornerRadius: 40,
  zoom: 95,
  margin: 5,
  sourceDot: 2,
  linkWidth: 1.5,
};
const m: WorldMapMark = {...map, enlargements: [panel]};
const near = (x: number, y: number) => assert(Math.abs(x - y) < 1e-4);
test("fit a city state at atlas precision even if a simplified overview has no clickable ring", () => {
  const box = regionWindow(map, ["702"])!;
  assert(box.width < 2);
  const next = addDetail(map, box, true);
  const q = next.enlargements![0];
  assert(q.zoom > 40 && q.zoom <= 512 && q.sourceDot && q.cornerRadius);
  const view = detailMap(next, q);
  const [x, y] = mapProjection(view)([103.82, 1.35])!;
  assert(x > 0 && x < view.width && y > 0 && y < view.height);
  assert.equal(regionWindow(map, []), undefined);
  assert.equal(regionWindow({...map, scale: 18}, ["702"]), undefined);
  assert(regionWindow(map, ["250", "276"]));
});
test("rounded clipping matches clicks, hidden overview pins and the centre chosen for a new window", () => {
  const source = visibleSource(m, panel)!;
  const p = mapProjection(m).invert!([source.x + 0.01, source.y + 0.01])!;
  const pins = [
    {lon: p[0], lat: p[1], label: "margin"},
    {lon: panel.lon, lat: panel.lat, label: "in"},
  ];
  assert.deepEqual(
    overviewMap({...m, pins}).pins?.map((p) => p.label),
    ["margin", ""],
  );
  assert.equal(detailAt(m, {x: 1, y: 1}), -1);
  assert.equal(detailAt(m, {x: 50, y: 50}), 0);
  const mat = windowMat(m, panel)!;
  assert.equal(mat.border.length, 2);
  near(mat.x + mat.width, 155);
  near(mat.y + mat.height, 95);
  assert.deepEqual(nearestCorner(m, {...panel, x: 287, y: 88}), {x: 290, y: 132});
  assert.equal(windowMat(m, {...panel, y: 279}), undefined);
  const r = radiusHandle(panel, 1);
  const moved = dragDetail(m, 0, "detailRound", -5, -5);
  near(radiusHandle(moved.enlargements![0], 1).x, r.x - 5);
  const max = dragDetail(m, 0, "detailRound", 90, 90);
  assert.equal(cornerOf(max.enlargements![0]), 45);
  assert.equal(max.enlargements![0].zoom, panel.zoom);
  const scaled = scaleMap(m, 2).enlargements![0];
  assert.equal(scaled.sourceDot, 4);
  assert.equal(scaled.margin, 10);
  assert.equal(scaled.cornerRadius, 80);
  assert.equal(scaled.linkWidth, 3);
});
test("all directions of a pill-shaped window terminate at both true rims without crossing either interior", () => {
  const b = sourceIndicator(visibleSource(m, panel)!, panel);
  const a = middle(b);
  for (let i = 0; i < 60; i++) {
    const t = (Math.PI * i) / 30;
    const q = {...panel, x: a.x + 200 * Math.cos(t) - 75, y: a.y + 200 * Math.sin(t) - 45};
    const lines = detailLinks(b, q);
    assert.equal(lines.length, 2);
    for (const l of lines) {
      near(Math.hypot(l.x - a.x, l.y - a.y), 2);
      const center = middle(q);
      const delta = (s: number) => ({x: l.x + s * (l.x2 - l.x), y: l.y + s * (l.y2 - l.y)});
      for (let j = 1; j < 50; j++) {
        assert(!insideFrame(q, delta(j / 50)));
        assert(!insideFrame(b, delta(j / 50)));
      }
      assert(insideFrame(q, {x: l.x2 * 0.9999 + 0.0001 * center.x, y: l.y2 * 0.9999 + 0.0001 * center.y}));
    }
  }
});
test("the print scene clips ocean, coastline, and labels to the exact same rounded path", async () => {
  const doc = (mark: WorldMapMark) => ({figureVersion: 1 as const, page: {width: 526, height: 330}, marks: [mark]});
  const output = await renderSVG(compileFigure(assertFigureSchema(doc(m))));
  assert.match(output, /A40,40/);
  assert.doesNotMatch(output, /NaN|undefined|Infinity/);
  for (const changes of [{cornerRadius: -1}, {margin: -0.1}, {sourceDot: 0}, {linkWidth: -1}])
    assert.throws(() => assertFigureSchema(doc(changeDetail(m, 0, changes))));
});
test("labels only count where they print, with one offset shared between visible surfaces", () => {
  const panel = {x: 370, y: 44, width: 150, height: 108, lon: 0, lat: 0, zoom: 10};
  const base: WorldMapMark = {
    type: "worldMap",
    width: 360,
    height: 180,
    x: 4,
    y: 7,
    centralMeridian: 0,
    equator: 90,
    projection: "equirectangular",
    fontSize: 16,
    scale: 1,
    enlargements: [panel],
    pins: [
      {lon: -2, lat: 0, label: "A", dy: -17},
      {lon: 2, lat: 0, label: "B", dy: -17},
    ],
  };
  const issues = (m: WorldMapMark) => labelIssues(m, mapItems(m, []));
  assert.equal(issues(base).size, 0);
  const both = changeDetail(base, 0, {labels: "both"});
  assert(issues(both).get("pin:0")?.includes("글자 겹침"));
  const placed = arrangeLabels(both, mapItems(both, [])) as WorldMapMark;
  assert.equal(issues(placed).size, 0);
  assert.deepEqual(placed.enlargements, both.enlargements);
  assert.deepEqual(
    placed.pins?.map((p) => [p.label, p.lon, p.lat]),
    both.pins?.map((p) => [p.label, p.lon, p.lat]),
  );
  const clipped = changeDetail({...base, pins: [{lon: -4.4, lat: 3.1, label: "A", dy: -16, dx: -17}]}, 0, {
    cornerRadius: 51,
  });
  assert(issues(clipped).get("pin:0")?.includes("도곽 밖"));
  const aligned = arrangeLabels(clipped, mapItems(clipped, [])) as WorldMapMark;
  assert.equal(issues(aligned).size, 0);
  const obscured = changeDetail({...base, pins: [{lon: -120, lat: 48, label: "C"}]}, 0, {x: 1, y: 1});
  assert(issues(obscured).get("pin:0")?.includes("확대도에 가림"));
});
