import assert from "node:assert/strict";
import test from "node:test";
import {nerveLayout} from "../../src/biology/nerve-geometry.js";
import {
  addFiber,
  addFiberFeature,
  addSite,
  makeNerveDiagram,
  nerveSheets,
  placeFeature,
  removeNervePart,
} from "../../src/biology/nerve-edit.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";

test("nerve sites drive labels, interval boxes, tick marks and distance arrows", () => {
  const m = makeNerveDiagram(225, 160);
  m.distances = [{from: "d2", to: "d3", row: "B", offset: -16}];
  const before = nerveLayout(m);
  m.sites[1].at += 0.25;
  const after = nerveLayout(m),
    site = after.sites[1];
  assert.equal(site.display?.text, "1.25");
  assert.equal(site.start.x, site.tick!.x);
  assert.equal(site.end.x, after.distances[0].a.x);
  assert.equal(after.rows[1].features[0].pos.x, before.rows[1].features[0].pos.x + 0.125 * m.unit);
  assert.equal(after.distances[0].length, before.distances[0].length - 0.25 * m.unit);
  assert.equal(after.rows[2].features[0].pos.x, before.rows[2].features[0].pos.x);
  const next = removeNervePart(m, "sites:d2");
  assert.equal(next.distances!.length, 0);
  assert.equal(nerveLayout(next).rows[1].features[0].pos.x, after.rows[1].features[0].pos.x);
  assert.ok(typeof next.fibers[1].features![0].at === "number");
});
test("feature placement snaps, detaches and permits fractional offsets", () => {
  const m = makeNerveDiagram(225, 160);
  const a = {from: "d2", to: "d3"};
  assert.equal(placeFeature(m, a, 1.97), "d3");
  assert.deepEqual(placeFeature(m, a, 1.97, false), {...a, fraction: 0.97});
  assert.deepEqual(placeFeature(m, a, 1.52), a);
  assert.equal(placeFeature(m, a, 5.2), 5.2);
  assert.throws(() => nerveSheets(m, []).rows.write({row: 0, col: 2}, [["7"]]), /오른쪽/);
  assert.throws(() => nerveSheets(m, []).sites.write({row: 0, col: 2}, [["-2"]]), /여백/);
});
test("adding a row moves the ruler and a shared break renders on both lines", async () => {
  const m = makeNerveDiagram(225, 160),
    {next} = addFiber(m);
  assert.ok(next.ruler!.y > m.ruler!.y);
  const item = addFiberFeature(addSite(next).next, 3, "break");
  const q = item.next.fibers[3].features![0];
  assert.ok(q.kind === "break" && q.onRuler);
  const doc = assertFigureSchema({figureVersion: 1, marks: [item.next]});
  const svg = await renderSVG(compileFigure(doc));
  assert.doesNotMatch(svg, /NaN|Infinity|auto<\/text>/);
  const back = removeNervePart(item.next, item.key);
  assert.equal(back.fibers[3].features!.length, 0);
  assert.equal(next.fibers[3].features, undefined);
});
