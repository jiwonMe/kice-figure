import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { zonePath } from "../../src/maps/zones/path.js";
import { graticuleLayout } from "../../src/maps/graticule-layout.js";
import { pinProjector } from "../../src/maps/pin-coordinates.js";
import { removeMapPin } from "../../src/workspace/sheet.js";
import type { FigureMark, FigureSpec } from "../../src/types.js";

const directory = new URL(
  "../examples/reference/",
  import.meta.resolve("kice-figure/schema/figure-v1.schema.json"),
);
function flatten(marks: FigureMark[]): FigureMark[] {
  return marks.flatMap((m) => (m.type === "group" ? flatten(m.marks ?? []) : [m]));
}

test("map references use geographic marks, never traced paths or embedded images", () => {
  let count = 0;
  for (const name of readdirSync(directory).filter((n) => n.endsWith(".figure.json"))) {
    const doc: FigureSpec = JSON.parse(readFileSync(new URL(name, directory), "utf8"));
    assert.ok(!doc.usermeta || !("mapSource" in doc.usermeta), name);
    const marks = flatten(doc.marks ?? []);
    const maps = marks.filter((m) => m.type === "worldMap" || m.type === "koreaMap");
    if (!maps.length) continue;
    count++;
    assert.ok(!marks.some((m) => m.type === "path" || m.type === "image"), name);
    for (const map of maps) {
      const regions = map.type === "koreaMap"
        ? map.regions?.length
        : map.countries?.length || map.divisions?.regions?.length;
      const guides = map.type === "worldMap" ? graticuleLayout(map) : [];
      // A coastal identification question uses a parallel and a meridian as its only locators.
      const crossing = guides.some(q => q.g.axis === "lat") && guides.some(q => q.g.axis === "lon");
      // A historic area can be defined entirely by geographic vertices.
      // Check the actual projected boundary, as strictly as point locators.
      for (const zone of map.zones ?? []) {
        const path = zonePath(map, zone);
        assert.ok(path?.d && !/NaN|Infinity/.test(path.d), name);
        assert.equal(path.anchors.length, zone.vertices.length, name);
        assert.ok(path.anchors.length >= 3, name);
        assert.ok(path.anchors.every(({x, y}) => x >= 0 && x <= map.width && y >= 0 && y <= map.height),
          name + " zone vertex outside map");
      }
      assert.ok(map.pins?.length || regions || crossing || map.zones?.length, name);
      const project = pinProjector(map);
      for (const point of map.pins ?? []) {
        const [x, y] = project([point.lon, point.lat])!;
        assert.ok(x >= 0 && x <= map.width && y >= 0 && y <= map.height, `${name}: ${point.label} outside map`);
      }
    }
  }
  assert.ok(count >= 60);
});

test("removing a route endpoint removes its incident edges and preserves remaining connections", () => {
  const changes = removeMapPin(
    {
      type: "worldMap",
      x: 0,
      y: 0,
      width: 360,
      height: 180,
      scale: 1,
      centralMeridian: 0,
      equator: 90,
      pins: [0, 1, 2].map((lon) => ({ lon, lat: 0, label: String(lon) })),
      routes: [
        { from: 0, to: 1 },
        { from: 2, to: 0 },
      ],
    },
    ["marks", 0],
    1,
  );
  assert.deepEqual(changes[1], [["marks", 0, "routes"], [{ from: 1, to: 0 }]]);
});
