import assert from "node:assert/strict";
import test from "node:test";
import {geoEquirectangular, geoOrthographic} from "d3-geo";
import {mapPath, measurePolygons} from "../../src/maps/map-path.js";

test("region hits use the exact unrounded geometry of the printed polygon", () => {
  const land = {
    type: "MultiPolygon" as const,
    coordinates: [
      [
        [[-20, -20], [-20, 30], [40, 30], [40, -20], [-20, -20]],
        [[5, 0], [15, 0], [15, 20], [5, 20], [5, 0]],
      ],
      [[[170, 0], [170, 15], [-174, 15], [-174, 0], [170, 0]]],
      [[[67, 0], [67, 0.05], [67.05, 0.05], [67.05, 0], [67, 0]]],
    ],
  };
  for (const projection of [
    geoEquirectangular(),
    geoEquirectangular().clipExtent([[470, 170], [540, 270]]),
    geoOrthographic().rotate([45, 5]),
  ]) {
    for (const [detail, area] of [[0, 0], [0.08, 0], [0.64, 1]]) {
      const path = mapPath(projection, detail, area);
      const measure = measurePolygons(path);
      assert.deepEqual(measure(land), {d: path(land), area: path.area(land), center: path.centroid(land)});
      assert.equal(measure({type: "Polygon", coordinates: []}), undefined);
    }
  }
});
