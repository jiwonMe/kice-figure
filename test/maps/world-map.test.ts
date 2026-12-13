import assert from "node:assert/strict";
import test from "node:test";
import { compileFigure, renderSVG, type FigureSpec, type WorldMapMark } from "../../src/index.js";
import { mapProjection, worldMap } from "../../src/maps/world-map.js";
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

test("conic pin coordinates survive inverse projection and changing the standard parallel", () => {
  for (const parallel of [30, 45, 60]) {
    const project = mapProjection({ ...map, projection: "conic", parallel, centralMeridian: -97 });
    const [lon, lat] = project.invert!(project([-87.63, 41.88])!)!;
    assert.ok(Math.abs(lon + 87.63) < 1e-6 && Math.abs(lat - 41.88) < 1e-6);
  }
});

test("routes use the current projection and reject missing endpoints", () => {
  const pins = [
    { lon: 170, lat: 35, label: "A" },
    { lon: -160, lat: 45, label: "B" },
  ];
  const routes = [{ from: 0, to: 1, stroke: "#123abc" }];
  const route = (centralMeridian: number) => {
    const marks = worldMap({ ...map, centralMeridian, pins, routes }).marks!;
    const m = marks.find((m) => m.type === "path" && JSON.stringify(m).includes("#123abc"));
    assert.ok(m?.type === "path");
    return (m.encode!.update!.path as { value: string }).value;
  };
  assert.equal(route(0).split("M").length - 1, 2);
  assert.equal(route(150).split("M").length - 1, 1);
  assert.throws(() => compileFigure(doc({ ...map, pins: [], routes })), /routes/);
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

test("small island winding never paints a Pacific-only viewport as land", () => {
  const ocean = worldMap({
    ...map,
    projection: "equirectangular",
    width: 254,
    height: 203,
    centralMeridian: -160,
    scale: 78,
    equator: 3089,
  });
  assert.equal(
    ocean.marks?.some((mark) => mark.type === "path"),
    false,
  );
  const coast = worldMap({
    ...map,
    projection: "equirectangular",
    width: 254,
    height: 203,
    centralMeridian: 129.625,
    scale: 78,
    equator: 3089,
  });
  assert.ok(coast.marks?.some((mark) => mark.type === "path"));
});

test("worldMap rejects invalid coordinates and unknown country codes", () => {
  assert.throws(() => compileFigure(doc({ ...map, pins: [{ lon: 0, lat: 100, label: "A" }] })), /lat/);
  assert.throws(() => compileFigure(doc({ ...map, countries: [{ id: "999", fill: "red" }] })), /country ID/);
});
