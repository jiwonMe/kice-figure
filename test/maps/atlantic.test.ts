import assert from "node:assert/strict";
import test from "node:test";
import {mapProjection, locationAt} from "../../src/maps/world-projection.js";
import {worldPaths, worldMap, type WorldMapMark} from "../../src/maps/world-map.js";
import {fitWorld, frameCountries, moveMap} from "../../src/maps/map-edit.js";

const source: WorldMapMark = {
  type: "worldMap",
  x: 0,
  y: 0,
  width: 760,
  height: 375,
  centralMeridian: 0,
  equator: 243,
  scale: 2,
};
const m = fitWorld(source, "세계 · 대륙 이어 보기");
test("the Atlantic cut leaves Greenland and Iceland whole on opposite sides", () => {
  const islands = worldPaths(m, ["304", "352"]);
  for (const [id, side] of [
    ["304", "right"],
    ["352", "left"],
  ]) {
    const land = islands.find((q) => q.id === id)!;
    const xs = [...land.d.matchAll(/[ML]([0-9.]+),/g)].map((x) => +x[1]);
    assert.ok(xs.length > 50);
    assert.ok(side === "right" ? Math.min(...xs) > m.width * 0.75 : Math.max(...xs) < m.width * 0.12);
  }
  assert.equal(frameCountries(m, ["304", "352"]).seam, undefined);
  assert.equal(fitWorld(m, "아메리카").seam, undefined);
});
test("Atlantic coordinates, zoom anchors, inverse points and custom Miller spacing agree", () => {
  for (const millerFactor of [0.68718, 0.8, 0.98]) {
    const view = {...m, millerFactor};
    const p = mapProjection(view);
    for (const ll of [
      [-21.94, 64.14],
      [-28, 65],
      [-16, 73],
      [-26, 19],
      [127, 37],
      [-64, 10],
    ] as [number, number][]) {
      const [x, y] = p(ll)!;
      const q = locationAt(view, x, y)!;
      assert.ok(Math.hypot(q[0] - ll[0], q[1] - ll[1]) < 1e-6);
      const zoom = moveMap(view, {x, y}, {x: x + 4, y: y + 5}, 1.25) as WorldMapMark;
      const [u, v] = mapProjection(zoom)(ll)!;
      assert.ok(Math.hypot(u - x - 4, v - y - 5) < 1e-5);
    }
  }
  const a = worldMap(m),
    b = worldMap({...m, millerFactor: 0.688});
  assert.notDeepEqual(a.marks![1], b.marks![1]);
  assert.deepEqual(a.marks![1], worldMap(m).marks![1]);
});
