import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {legendForMap} from "../../src/maps/map-key.js";
import {routeGrip, routeMarks} from "../../src/maps/world-routes.js";
import {mapProjection, type WorldMapMark} from "../../src/maps/world-map.js";
const m: WorldMapMark = {
  type: "worldMap",
  x: 0,
  y: 0,
  width: 600,
  height: 300,
  centralMeridian: 120,
  equator: 200,
  scale: 1.6,
  pins: [
    {lon: 90, lat: 28, label: "A"},
    {lon: 150, lat: 28, label: "B"},
  ],
  routes: [{from: 0, to: 1, mode: "straight", arrow: "both", dash: [5, 3], headSize: 9}],
};
test("bend handles change paper curvature without moving the geographic anchors and can straighten again", () => {
  const at = routeGrip(m, m.routes![0])!.mid;
  const drag = (s: WorldMapMark, dy: number, alt = false) =>
    dragMap(s, {id: "0", part: "bend"}, at, {x: at.x, y: at.y + dy}, [], true, alt) as WorldMapMark;
  const n = drag(m, -29.5);
  assert.equal(n.routes![0].mode, "curve");
  assert.equal(n.routes![0].bend, -30);
  assert.deepEqual(n.pins, m.pins);
  assert.equal(routeGrip(n, n.routes![0])!.mid.y, at.y - 30);
  assert.equal(drag(n, 12, true).routes![0].mode, "straight");
  const larger = scaleMap(n, 2);
  const r = larger.routes![0];
  assert.equal(r.bend, -60);
  assert.deepEqual(r.dash, [10, 6]);
  assert.equal(r.headSize, 18);
  assert.equal(legendForMap(larger, m).entries.at(-1)!.symbol, "arrow");
});
test("arrows use local endpoint tangents and a hidden globe endpoint never acquires a printed head", async () => {
  for (const mode of ["straight", "curve", "greatCircle"] as const) {
    const r = {...m.routes![0], mode, bend: -35};
    const marks = routeMarks(m, mapProjection(m), r);
    assert.equal(marks.length, 3);
    const svg = await renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, marks: [{...m, routes: [r]}]})));
    assert.doesNotMatch(svg, /NaN|Infinity/);
    assert.match(svg, /stroke-dasharray="5[ ,]3"/);
    const globe = {...m, projection: "orthographic" as const, centralMeridian: 26};
    const visible = routeMarks(globe, mapProjection(globe), r);
    assert.equal(visible.length, mode === "greatCircle" ? 2 : 0);
  }
});
