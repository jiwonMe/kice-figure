import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {applyResult, parseResult} from "../../src/assistant/patch.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";
import {layerResize} from "../../src/workspace/layer-resize.js";
import {makeRouteStrip} from "../../src/diagrams/route-strip/presets.js";
import {routeLayout, routePositions, fitRouteWidth} from "../../src/diagrams/route-strip/layout.js";
import {mergeLeg, readLeg, routeWeights, routeTotal} from "../../src/diagrams/route-strip/distance.js";
import {
  spaceRow,
  toggleRouteHub,
  hubKey,
  stopKey,
  routeStripPart,
  routeTextKey,
  insertStop,
  removeRouteStripPart,
  moveStops,
  stopIndex,
  patchRow,
  patchStop,
  addRoute,
  rowKey,
} from "../../src/diagrams/route-strip/edit.js";
import {routeSheet} from "../../src/diagrams/route-strip/sheet.js";
import {routeRows, routeStops, type RouteStripMark as Strip} from "../../src/diagrams/route-strip/types.js";
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-7, a + " ≠ " + b);
const compare = () => makeRouteStrip(250, 180, 1, "compareRoutes");
const blank = () => makeRouteStrip(250, 180, 1, "directRoute");
const doc = (m: Strip) => ({figureVersion: 1 as const, page: {width: 500, height: 360}, marks: [m]});
const valid = (m: Strip) => compileFigure(assertFigureSchema(doc(m)));
const sample = (name: string) =>
  JSON.parse(
    readFileSync(
      new URL(
        "../examples/reference/" + name + ".figure.json",
        import.meta.resolve("kice-figure/schema/figure-v1.schema.json"),
      ),
      "utf8",
    ),
  );
test("four geography references contain native editable objects and no source images", async () => {
  for (const [id, types] of [
    ["2024-CSAT-hangukji-Q08-F01", ["routeStrip", "koreaMap"]],
    ["2024-JUN-hangukji-Q16-F01", ["routeStrip", "koreaMap"]],
    ["2024-JUN-hangukji-Q19-F01", ["flowDiagram", "columnChart", "table", "koreaMap"]],
    ["2026-CSAT-hangukji-Q14-F01", ["koreaMap", "examCard", "symbolLegend"]],
  ] as const) {
    const figure = sample(id);
    for (const type of types) assert.ok(figure.marks.some((m: Strip) => m.type === type));
    const svg = await renderSVG(compileFigure(assertFigureSchema(figure)));
    assert.doesNotMatch(svg, /<image|NaN|Infinity/);
  }
  const m: Strip = sample("2024-JUN-hangukji-Q16-F01").marks[1];
  assert.deepEqual(m.rows.map(routeTotal), ["116km", "97.2km", "53.2km"]);
  assert.ok(
    routeLayout(m).rows.every((row) =>
      row.labels.filter((t) => t.field === "distance").every((t) => t.origin.y === row.y),
    ),
  );
});
test("authoring a new stop divides and recombines the leg without dropping labels or units", () => {
  const m = blank(),
    a = insertStop(m, 0, 1);
  const {stops} = a.next.rows[0];
  assert.deepEqual(
    stops.slice(1).map((s) => s.distance?.text),
    ["15 km", "15 km"],
  );
  assert.equal(stops[2].label!.text, "도착");
  assert.deepEqual(removeRouteStripPart(a.next, a.key!), m);
  const sliced = insertStop(compare(), 1, 1, 0.25).next;
  assert.deepEqual(routeWeights(sliced.rows[1]), [1.8, 5.4, 57, 33]);
  near(routePositions(sliced.rows[1])[1], 1 / 12);
  assert.equal(routeTotal(sliced.rows[1]), "97.2 km");
  assert.equal(routeTotal(removeRouteStripPart(sliced, stopKey(1, 1))!.rows[1]), "97.2 km");
  assert.equal(readLeg({text: "1,234.5㎞"})?.n, 1234.5);
  assert.equal(mergeLeg({text: "10분"}, {text: "5분"})?.text, "15분");
  assert.equal(mergeLeg({text: "10분"}, {text: "5km"})?.text, "10분 + 5km");
  assert.equal(mergeLeg({text: "x"}, {text: "y"})?.text, "x + y");
  valid(sliced);
});
test("distance mode is proportional between manual stations and reversible in page space", () => {
  const m = spaceRow(compare(), 0, "distance");
  const r = patchStop(m, 0, 2, {at: 0.7});
  const p = routePositions(r.rows[0]);
  near(p[1], (0.7 * 17) / 56);
  near(p[2], 0.7);
  const a = routeLayout(r).rows[0],
    b = routeLayout(patchRow(r, 0, {reverse: true})).rows[0];
  for (const s of a.stops) near(s.center.x + b.stops[s.j].center.x, m.width);
  for (const l of a.legs) near(l.mid.x + b.legs[l.j - 1].mid.x, m.width);
  assert.deepEqual(
    spaceRow(r, 0, "equal").rows[0].stops.map((q) => q.at),
    [undefined, undefined, undefined, undefined],
  );
  assert.equal(routeWeights(patchStop(r, 0, 1, {distance: {text: "10분"}}).rows[0]), undefined);
});
test("distance labels move outside narrow lanes until fit to width and manual offsets win", () => {
  const m = spaceRow(compare(), 1, "distance");
  const distance = (s: Strip) => routeLayout(s).rows[1].labels.find((t) => t.j === 1 && t.field === "distance")!;
  const g = routeLayout(m);
  assert.ok(distance(m).box.y > g.rows[1].y);
  const [a, b] = g.rows[1].stops;
  assert.ok(a.radius + b.radius < b.center.x - a.center.x);
  near(b.at, 7.2 / 97.2);
  const manual = patchStop(m, 1, 1, {distance: {text: "약 15분"}});
  assert.equal(manual.rows[1].spacing, undefined);
  assert.deepEqual(routePositions(manual.rows[1]), routePositions(m.rows[1]));
  near(distance(m).origin.y, g.rows[1].y);
  near(distance(m).box.y, distance(m).origin.y + distance(m).dy);
  const width = fitRouteWidth(m);
  assert.ok(width > m.width);
  near(distance({...m, width}).box.y, g.rows[1].y);
  near(distance(patchStop(m, 1, 1, {distance: {text: "7.2 km", dy: 2}})).box.y, g.rows[1].y + 2);
});
test("multi-drag preserves screen direction across rows, snaps to a column and clamps before collisions", () => {
  const m = patchRow(compare(), 1, {reverse: true});
  const stops = [stopIndex(0, 1), stopIndex(1, 2)];
  const next = moveStops(m, stops, 10);
  const at = (q: Strip) => routeLayout(q).rows.map((r) => r.stops.map((s) => s.center.x));
  const p = at(next);
  near(p[0][1], 140);
  near(p[1][2], 140);
  near(p[0][2], 260);
  assert.equal(next.rows[2], m.rows[2]);
  near(at(moveStops(next, stops, -8, 4))[0][1], 130);
  near(at(moveStops(next, stops, -8, 0))[0][1], 132);
  near(at(moveStops(m, stops, 20, 0, true))[0][1], 156);
  const far = at(moveStops(m, stops, 1000));
  assert.ok(far[0][1] < far[0][2] - 30);
  near(far[0][1], far[1][2]);
  valid(next);
});
test("the author can copy, edit and remove a route without sharing stop objects", () => {
  const m = compare(),
    r = addRoute(m, 1, true);
  assert.equal(r.key, rowKey(2));
  assert.notEqual(r.next.rows[2].id, r.next.rows[1].id);
  r.next.rows[2].stops[0].label!.text = "새 출발";
  assert.equal(m.rows[1].stops[0].label!.text, "A");
  assert.deepEqual(removeRouteStripPart(r.next, r.key!), m);
  assert.equal(removeRouteStripPart(m, stopKey(1, 0)), m);
  const key = routeTextKey(1, 2, "caption");
  assert.deepEqual(routeStripPart(m, key)?.path, ["rows", 1, "stops", 2, "caption"]);
  assert.equal(routeStripPart(removeRouteStripPart(m, key)!, key), undefined);
});
test("paste from a spreadsheet grows a blank two-endpoint route in one edit and rejects invalid positions", () => {
  const sheet = routeSheet(blank(), ["marks", 0], 0);
  const edit = sheet.write({row: 0, col: 0}, [
    ["수원", "", "0"],
    ["안양", "15 km", "30%"],
    ["서울", "35 km", "100"],
  ]);
  const m = edit[0][1] as Strip;
  assert.equal(m.rows[0].stops[1].caption!.text, "안양");
  assert.equal(m.rows[0].stops[2].label!.text, "서울");
  assert.equal(routeTotal(m.rows[0]), "50 km");
  near(routePositions(m.rows[0])[1], 0.3);
  assert.throws(() => sheet.write({row: 0, col: 1}, [["3km"]]), /B1/);
  assert.throws(() => sheet.write({row: 0, col: 2}, [["0"], ["80"], ["50"], ["100"]]), /오름차순/);
  assert.throws(() => sheet.write({row: routeStops, col: 0}, [["A"]]));
  valid(m);
});
test("print resize scales distances on paper, retaining the printed numbers and manual fractions", () => {
  const m = patchStop(compare(), 0, 1, {radius: 11, at: 0.25});
  const plan = layerResize(doc(m), ["0"], new Map([["0", {x: m.x, y: m.y, w: m.width, h: 210}]]))!;
  const n = plan.apply({x: 0, y: 0, w: m.width * 2, h: 420})[0][1] as Strip;
  near(n.width, m.width * 2);
  near(n.rows[0].stops[1].radius!, 22);
  near(n.rows[0].stops[1].at!, 0.25);
  assert.deepEqual(n.rows.map(routeTotal), m.rows.map(routeTotal));
  assert.equal(drawingAnchors(n).length, 12);
});
test("duplicate identifiers, broken order, bad unit mixes and oversize routes fail before drawing", () => {
  const m = compare();
  assert.throws(() => valid(patchRow(m, 0, {id: m.rows[1].id})));
  assert.throws(() => valid(patchStop(m, 0, 1, {id: m.rows[0].stops[2].id})));
  assert.throws(() => valid(patchStop(m, 0, 1, {at: 1})));
  assert.throws(() => valid(patchStop(m, 0, 0, {distance: {text: "50km"}})));
  assert.throws(() => valid({...m, rows: Array(routeRows + 1).fill(m.rows[0])}));
  const n = spaceRow(m, 1, "distance");
  n.rows[1].stops[1].distance!.text = "6분";
  assert.throws(() => valid(n), /단위/);
});
test("AI uses a native route template and modifies the selected leg through its JSON path", () => {
  const task = "세 경로 비교, 나들목과 휴게소, 구간별 거리",
    presets = relatedPresets(task),
    scope = {selected: ["0"]};
  assert.ok(presets.includes("compareRoutes"));
  const create = () => compare();
  const made = applyResult(
    {figureVersion: 1, marks: []},
    parseResult('{"preset":"compareRoutes"}'),
    {},
    new Map(),
    create,
  ).doc;
  assert.match(operationGuide({doc: made, task, presets, scope, create}), /routeStrip/);
  const next = applyResult(
    made,
    parseResult('{"patch":[{"op":"replace","path":"/marks/0/rows/1/stops/2/distance/text","value":"12 km"}]}'),
    scope,
  ).doc;
  assert.equal(routeTotal((next.marks![0] as Strip).rows[1]), "52.2 km");
});
test("one destination follows the outside lanes, shifted joints keep their mileage and every tip follows the circle", async () => {
  const m = makeRouteStrip(250, 180, 1, "routeHub");
  const a = routeLayout(m);
  assert.equal(a.hub!.center.y, a.gap);
  assert.equal(drawingAnchors(m).length, 13);
  assert.equal(a.rows.filter((r) => r.stops.at(-1)!.bend).length, 3);
  const b = patchRow({...m, hub: {...m.hub!, gap: 6, reach: 1, dy: -19}}, 2, {dy: 28, reverse: true});
  const {hub, rows} = routeLayout(b);
  assert.ok(hub);
  assert.equal(hub.reach, hub.minReach);
  assert.equal(hub.center.y, a.gap + 14 - 19);
  for (const r of rows) {
    const q = r.branch!;
    const closest = q.reverse ? q.base : q.tip;
    near(Math.hypot(closest.x - hub.center.x, closest.y - hub.center.y), hub.radius + 6);
    near(Math.hypot(q.top.x - q.bottom.x, q.top.y - q.bottom.y), a.headWidth);
    assert.ok(r.labels.filter((l) => l.field === "distance").every((l) => l.box.y > r.y));
    assert.ok(r.stops.at(-1)!.center.x === m.width);
  }
  assert.deepEqual(m.rows.map(routeTotal), b.rows.map(routeTotal));
  assert.deepEqual(routeStripPart(b, hubKey)?.path, ["hub", "label"]);
  const svg = await renderSVG(valid(b));
  assert.doesNotMatch(svg, /NaN|Infinity|<image/);
  assert.throws(() => valid({...b, hub: {...b.hub!, gap: -1}}));
});
test("combining and separating terminal names is reversible; independent destination signs are retained", () => {
  const m = compare(),
    shared = toggleRouteHub(m),
    g = routeLayout(shared);
  assert.deepEqual(toggleRouteHub(shared).rows, m.rows);
  assert.ok(g.rows.every((r) => !r.stops.at(-1)!.bend));
  const p = makeRouteStrip(250, 180, 1, "routeHub");
  p.hub!.label.text = "광주";
  const apart = removeRouteStripPart(p, hubKey)!;
  assert.ok(!apart.hub);
  assert.ok(apart.rows.every((r) => r.stops.at(-1)!.label!.text === "광주"));
  const again = toggleRouteHub(apart);
  assert.deepEqual(again, p);
  const add = addRoute(p, 1);
  assert.equal(add.next.rows[2].stops.at(-1)!.label, undefined);
  const map = sample("2024-CSAT-hangukji-Q08-F01").marks[0] as Strip;
  assert.equal(map.hub!.label.text, "광주");
  assert.deepEqual(map.rows.map(routeTotal), ["71km", "115km", "120km", "71km"]);
  const plan = layerResize(doc(map), ["0"], new Map([["0", {x: 0, y: 0, w: 490, h: 360}]]))!;
  const n = plan.apply({x: 0, y: 0, w: 980, h: 720})[0][1] as Strip;
  for (const k of ["reach", "gap", "lineWidth", "radius", "headWidth", "headLength"] as const)
    near(n.hub![k]!, 2 * map.hub![k]!);
  assert.ok(relatedPresets("여러 출발지에서 공통 도착지로 가는 경로").includes("routeHub"));
});
test("an undirected section key grows with its endpoint captions and has no arrow head", async () => {
  const m = makeRouteStrip(280, 120, 1, "sectionLegend");
  const g = routeLayout(m);
  assert.equal(g.rows[0].headLength, 0);
  assert.equal(g.rows[0].path, "M0,0L52,0");
  assert.equal(g.rows[0].stops[1].center.x, 52);
  assert(g.box && g.box.height > 72 && g.box.width > 98);
  assert((await renderSVG(valid(m))).includes("white"));
  m.rows[0].stops[0].caption!.text = "조사 시작 지점";
  m.line!.dash = [3, 2];
  assert(routeLayout(m).box!.width > g.box.width);
  const result = await renderSVG(valid(m));
  assert(result.includes('stroke-dasharray="3,2"') && !/NaN|Infinity/.test(result));
  delete m.line;
  assert(routeLayout(m).rows[0].headLength > 0);
});
