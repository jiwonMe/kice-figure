import assert from "node:assert/strict";
import test from "node:test";
import {compileFigure, renderSVG} from "../../src/index.js";
import {boundaryVisible, setBorders} from "../../src/maps/world-borders.js";
import {worldMap, type WorldMapMark} from "../../src/maps/world-map.js";
import {scaleMap} from "../../src/maps/map-size.js";
import coarse from "world-atlas/countries-110m.json" with {type: "json"};
const map: WorldMapMark = {
  type: "worldMap",
  x: 0,
  y: 0,
  width: 460,
  height: 280,
  scale: 8.3,
  centralMeridian: 9,
  equator: 585,
};
const pair = ["276", "250"];

test("a common outline excludes interior and unrelated borders, with no dependency on country order", () => {
  for (const k of ["each", "outline", "hideWithin"] as const) {
    assert.equal(boundaryVisible(k, true, false), true);
    assert.equal(boundaryVisible(k, false, true), true);
    assert.equal(boundaryVisible(k, true, true), k === "each");
    assert.equal(boundaryVisible(k, false, false), k === "hideWithin");
  }
  const marked = setBorders(map, [...pair, pair[1]], "outline");
  assert.deepEqual(marked.borderScope, {mode: "outline", ids: ["250", "276"]});
  assert.equal(setBorders(marked, []).borderScope, undefined);
  assert.equal(map.borders, undefined);
});

test("scoped meshes update immediately, stay separate from coastlines and survive preview and resize", async () => {
  const group = setBorders(
    {
      ...map,
      borderStyle: {stroke: "#663311", strokeWidth: 1.3, dash: [3.2, 2.4]},
      countries: [{id: "250", fill: "#eeeeee"}],
    },
    pair,
    "outline",
  );
  const original = worldMap(group);
  const each = worldMap(setBorders(group, pair, "each"));
  assert.notDeepEqual(original, each);
  const draft = worldMap(group, coarse as unknown as Parameters<typeof worldMap>[1]);
  assert.notDeepEqual(draft, original);
  assert.deepEqual(worldMap(group), original);
  const doubled = scaleMap(group, 2);
  assert.deepEqual(doubled.borderScope, group.borderScope);
  assert.deepEqual(doubled.borderStyle?.dash, [6.4, 4.8]);
  const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 460, height: 280}, marks: [group]}));
  assert.match(svg, /#663311/);
  assert.match(svg, /stroke-dasharray="3\.2[ ,]2\.4"/);
  const solid = await renderSVG(compileFigure({figureVersion: 1, marks: [{...group, borderStyle: {dash: []}}]}));
  assert.doesNotMatch(solid, /stroke-dasharray/);
  assert.throws(() => worldMap(setBorders(map, ["999"], "outline")), /Unknown country/);
});
