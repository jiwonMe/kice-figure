import test from "node:test";
import assert from "node:assert/strict";
import {compileFigure, renderSVG} from "../../../src/index.js";
import type {RayDiagramMark} from "../../../src/physics/waves/ray-types.js";
import {rayLayout, surfaceProjection} from "../../../src/physics/waves/ray-geometry.js";
import {
  addRayPart,
  dropRayPoint,
  insertRayPoint,
  placeRayNode,
  removeRayPart,
  resizeRayArc,
  reverseRay,
} from "../../../src/physics/waves/ray-edit.js";
import {rayLegSheet, rayNodeSheet} from "../../../src/physics/waves/ray-sheet.js";

const optical: RayDiagramMark = {
  type: "rayDiagram",
  x: 120,
  y: 130,
  nodes: [
    {id: "A", x: -60, y: 0},
    {id: "B", x: 60, y: 0},
    {id: "P", x: -40, y: -40},
    {id: "O", on: "face", at: 0.5, normal: {}},
    {id: "Q", on: "rim", at: 315, normal: {forward: 32}},
  ],
  boundaries: [
    {id: "face", kind: "line", from: "A", to: "B"},
    {id: "rim", kind: "arc", center: "O", radius: 80, start: 180, sweep: 180},
  ],
  media: [{id: "glass", rim: "rim", fill: "#aaa"}],
  rays: [{id: "l", via: ["P", "O", "Q"], heads: [0.45, 0.7], emitter: {width: 6, length: 24}}],
  angles: [{at: "O", from: "P", to: {normal: 1}, radius: 16, label: "auto"}],
  guides: [{from: "P", to: {node: "O", direction: {reverse: "P"}, distance: 60}}],
};
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, a + " ≠ " + b);
const render = (mark: RayDiagramMark) => renderSVG(compileFigure({figureVersion: 1, marks: [mark]}));

test("optical normals, arcs and extended rays follow the same projected intersection", async () => {
  const r = rayLayout(optical);
  near(r.point("Q").x, 80 * Math.SQRT1_2);
  near(r.positions[4].angle, 315);
  near(r.guides[0].b.x, 60 * Math.SQRT1_2);
  near(r.angles[0].sweep, -45);
  assert.match(await render(optical), /45°/);
  const line = r.surface("face"),
    arc = r.surface("rim");
  near(surfaceProjection(line, {x: 220, y: -90}), 1);
  near(surfaceProjection(arc, {x: -20, y: -10}), 180);
  const shifted = placeRayNode(optical, 3, {x: 30, y: 25}, "face");
  const q = rayLayout(shifted);
  assert.deepEqual(q.point("O"), {x: 30, y: 0});
  near(q.point("Q").x, r.point("Q").x + 30);
  near(rayLayout(resizeRayArc(optical, 1, 180, 90)).positions[4].angle, 270);
  assert.throws(() => placeRayNode(optical, 3, {x: 0, y: 10}, "rim"), /Circular/);
  assert.throws(() => placeRayNode(optical, 0, {x: 0, y: 10}, "face"), /Circular/);
  assert.throws(() => rayLayout({...optical, nodes: [...optical.nodes, {id: "X", on: "rim", at: 90}]}), /arc/);
  assert.throws(() => rayLayout({...optical, rays: [{id: "r", via: ["P", "Q"], heads: [0, 1]}]}), /arrowhead/);
});
test("path surgery preserves arrowheads and does not mutate an existing figure", async () => {
  const ray = optical.rays[0];
  const next = insertRayPoint(optical, 0, 0);
  assert.deepEqual(next.rays[0].heads, [0.45, 0.64, 0.7]);
  assert.deepEqual(dropRayPoint(next.rays[0], 1), ray);
  assert.deepEqual(reverseRay(reverseRay(ray)), ray);
  assert.deepEqual(dropRayPoint({id: "r", via: ["A", "B", "A", "O"], heads: [0.4, 0.55, 0.6]}, 1), {
    id: "r",
    via: ["A", "O"],
    heads: [0.6],
  });
  assert.equal(optical.nodes.length, 5);
  const cleared = removeRayPart(optical, "nodes:P");
  assert.deepEqual(cleared.angles, []);
  assert.deepEqual(cleared.rays[0].via, ["O", "Q"]);
  assert.deepEqual(rayLayout(cleared).guides[0].b, rayLayout(optical).guides[0].b);
  const detached = removeRayPart(optical, "boundaries:rim");
  assert.deepEqual(detached.media, []);
  assert.equal(detached.nodes[4].normal?.angle, 315);
  assert.deepEqual(rayLayout(detached).point("Q"), rayLayout(optical).point("Q"));
  await render(cleared);
  await render(detached);
});
test("new optical parts validate, and dependent geometry is still printable after deletion", async () => {
  const m: RayDiagramMark = {type: "rayDiagram", x: 0, y: 0, nodes: [], rays: []};
  let current = m;
  for (const k of ["nodes", "arc", "sector", "rays", "angles", "line", "guides", "media"] as const) {
    const {next, key} = addRayPart(current, k);
    await render(next);
    await render(removeRayPart(next, key));
    current = next;
  }
  assert.deepEqual(m.nodes, []);
});
test("optical spreadsheets preserve positions tied to surfaces and validate a paste atomically", () => {
  const sheet = rayNodeSheet(optical, []);
  assert.throws(() => sheet.write({row: 3, col: 2}, [["5"]]), /비율/);
  assert.throws(() => sheet.write({row: 3, col: 4}, [[".6"], ["45"]]), /arc/);
  const nodes = sheet.write({row: 3, col: 4}, [[".6"], ["270"]])[0][1] as RayDiagramMark["nodes"];
  near(rayLayout({...optical, nodes}).point("Q").x, 12);
  near(rayLayout(optical).point("O").x, 0);
  const legs = rayLegSheet(optical, []);
  assert.throws(() => legs.write({row: 0, col: 3}, [["2"]]), /화살촉/);
  const rays = legs.write({row: 0, col: 3}, [["0"], ["1"]])[0][1] as RayDiagramMark["rays"];
  assert.deepEqual(rays[0].heads, [0, 1]);
});
