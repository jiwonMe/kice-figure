import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {Path} from "../../src/workspace/figure-path.js";
import {recordSheet} from "../../src/workspace/sheet.js";
import type {KoreaMapMark as Chart} from "../../src/maps/korea-map.js";
import {koreaDegrees, koreaMetres} from "../../src/maps/korea-tm.js";
import {koreaLocation, koreaProjector} from "../../src/maps/pin-coordinates.js";
import {koreaMap, koreaLayout} from "../../src/maps/korea-map.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {mapItems, changeLabels} from "../../src/maps/map-labels.js";
import {groundPoint, moveMap, mapSymbols, removeMapItems, frameKoreaPins} from "../../src/maps/map-edit.js";
import {routeGrip} from "../../src/maps/map-routes.js";
import {scaleMap} from "../../src/maps/map-size.js";

// Control points transformed independently by PROJ, EPSG:4326 → 5179.
const control = [
  [127.5, 38, 1000000, 2000000],
  [126.978, 37.5665, 953901.16531215, 1952032.08097909],
  [129.0756, 35.1796, 1143467.37966457, 1688281.98207151],
  [126.5312, 33.4996, 910010.5457117, 1501279.78886601],
  [130.9057, 37.4848, 1301137.47194902, 1948290.12652665],
  [131.86945, 37.2429, 1387637.56301197, 1924958.82886477],
];
const near = (v: number, u: number, tol = 1e-5) => assert(Math.abs(v - u) < tol, `${v} vs ${u}`);
function chart(): Chart {
  return {
    type: "koreaMap",
    x: 0,
    y: 0,
    width: 450,
    height: 530,
    level: "province",
    pins: control.slice(1).map(([lon, lat], i) => ({lon, lat, label: String.fromCharCode(i + 65)})),
    insets: [
      {area: "jeju", x: 4, y: 435, width: 132, height: 81, mainIsland: true, padding: 6},
      {area: "ulleung", x: 361, y: 80, width: 57, height: 45, padding: 4},
      {area: "dokdo", x: 395, y: 129, width: 45, height: 38, padding: 4},
    ],
  };
}
test("hiding administrative boundaries retains the merged coastline, inset islands, data and region hit targets", () => {
  const regions = [{id: "11", fill: "#999999", label: "서울"}];
  const m: Chart = {...chart(), regions, boundaries: false, outline: {mainland: true}};
  const hidden = koreaLayout(m);
  assert(hidden.coast && hidden.outline && hidden.coast !== hidden.outline);
  assert.deepEqual(hidden.paths, koreaLayout({...m, boundaries: true}).paths);
  assert.equal(koreaLayout({...m, boundaries: true}).coast, "");
  const marks = koreaMap(m).marks!;
  const layer = marks.filter((q: any) => q.encode?.update?.path?.value === hidden.coast);
  assert.equal(layer.length, 2);
  assert(marks.some((q: any) => q.encode?.update?.fill?.value === regions[0].fill));
  assert.equal(mapItems(m, hidden.paths).find((q) => q.id === "11")?.row.label, "서울");
  const view = koreaLayout({...m, level: "city"});
  assert(view.coast.length > view.outline.length);
});
test("the Korean metric transform agrees with six independent PROJ controls to the millimetre", () => {
  for (const [lon, lat, x, y] of control) {
    const [u, v] = koreaMetres(lon, lat);
    near(x, u, 0.001);
    near(y, v, 0.001);
    const [a, b] = koreaDegrees(x, y)!;
    near(lon, a, 1e-8);
    near(lat, b, 1e-8);
  }
  assert(!koreaDegrees(Infinity, NaN));
});
test("each Korean inset uses its own inverse, including after a move, zoom, rotation and scaling", () => {
  const m = chart();
  const turn = {...m, view: {...koreaLayout(m).view, rotation: 4}};
  const pan = moveMap(turn, {x: 204, y: 220}, {x: 220, y: 228}, 1.07) as Chart;
  for (const obj of [m, turn, pan, scaleMap(pan, 1.5)]) {
    const project = koreaProjector(obj);
    for (const [i, pin] of obj.pins!.entries()) {
      const [x, y] = project([pin.lon, pin.lat]);
      if (i > 1) {
        const b = obj.insets![i - 2];
        assert(x > b.x && y > b.y && x < b.x + b.width && y < b.y + b.height, b.area);
      }
      const [u, v] = koreaLocation(obj, x, y)!;
      near(u, pin.lon, 1e-8);
      near(v, pin.lat, 1e-8);
      const p = groundPoint(obj, {x, y})!;
      assert.equal(p.lon, pin.lon);
      assert.equal(p.lat, pin.lat);
    }
  }
  const anchors = mapItems(m, []);
  assert.equal(anchors.length, 5);
  const shifted = dragMap(m, {part: "inset", id: "jeju"}, {x: 0, y: 0}, {x: 18, y: -12}, []);
  const next = mapItems(shifted, []);
  near(next[2].x, anchors[2].x + 18);
  near(next[2].y, anchors[2].y - 12);
  assert.deepEqual(m.pins, shifted.pins);
  near(next[0].x, anchors[0].x);
  const solo = frameKoreaPins(m, [2]);
  assert.equal(solo.insets!.length, 2);
  assert.deepEqual(solo.pins, m.pins);
  near(mapItems(solo, []).find((p) => p.id === "pin:2")!.x, solo.width / 2);
});
test("moving two Korean sites honours Shift, preserves every label and re-indexes incident routes only", () => {
  const m = chart();
  m.routes = [
    {from: 0, to: 1},
    {from: 1, to: 2},
    {from: 0, to: 2},
  ];
  const ids = ["pin:0", "pin:1"];
  const pts = mapItems(m, []);
  const next = dragMap(m, {id: ids[0], part: "point"}, pts[0], {x: pts[0].x + 7, y: pts[0].y + 2}, ids, true);
  const after = mapItems(next, []);
  assert.deepEqual(next.pins!.slice(2), m.pins!.slice(2));
  for (const [i, p] of pts.slice(0, 2).entries()) {
    near(after[i].x, p.x + 7);
    near(after[i].y, p.y);
    assert.equal(after[i].pin!.label, p.pin!.label);
  }
  const styled = changeLabels(next, ids, () => ({leader: true, label: "가", dy: -27}));
  assert.equal(styled.pins![0].dy, -27);
  assert(styled.type === "koreaMap" && !styled.regions?.length);
  assert.deepEqual(mapSymbols(m, "latin", 2), ["F", "G"]);
  assert.deepEqual(removeMapItems(m, ["pin:1"]).routes, [{from: 0, to: 1}]);
  const sheet = recordSheet({figureVersion: 1, marks: [m]}, ["marks", 0, "pins"], "pins")!;
  const changes = sheet.removeRow!(1);
  assert.deepEqual(changes[1][1], [{from: 0, to: 1}]);
});
test("projected Korea routes, area captions and labels share the editor, schema and print paths", async () => {
  const m = chart();
  m.pins![0].area = {rx: 21, ry: 18, edge: "dashed", underlay: true};
  m.pins![2].card = {width: 90};
  m.routes = [
    {from: 0, to: 1, mode: "curve", bend: 22, arrow: "end"},
    {from: 1, to: 2, mode: "greatCircle"},
  ];
  const g = routeGrip(m, m.routes[0])!;
  assert.equal(g.bend, 22);
  const doc = {figureVersion: 1 as const, page: {width: 460, height: 540}, marks: [m]};
  const sources = new Map<string, Path>();
  compileFigureInput(doc, new Map(), sources);
  const labels = new Set(Array.from(sources.values(), (v) => v.join(".")));
  for (let i = 0; i < 5; i++) assert(labels.has("marks.0.pins." + i + ".label"));
  const svg = await renderSVG(compileFigure(assertFigureSchema(doc)));
  assert(!/NaN|Infinity/.test(svg));
  assert.throws(() => koreaMap({...m, routes: [{from: 0, to: 9}]}), /routes/);
  assert.throws(() => assertFigureSchema({...doc, marks: [{...m, pins: [{label: "", lat: 99, lon: 126}]}]}));
});
