import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import type {MapZone, WorldMapMark} from "../../src/maps/world-types.js";
import type {KoreaMapMark} from "../../src/maps/korea-map.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {legendForMap} from "../../src/maps/map-key.js";
import {coordinateSheet} from "../../src/maps/coordinate-sheet.js";
import {groundSite} from "../../src/maps/routes/draw.js";
import {moveMap, changeProjection} from "../../src/maps/map-edit.js";
import {zoneMagnets} from "../../src/maps/zones/snap.js";
import {zoneGauge, dragZoneGauge} from "../../src/maps/zones/gauge.js";
import {zoneMarks} from "../../src/maps/zones/paint.js";
import {zonePath} from "../../src/maps/zones/path.js";
import {
  appendZone,
  insertVertex,
  moveZones,
  patchZones,
  pickedZone,
  removeZones,
  setVertices,
  zoneCorners,
} from "../../src/maps/zones/edit.js";

const box = {width: 720, height: 360, x: 0, y: 0};
const m: WorldMapMark = {
  ...box,
  type: "worldMap",
  equator: 180,
  centralMeridian: 0,
  projection: "equirectangular",
  scale: 2,
};
const vertices = [
  {lon: -20, lat: 20},
  {lon: 20, lat: 20},
  {lon: 20, lat: -20},
  {lon: -20, lat: -20},
];
const square: MapZone = {mode: "straight", vertices};
const sample = appendZone(m, vertices, square);
const pattern = {kind: "hatch" as const, spacing: 4, phase: 0.74, angle: 39};
const zone = (map: WorldMapMark) => map.zones![0];
const doc = (map: WorldMapMark | KoreaMapMark) => ({
  figureVersion: 1,
  page: {width: box.width, height: box.height},
  marks: [map],
});
const svg = (map: WorldMapMark | KoreaMapMark) => renderSVG(compileFigure(assertFigureSchema(doc(map))));
test("three distinct non-collinear points close a zone without creating pins", () => {
  assert.equal(appendZone(m, vertices.slice(0, 2)), m);
  assert.equal(appendZone(m, [vertices[0], vertices[1], vertices[1]]), m);
  assert.equal(appendZone(m, [vertices[0], vertices[1], {lon: 51, lat: 20}]), m);
  const map = appendZone(m, [...vertices, vertices[0]]);
  assert.equal(map.pins, undefined);
  assert.deepEqual(zone(map).vertices, vertices);
  assert.match(zonePath(map, zone(map))!.d, /C.*Z$/);
  assert.match(zonePath(sample, square)!.d, /L.*Z$/);
  for (const bad of [
    {vertices: vertices.slice(0, 2)},
    {vertices: [...vertices, {lon: 30, lat: -91}]},
    {feather: -2},
    {pattern: {kind: "hatch", spacing: 0}},
    {clip: "yes"},
    {mode: "spline"},
    {vertices: Array(501).fill(vertices[0])},
  ]) {
    assert.throws(() => assertFigureSchema(doc({...m, zones: [{...square, ...bad} as MapZone]})));
  }
});
test("the closing edge supports an inserted point, corner switch, constrained movement and removal", () => {
  const {next, pick} = insertVertex(sample, 0, {x: 323, y: 180})!;
  assert.equal(pick.points[0], 4);
  assert.deepEqual(zone(next).vertices.at(-1), {lon: -20, lat: 0});
  const curved = zoneCorners(next, pick);
  assert.equal(zone(curved).vertices[4].corner, true);
  assert.equal(zone(curved).mode, "curve");
  const moved = moveZones(curved, {zone: 0, points: [4, 0]}, {x: 4, y: -8}, true);
  assert.deepEqual(zone(moved).vertices[4], {lon: -20, lat: 4, corner: true});
  assert.equal(zone(moved).vertices[0].lat, 24);
  assert.equal(moveZones(curved, pick, {x: 0, y: 40}), curved);
  assert.equal(setVertices(curved, 0, vertices.slice(0, 2)), curved);
  assert.deepEqual(removeZones(next, pick), sample);
  assert.equal(removeZones(sample, {zone: 0, points: [0, 1]}), sample);
  assert.equal(removeZones(sample, {zone: 0, points: []}).zones, undefined);
});
test("Shift and Ctrl choose vertices or whole zones, then move the set atomically", () => {
  const pair = appendZone(
    sample,
    vertices.map((q) => ({...q, lon: q.lon + 50})),
  );
  const a = pickedZone(undefined, 0)!;
  const b = pickedZone(a, 1, undefined, true)!;
  assert.deepEqual(pickedZone(b, 0, undefined, false, true), b);
  const c = pickedZone(pickedZone(b, 0, 1), 0, 2, true)!;
  assert.deepEqual(c, {zone: 0, points: [1, 2]});
  assert.deepEqual(pickedZone(c, 0, 2, true)?.points, [1]);
  const styled = patchZones(pair, b, {fill: "#123456", pattern});
  assert.equal(styled.zones?.[0].fill, "#123456");
  assert.equal(styled.zones?.[1].pattern?.phase, pattern.phase);
  assert.equal(moveZones(pair, b, {x: 300, y: 1}), pair);
  const moved = moveZones(pair, b, {x: 6, y: 2});
  assert.deepEqual(
    moved.zones?.map((r) => r.vertices[1].lon),
    [23, 73],
  );
  assert.equal(removeZones(pair, b).zones, undefined);
  assert.equal(pickedZone(a, 0, undefined, true), undefined);
});
test("world projection, panning and paper scale preserve reference sites and rescale only ink", () => {
  const r = {...square, pattern, stroke: "#222", dash: [2, 1], feather: 6, name: "정답을 포함할 수 있는 내부 이름"};
  const source = {...m, zones: [r, {...r, pattern: {...pattern, phase: 3}}]};
  const frame = changeProjection(source, "naturalEarth");
  const [p] = zonePath(frame, r)!.anchors;
  const after = moveMap(frame, p, {x: p.x + 17, y: p.y - 16}, 1.3);
  const moved = zonePath(after, r)!.anchors[0];
  assert.ok(Math.hypot(moved.x - p.x - 17, moved.y - p.y + 16) < 1e-6);
  assert.deepEqual(groundSite(frame, p), vertices[0]);
  const copy = scaleMap(source, 2);
  assert.deepEqual(zone(copy), {
    ...r,
    feather: 12,
    strokeWidth: 2,
    dash: [4, 2],
    pattern: {...pattern, phase: 1.48, size: 2, spacing: 8},
  });
  const key = legendForMap(copy, box)!;
  assert.equal(key.entries.length, 1);
  assert.doesNotMatch(JSON.stringify(key), /정답/);
  assert.equal(pattern.spacing, 4);
});
test("spherical polygons crossing the cut close on both margins in either winding", async () => {
  const ring = [
    {lon: 171, lat: 10},
    {lon: -165, lat: 14},
    {lon: -166, lat: -16},
    {lon: 170, lat: -15},
  ];
  for (const corners of [ring, [...ring].reverse()]) {
    const z = {vertices: corners, clip: "none" as const};
    const d = zonePath(m, z)!.d;
    assert.equal(d.split("M").length, 3);
    assert.equal(d.split("Z").length, 3);
    for (const q of d.split("M").slice(1)) {
      const xs = q.match(/[\d.]+(?=,)/g)!.map(Number);
      assert.ok(Math.max(...xs) - Math.min(...xs) < 42);
    }
    assert.ok(insertVertex({...m, zones: [z]}, 0, {x: 703, y: 174}));
    const globe = changeProjection(m, "orthographic");
    assert.equal(zonePath(globe, z), undefined);
    assert.doesNotMatch(await svg({...globe, centralMeridian: 90, zones: [z]}), /NaN|Infinity/);
  }
});
test("the land clip surrounds vector hatches and soft washes while unrestricted areas preserve paint order", async () => {
  const fill = {...square, fill: "#fcbaff", pattern, feather: 5};
  const view = {...m, zones: [fill, {...fill, clip: "none" as const, fill: "#abdada"}, fill]};
  assert.equal(zoneMarks(view, "").length, zoneMarks({...m, zones: [fill]}).length);
  const marks = zoneMarks(view, "M0,0L10,10L0,12Z");
  assert.equal(marks[0].type, "group");
  assert.equal(marks.at(-1)?.type, "group");
  const s = await svg(view);
  assert.match(s, /clip-path/);
  assert.match(s, /stroke-opacity/);
  assert.match(s, /#abdada/);
  assert.doesNotMatch(s, /NaN|Infinity|<image/);
  const grid = {...m, coordinateGrid: {}, zones: [fill]};
  assert.match(JSON.stringify(coordinateSheet(grid, {})), /#fcbaff/);
});
test("a Korean island inset uses the same projected knots on screen and on the clipped page", async () => {
  const k: KoreaMapMark = {
    ...box,
    type: "koreaMap",
    level: "province",
    insets: [{area: "jeju", x: 11, y: 263, width: 115, height: 81}],
  };
  const points = [
    {x: 30, y: 284},
    {x: 110, y: 284},
    {x: 110, y: 330},
    {x: 30, y: 330},
  ];
  const map = appendZone(
    k,
    points.map((p) => groundSite(k, p)!),
    {pattern, fill: "#a3a4a5"},
  );
  const {anchors} = zonePath(map, map.zones![0])!;
  assert.ok(anchors.every((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y) < 0.01));
  const s = await svg(map);
  assert.match(s, /clip-path/);
  assert.match(s, /#a3a4a5/);
  assert.doesNotMatch(s, /NaN|Infinity/);
});

test("a zone vertex snaps to another edge and its intersection, excluding its own outline", () => {
  const guide = zoneMagnets(sample, [{id: "coast", d: "M265,170L500,170"}]);
  assert.equal(guide({x: 322, y: 172}, 1)?.kind, "intersection");
  assert.deepEqual(guide({x: 322, y: 172}, 1)?.at, {x: 320, y: 170});
  assert.equal(guide({x: 322, y: 172}, 1, 0)?.kind, "border");
  assert.equal(guide({x: 322, y: 125}, 1, 0), undefined);
  assert.equal(guide({x: 322, y: 172}, 8), undefined);
  const route = zoneMagnets(
    {
      ...m,
      pins: [
        {lon: 0, lat: 10, label: ""},
        {lon: 0, lat: -20, label: ""},
      ],
      routes: [{from: 0, to: 1, mode: "straight"}],
    },
    [{id: "a", d: "M265,170L500,170"}],
  );
  assert.equal(route({x: 359, y: 169}, 1)?.kind, "intersection");
  assert.deepEqual(route({x: 359, y: 169}, 1)?.at, {x: 360, y: 170});
});
test("dragging the hatch dial edits pitch and inclination without shifting any geographic point", () => {
  const z = {...square, pattern: {...pattern, angle: 0}};
  const a = {...m, zones: [z, {...square, feather: 9}]};
  const pick = {zone: 0, points: []};
  for (const zoom of [1, 4]) {
    const q = zoneGauge(a, z, 1 / zoom)!;
    const to = {x: q.origin.x, y: q.origin.y - q.arm - 14.5 / zoom};
    const b = dragZoneGauge(a, pick, q.origin, q.at, to, zoom, true);
    assert.deepEqual(zone(b).pattern, {...pattern, angle: 90, spacing: 14});
    assert.deepEqual(zone(b).vertices, vertices);
    assert.equal(b.zones?.[1].feather, 9);
  }
  const q = zoneGauge(a, a.zones[1], 1)!;
  const changed = dragZoneGauge(
    a,
    {zone: 1, points: []},
    q.origin,
    q.at,
    {x: q.at.x + 14.5, y: q.at.y},
    1,
    false,
    true,
  );
  assert.equal(changed.zones[1].feather, 11);
});
