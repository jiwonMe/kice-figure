import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {mapTerms} from "../../src/assistant/geography.js";
import type {KoreaMapMark} from "../../src/maps/korea-map.js";
import type {MapRoute, WorldMapMark} from "../../src/maps/world-types.js";
import {frameKoreaPins, framePins, removeMapItems, moveMap} from "../../src/maps/map-edit.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {routeMarks, routeGrip} from "../../src/maps/map-routes.js";
import {legendForMap} from "../../src/maps/map-key.js";
import {gaugePatch, routeGauges} from "../../src/maps/routes/stroke-control.js";
import {editRoutePart, routePartOf, routeSelectionOf, removeRoutePart} from "../../src/maps/routes/parts.js";
import {appendRoute, appendSites, captureSite, gap, snapSite, traceRoute} from "../../src/maps/routes/draw.js";
import {routePath, projectSites, routeSites} from "../../src/maps/routes/path.js";
import {
  branchRoute,
  insertSite,
  moveSites,
  nearestRoute,
  removeRoute,
  reverseRoute,
  setCorners,
  withoutSites,
} from "../../src/maps/routes/edit.js";

const world: WorldMapMark = {
  type: "worldMap",
  width: 720,
  height: 360,
  x: 0,
  y: 0,
  equator: 180,
  centralMeridian: 0,
  projection: "equirectangular",
  scale: 2,
};
const korea: KoreaMapMark = {
  type: "koreaMap",
  width: 460,
  height: 530,
  x: 0,
  y: 0,
  level: "province",
  insets: [{area: "jeju", x: 6, y: 440, width: 96, height: 70}],
};
const track = [
  {x: 132, y: 115},
  {x: 72, y: 45},
  {x: 176, y: 35},
  {x: 255, y: 190},
  {x: 310, y: 130},
];
const route = (m: WorldMapMark | KoreaMapMark, i = 0) => m.routes![i];
const doc = (m: WorldMapMark | KoreaMapMark) => ({figureVersion: 1, marks: [m]});
function sample(id: string): KoreaMapMark {
  return JSON.parse(readFileSync("examples/reference/" + id + "-F01.figure.json", "utf8")).marks[0];
}
test("map-local ink becomes editable coordinates, even in an independent island inset", () => {
  const points = [...track, {x: 55, y: 470}];
  const m = appendRoute(korea, points, {track: "double", innerRatio: 0.58});
  const r = route(m);
  assert.equal(m.pins?.length, 2);
  assert.equal(r.via?.length, 4);
  assert.equal(korea.pins, undefined);
  assert(Math.abs(m.pins![1].lat - 33.45) < 0.45);
  assert.equal(routeGrip(m, r), undefined);
  assert.match(routePath(m, r)!.d, /C/);
  for (const scale of [1, 2.4]) {
    const next = scaleMap(m, scale);
    assert.deepEqual(route(next).via, r.via);
    assert(Math.abs(route(next).strokeWidth! - 4.2 * scale) < 1e-8);
    for (const [i, p] of routePath(next, route(next))!.anchors.entries()) {
      assert(gap(p, {x: scale * points[i].x, y: scale * points[i].y}) < 0.002);
    }
  }
  const fit = frameKoreaPins(m, [0, 1]);
  assert(!fit.insets?.length);
  for (const p of projectSites(fit, routeSites(fit, r)))
    assert(p.x >= 0 && p.x < fit.width && p.y >= 0 && p.y < fit.height);
});
test("a drawn path keeps clicked points, optional pin snap and exact first and last sites", () => {
  const stroke = Array.from({length: 1407}, (_, i) => ({x: i * 0.2, y: 42 + 10 * Math.sin(i * 0.025)}));
  const reduced = traceRoute(stroke, 0.6);
  assert(reduced.length > 5 && reduced.length < 100);
  assert.deepEqual(reduced[0], stroke[0]);
  assert.deepEqual(reduced.at(-1), stroke.at(-1));
  const m = appendRoute(world, track, {mode: "straight"});
  const hit = snapSite(m, {x: 130, y: 111}, 6);
  assert.equal(hit.pin, 0);
  assert(gap(hit, track[0]) < 1e-7);
  assert.equal(snapSite(m, hit, 0).pin, undefined);
  const p = snapSite(m, {x: 120, y: 145}, 0, {x: 47, y: 60}, true);
  assert(Math.abs(p.x - 47 - (p.y - 60)) < 1e-7);
  const n = appendRoute(m, [hit, {x: 240, y: 45}]);
  assert.equal(n.pins!.length, 3);
  assert.equal(route(n, 1).from, 0);
  assert.equal(appendRoute(n, [hit, hit]), n);
  assert.equal(appendRoute(n, [...track, track.at(-1)!]), n);
  assert.equal(appendRoute(n, stroke), n);
  assert.equal(appendRoute(n, [track[0], {x: -5, y: 0}]), n);
});
test("reverse, insert, constrain and remove operate on ordered geographic waypoints", () => {
  const m = appendRoute(world, track, {mode: "straight", arrow: "end"});
  const r = route(m);
  const q = {x: 215, y: 112};
  const add = insertSite(m, r, q, true)!;
  assert.equal(add.index, 3);
  assert.equal(add.route.via![2].corner, true);
  assert(gap(q, projectSites(m, add.route.via!)[2]) < 1);
  assert.deepEqual(withoutSites(add.route, [0, 3, 5]).via, r.via);
  const soft = setCorners(r, [1, 2], true);
  assert.equal(soft.via![0].corner, true);
  assert.equal(soft.via![2].corner, undefined);
  assert.notEqual(routePath(m, soft)!.d, routePath(m, {...soft, via: r.via})!.d);
  const reversed = reverseRoute(soft);
  assert.equal(reversed.from, r.to);
  assert.deepEqual(reversed.via, soft.via!.toReversed());
  assert.deepEqual(reverseRoute(reversed), soft);
  const changed = dragMap(m, {part: "waypoint", id: "0", tip: 1, sites: [1, 3]}, q, {x: q.x + 7, y: q.y + 3}, [], true);
  const pts = routePath(changed, route(changed))!.anchors;
  assert.equal(pts[1].x, track[1].x + 7);
  assert.equal(pts[1].y, track[1].y);
  assert.equal(pts[3].x, track[3].x + 7);
  assert.deepEqual(changed.pins, m.pins);
  assert.deepEqual(route(changed).via![1], r.via![1]);
  assert.equal(moveSites(m, {route: 0, points: [1, 2]}, {x: -74, y: 0}), m);
  assert.equal(insertSite(m, r, track[1])!.route, r);
});
test("a branch has one shared pin. Removing it neither detaches a live junction nor removes a real observation", () => {
  const m = appendRoute(world, track, {mode: "curve", arrow: "both"});
  const {map: n, pin} = branchRoute(m, 0, 2)!;
  assert.deepEqual([route(n).to, route(n, 1).from], [pin, pin]);
  assert.deepEqual(
    n.routes!.map((r) => r.arrow),
    ["start", "end"],
  );
  assert.equal(n.pins![pin].label, "");
  const linked = appendRoute(n, [
    {...track[2], pin},
    {x: 304, y: 235},
  ]);
  const moved = moveSites(linked, {route: 1, points: [0]}, {x: 8, y: 13});
  assert.deepEqual(
    moved.routes?.map((r, i) => routePath(moved, r)!.anchors.at(i ? 0 : -1)),
    Array(3).fill({x: 184, y: 48}),
  );
  const rest = removeRoute(moved, 0);
  assert.equal(rest.pins?.length, 3);
  assert.equal(route(rest).from, route(rest, 1).from);
  const named = {...m, pins: [{...m.pins![0], label: "A"}, m.pins![1]]};
  assert.equal(removeRoute(named, 0).pins?.at(0)?.label, "A");
  const cleared = removeMapItems(moved, ["pin:" + pin]);
  assert.equal(cleared.routes!.length, 0);
  assert.equal(cleared.pins!.length, 0);
  const observed = {...moved, pins: moved.pins!.with(0, {...moved.pins![0], value: 0})};
  assert.deepEqual(removeMapItems(observed, ["pin:" + pin]).pins, [observed.pins[0]]);
  const fromLeaf = removeMapItems(observed, ["pin:0"]);
  assert.deepEqual(
    fromLeaf.routes?.map((r) => [r.from, r.to]),
    [
      [1, 0],
      [1, 2],
    ],
  );
});
test("draft nodes stay in geographic space through pan, zoom, undo and a stale pin", () => {
  const pin = {lon: -15, lat: 18, label: "A"};
  const m = {...world, pins: [pin]};
  const first = captureSite(m, {x: 330, y: 144, pin: 0})!;
  const mid = captureSite(m, {x: 350, y: 181, corner: true})!;
  const next = moveMap(m, {x: 310, y: 159}, {x: 261, y: 98}, 1.35);
  const end = captureSite(next, {x: 460, y: 126})!;
  const added = appendSites(next, [first, mid, end]);
  const path = routePath(added, route(added))!;
  assert.deepEqual(added.pins![0], pin);
  assert.deepEqual(route(added).via, [mid]);
  assert(gap(path.anchors[1], {x: 350, y: 181}) > 30);
  assert(gap(path.anchors[2], {x: 460, y: 126}) < 1e-5);
  const stale = {...m, pins: [{...pin, lon: -12}]};
  assert.equal(appendSites(stale, [first, mid, end]), stale);
});
test("page and studio agree on route addresses and keep the same pair of sites selected on reverse", () => {
  const m = appendRoute(world, track);
  const selected = routeSelectionOf(m, ["via:0:1", "via:0:2"])!;
  assert.deepEqual(selected, {route: 0, points: [1, 2]});
  assert.equal(routePartOf(m, "via:0:4"), undefined);
  assert.equal(routePartOf(m, "via:1:1"), undefined);
  const swapped = editRoutePart(m, selected, "reverse")!;
  assert.deepEqual(swapped.keys, ["via:0:3", "via:0:2"]);
  assert.deepEqual(route(swapped.next).via, [...route(m).via!].reverse());
  const cut = editRoutePart(m, selected, "corner")!;
  assert.deepEqual(
    route(cut.next).via?.map((q) => !!q.corner),
    [true, true, false],
  );
  assert.deepEqual(editRoutePart(m, selected, "select")?.keys, ["via:0:1", "via:0:2", "via:0:3"]);
  assert.equal(editRoutePart(m, selected, "branch"), undefined);
  assert.equal(editRoutePart(m, {route: 0, points: [2]}, "branch")?.next.routes?.length, 2);
  const inserted = editRoutePart(m, selected, "insert", routePath(m, route(m))!.rulers[0].at(0.73))!;
  assert.deepEqual(removeRoutePart(inserted.next, inserted.keys[0])?.routes?.[0].via, route(m).via);
  assert.deepEqual(removeRoutePart(m, "road:0")?.pins, []);
});
test("width, divider ratio and tie pitch gauges track motion on the normal, with screen-scaled precision", () => {
  const m = appendRoute(
    world,
    [
      {x: 180, y: 140},
      {x: 550, y: 140},
    ],
    {track: "double", strokeWidth: 4.2},
  );
  const r = route(m);
  const [a, b] = routeGauges(m, r, 0.5);
  assert.equal(a.part, "routeWidth");
  assert.equal(b.part, "trackGap");
  assert.equal(a.dir.y, -b.dir.y);
  assert.deepEqual(gaugePatch(r, a.part, a.dir, {x: 13, y: 0}, 2), {strokeWidth: 4.2});
  assert.deepEqual(gaugePatch(r, a.part, a.dir, {x: 0, y: a.dir.y * 4}, 2), {strokeWidth: 5});
  assert.deepEqual(gaugePatch(r, a.part, a.dir, {x: 0, y: a.dir.y * 4}, 2, false, true), {strokeWidth: 4.36});
  assert.deepEqual(gaugePatch(r, b.part, b.dir, {x: 0, y: b.dir.y * 4}, 2), {innerRatio: 0.64});
  assert.deepEqual(gaugePatch({...r, track: "rail", tieSpacing: 12}, b.part, b.dir, {x: 0, y: b.dir.y * 4}, 2), {
    tieSpacing: 14,
  });
  assert.equal(routeGauges(m, r, 16).length, 0);
});
test("paper bends preserve their apex when converted to a multi-stop road", () => {
  const m = appendRoute(
    world,
    [
      {x: 220, y: 155},
      {x: 500, y: 155},
    ],
    {mode: "curve", bend: -46},
  );
  const r = route(m);
  const g = routePath(m, r)!;
  assert(gap(g.rulers[0].at(0.5), routeGrip(m, r)!.mid) < 1e-6);
  const add = insertSite(m, r, g.rulers[0].at(0.75))!;
  assert.equal(add.route.bend, undefined);
  assert(gap(routePath(m, add.route)!.anchors[1], routeGrip(m, r)!.mid) < 1e-4);
});
test("intermediate samples in a two-pin great circle all insert at the first geographic leg", () => {
  for (const m of [world, korea]) {
    const pins =
      m.type === "worldMap"
        ? [
            {lon: -131, lat: 29, label: "A"},
            {lon: -18, lat: 47, label: "B"},
          ]
        : [
            {lon: 126.6, lat: 36.1, label: "서"},
            {lon: 129.1, lat: 37.5, label: "동"},
          ];
    const r: MapRoute = {from: 0, to: 1, ...(m.type === "koreaMap" && {mode: "greatCircle"})};
    const sheet = {...m, pins, routes: [r]};
    const g = routePath(sheet, r)!;
    for (const f of [0.28, 0.55, 0.94]) {
      const p = g.rulers[0].at(f);
      const hit = nearestRoute(sheet, r, p)!;
      assert.equal(hit.leg, 0);
      const q = insertSite(sheet, r, p)!;
      assert.equal(q.index, 1);
      assert.equal(q.route.via?.length, 1);
      assert(gap(routePath(sheet, q.route)!.anchors[1], p) < 0.001);
    }
    assert.deepEqual(editRoutePart(sheet, {route: 0, points: []}, "insert", g.anchors[1])?.keys, ["road:0"]);
  }
});
test("multi-stop geodesics split cleanly at the dateline and the hidden side of a globe", () => {
  const m = appendRoute(
    world,
    [
      {x: 645, y: 190},
      {x: 702, y: 145},
      {x: 49, y: 170},
      {x: 132, y: 125},
    ],
    {mode: "greatCircle", arrow: "both"},
  );
  const r = route(m);
  assert.equal(routePath(m, r)!.rulers.length, 2);
  assert(nearestRoute(m, r, {x: 360, y: 152})!.distance > 180);
  assert.equal(nearestRoute(m, r, {x: 7, y: 151})!.leg, 1);
  assert.equal(insertSite(m, r, {x: 87, y: 147})!.index, 3);
  const fit = framePins(m);
  for (const p of projectSites(fit, routeSites(m, r)))
    assert(p.x >= 0 && p.x <= fit.width && p.y >= 0 && p.y <= fit.height);
  const globe = {...world, projection: "orthographic" as const};
  assert.equal(
    appendRoute(globe, [
      {x: 358, y: 190},
      {x: 459, y: 276},
    ]),
    globe,
  );
  const tilted = {...m, projection: "orthographic" as const, centralMeridian: 91};
  assert.equal(routeMarks(tilted, undefined, r).length, 2);
  const far = projectSites(tilted, [tilted.pins![1]])[0];
  assert.equal(snapSite(tilted, far, 1).pin, undefined);
  assert.equal(routePath(tilted, {...r, mode: "curve"}), undefined);
});
test("the rail and divided-road samples match the actual print style, direction and size", async () => {
  for (const trackStyle of ["double", "rail"] as const) {
    const m = appendRoute(world, track, {
      track: trackStyle,
      strokeWidth: 2.3,
      tieSpacing: 7,
      innerRatio: 0.42,
      arrow: "both",
    });
    const key = legendForMap(m, m);
    assert.equal(key.entries.length, 1);
    const entry = key.entries[0];
    assert.deepEqual([entry.track, entry.arrow, entry.tieSpacing, entry.innerRatio], [trackStyle, "both", 7, 0.42]);
    assert.equal(route(scaleMap(m, 2)).tieSpacing, 14);
    assert.match(mapTerms([m]), trackStyle === "rail" ? /침목/ : /이중선/);
    const svg = await renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, marks: [m, key]})));
    assert.doesNotMatch(svg, /NaN|Infinity/);
    const pen = 2.3 * (trackStyle === "double" ? 0.42 : 0.7);
    const widths = Array.from(svg.matchAll(/stroke-width="([\d.]+)"/g), (a) => Number(a[1]));
    assert(widths.filter((v) => Math.abs(v - pen) < 0.001).length >= 2);
  }
});
test("invalid coordinates, symbol styling and excessive site lists are rejected before painting", () => {
  const m = appendRoute(world, track);
  for (const bad of [{lat: 91, lon: 11}, {lat: -91, lon: 0}, {lat: 10, lon: 181}, {lon: 13}, {lon: 1, lat: 70, x: 5}]) {
    assert.throws(() => assertFigureSchema(doc({...m, routes: [{...route(m), via: [bad]} as MapRoute]})));
  }
  for (const bad of [{track: "road"}, {tieSpacing: 0}, {innerRatio: 1}, {via: Array(501).fill({lon: 3, lat: 0})}]) {
    assert.throws(() => assertFigureSchema(doc({...m, routes: [{...route(m), ...bad} as MapRoute]})));
  }
  assert.equal(routeMarks(koreaWithBadLon(), undefined, {from: 0, to: 1}).length, 0);
  function koreaWithBadLon() {
    return {
      ...korea,
      pins: [
        {lon: 1, lat: 23, label: ""},
        {lon: 129, lat: 35, label: ""},
      ],
    };
  }
});
test("the printed fork, provincial coverage and both line styles survive the five exam imports", () => {
  const rail = sample("2026-JUN-hangukji-Q14");
  assert.deepEqual(
    rail.routes!.map((r) => [r.from, r.to]),
    [
      [0, 1],
      [1, 2],
      [1, 2],
    ],
  );
  assert.equal(rail.pins!.length, 3);
  for (const id of ["2027-CSAT-hangukji-Q08", "2027-JUN-hangukji-Q04", "2024-SEP-hangukji-Q02"]) {
    const m = sample(id);
    assert.equal(route(m).track, "double");
    assert.equal(route(m, 1).track, undefined);
    if (id.startsWith("2027-CSAT")) assert(m.provinces!.includes("52"));
    for (const r of m.routes!) assert((r.via?.length ?? 0) > 8);
  }
  const road = sample("2025-CSAT-hangukji-Q08");
  assert.equal(road.regions?.[0].leaderCount, 3);
});
