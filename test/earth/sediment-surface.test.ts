import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {surfaceLayout, sideView, dishFissures, dishSites, diskClip} from "../../src/earth/sediment-surface-geometry.js";
import {reliefBands, surfacePixels} from "../../src/earth/sediment-relief.js";
import {
  makeSedimentSurface as make,
  setSurfaceView,
  moveSite,
  siteSheet,
  removeSedimentSurfacePart,
  addSite,
} from "../../src/earth/sediment-surface-edit.js";
import type {SedimentSurfaceMark as Surface} from "../../src/earth/sediment-surface-types.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";
import {layerResize} from "../../src/workspace/layer-resize.js";

const doc = (m: Surface) => ({figureVersion: 1, page: {width: 660, height: 353}, marks: [m]});
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6);
test("Rotated cell coordinates survive projection and dish views share their front rim intersections", () => {
  const m = make(310, 160, 1, "pair");
  m.angle = -17;
  const g = surfaceLayout(m),
    s = sideView(m, g)!;
  const p = {x: 0.38, y: 0.78};
  const q = g.from(g.project(p));
  close(q.x, p.x);
  close(q.y, p.y);
  assert.deepEqual(dishSites(g), dishSites(s.g));
  const rings = dishFissures(g).mouths,
    front = dishFissures(s.g).mouths;
  assert.ok(front.length > 1);
  assert.equal(front.length, rings.length);
  rings.forEach((p, i) => close(p.x, front[i].x));
  const warped = moveSite(m, 4, 12, -7);
  const a = g.project(warped[4]),
    b = g.project(dishSites(g)[4]);
  assert.ok(Math.abs(a.x - b.x - 12) < 0.16 && Math.abs(a.y - b.y + 7) < 0.16);
  const side = setSurfaceView({...m, sites: warped}, "dish");
  close(side.x + side.width / 2, 310);
  assert.deepEqual(side.sites, warped);
  assert.equal(side.profile, undefined);
  assert.ok(drawingAnchors(m).find((q) => q.key === "dish:side"));
});
test("Ellipse intersections include a diameter with both endpoints outside the dish", () => {
  const hit = diskClip({x: 0, y: 0}, {x: 1, y: 1})!;
  close(hit.p.x, 0.5 - 0.5 / Math.sqrt(2));
  close(hit.q.y, 0.5 + 0.5 / Math.sqrt(2));
  assert.equal(diskClip({x: 0, y: 0}, {x: 0, y: 0.1}), undefined);
  assert.equal(diskClip({x: 0, y: 0}, {x: 0, y: 0}), undefined);
});
test("Sheet and scaling maintain normalized crack coordinates independently from material size", () => {
  const m = make(320, 166, 1, "top");
  const s = siteSheet(m, ["marks", 0]);
  const [[, c]] = s.write({col: 0, row: 1}, [
    ["30%", "55"],
    ["80", "72.5%"],
  ]);
  m.sites = c as {x: number; y: number}[];
  assert.deepEqual(m.sites[1], {x: 0.3, y: 0.55});
  assert.throws(() => s.write({col: 1, row: 4}, [["101"]]), /B5/);
  assert.equal(addSite(m.sites).length, m.sites.length + 1);
  assert.equal(removeSedimentSurfacePart(m, "site:1").sites?.length, m.sites.length - 1);
  const plan = layerResize(doc(m), ["0"], new Map([["0", {x: m.x, y: m.y, w: m.width, h: m.height}]]))!;
  const result = plan.apply({x: 0, y: 0, w: m.width * 2, h: m.height * 2})[0][1] as Surface;
  assert.equal(result.width, m.width * 2);
  assert.deepEqual(result.sites, m.sites);
});
test("Relief geometry is deterministic, cached through motion and fully vector-printed", async () => {
  for (const k of ["cracks", "ripples"] as const) {
    const m = make(275, 163, 0.7, k),
      g = surfaceLayout(m);
    const a = reliefBands(g);
    assert.ok(a.length > 5);
    assert.equal(a === reliefBands(surfaceLayout({...m, x: 12, y: 24})), true);
    assert.equal(a === reliefBands({...g, grain: g.grain + 0.1}), false);
    const direct = surfacePixels(g);
    assert.ok(direct.data.length <= 20000);
    assert.ok(direct.data.some((u) => u < 98));
    const html = await renderSVG(compileFigure(assertFigureSchema(doc(m))));
    assert.match(html, /<path/);
    assert.doesNotMatch(html, /<image|NaN|Infinity|data:image/);
  }
});
