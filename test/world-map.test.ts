import assert from "node:assert/strict";
import test from "node:test";
import { compileFigure, renderSVG, type FigureSpec, type WorldMapMark } from "../src/index.js";
import { mapProjection, worldMap } from "../src/world-map.js";
import coarse from "world-atlas/countries-110m.json" with { type: "json" };

const map: WorldMapMark = {
  type: "worldMap",
  x: 8,
  y: 8,
  width: 720,
  height: 320,
  scale: 2,
  equator: 200,
  centralMeridian: 150,
  stretchY: 1.05,
};
const doc = (mark: WorldMapMark): FigureSpec => ({
  figureVersion: 1,
  page: { width: 736, height: 336 },
  marks: [mark],
});

test("geographic handles invert across the antimeridian for both projections", () => {
  for (const projection of ["miller", "equirectangular"] as const) {
    const project = mapProjection({ ...map, projection });
    assert.deepEqual(project([150, 0]), [360, 200]);
    const xy = project([-80, 36])!;
    assert.ok(Math.abs(xy[0] - 620) < 1e-6);
    const [lon, lat] = project.invert!(xy)!;
    assert.ok(Math.abs(lon + 80) < 1e-6 && Math.abs(lat - 36) < 1e-6);
  }
});

test("worldMap lowers to offline clipped paths, country fills, pins and labels", async () => {
  const spec = compileFigure(
    doc({
      ...map,
      borders: true,
      countries: [{ id: "076", fill: "#123456" }],
      pins: [
        { label: "A", lon: 120, lat: 45 },
        { label: "B", lon: -60, lat: 0, dx: 32, leader: true, area: { rx: 13, ry: 5, angle: 30 } },
        { label: "outside", lon: 10, lat: -80 },
      ],
    }),
  );
  const svg = await renderSVG(spec);
  assert.match(svg, /clip-path=/);
  assert.match(svg, /#123456/);
  assert.match(svg, />A</);
  assert.match(svg, />B</);
  assert.doesNotMatch(svg, /outside|<image|NaN|Infinity/);
});

test("preview projection never changes full-detail output, including small countries", () => {
  const mark = { ...map, countries: [{ id: "702", fill: "#aaaaaa" }] };
  const full = worldMap(mark);
  const preview = worldMap(mark, coarse as unknown as Parameters<typeof worldMap>[1]);
  assert.ok(JSON.stringify(preview).length < JSON.stringify(full).length / 2);
  assert.match(JSON.stringify(preview), /#aaaaaa/);
  assert.deepEqual(worldMap(mark), full);
});

test("worldMap rejects invalid coordinates and unknown country codes", () => {
  assert.throws(() => compileFigure(doc({ ...map, pins: [{ lon: 0, lat: 100, label: "A" }] })), /lat/);
  assert.throws(() => compileFigure(doc({ ...map, countries: [{ id: "999", fill: "red" }] })), /country ID/);
});
