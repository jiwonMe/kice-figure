import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG, type CellPoint, type CrystalCellMark} from "../../src/index.js";
import {cellDelta, cellPoints, crystalLayout, projectCell} from "../../src/chemistry/crystal-geometry.js";
import {
  cellSheet,
  crystalSites,
  dragCellAxis,
  makeCrystal,
  moveCrystalPoint,
  moveCrystalSection,
  removeCrystalPart,
  setCrystalVector,
} from "../../src/chemistry/crystal-edit.js";
const close = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-6, x + " ≠ " + y);
const sample = (): CrystalCellMark => ({
  ...makeCrystal(190, 155),
  a: {x: 127, y: 6},
  b: {x: -6, y: 109},
  c: {x: 43, y: -42},
});

test("crystal symmetry families share fractional sites with the correct unit-cell occupancies", () => {
  const count = (points: CellPoint[]) =>
    points.reduce((sum, pt) => sum + 1 / 2 ** pt.filter((d) => d === 0 || d === 1).length, 0);
  for (const [type, sites, atoms] of [
    ["simple", 8, 1],
    ["face", 14, 4],
    ["body", 9, 2],
    ["linear", 14, 4],
    ["pair", 14, 4],
  ] as const) {
    const pts = cellPoints(crystalSites(type, 11)[0]);
    assert.equal(pts.length, sites);
    assert.equal(count(pts), atoms);
    pts[0][1] = 23;
    assert.deepEqual(cellPoints(crystalSites(type, 11)[0])[0], [0, 0, 0]);
  }
  const m = makeCrystal(190, 155, 1, "ionic"),
    [x, y] = m.sites!.map(cellPoints);
  assert.equal(count(x), 4);
  assert.equal(count(y), 4);
  assert.equal(new Set([...x, ...y].map(String)).size, 27);
  assert.equal(crystalLayout(m).lines.length, 27);
});
test("axes, back edges, dimensions and molecular centres use a common projection", () => {
  const m = sample(),
    layout = crystalLayout(m);
  assert.equal(layout.lines.length, 12);
  assert.equal(layout.lines.filter((e) => e.hidden).length, 3);
  const pt: CellPoint = [0.2, 0.18, 0.5],
    dx = 27,
    dy = 15;
  const q = moveCrystalPoint(m, pt, dx, dy);
  const before = projectCell(m, pt),
    after = projectCell(m, q);
  assert.ok(Math.abs(after.x - before.x - dx) < 0.01 && Math.abs(after.y - before.y - dy) < 0.01);
  assert.equal(q[2], 0.5);
  const [u, v] = cellDelta(m, m.a.x * 0.37 + m.b.x * 0.25, m.a.y * 0.37 + m.b.y * 0.25);
  close(u, 0.37);
  close(v, 0.25);
  const stretched = dragCellAxis(m.c, 42, -11, true);
  assert.ok(Math.abs(stretched.x * m.c.y - stretched.y * m.c.x) < 0.01);
  m.c = {x: -55, y: 22};
  const back = projectCell(m, [1, 0, 1]);
  for (const {from, to} of crystalLayout(m).lines.filter((e) => e.hidden))
    assert.ok([from, to].some((q) => q.x === back.x && q.y === back.y));
  const d = layout.dimensions[0];
  close(Math.hypot(d.start.x, d.start.y), 26);
  close(d.length, Math.hypot(m.b.x, m.b.y));
});
test("editing one member preserves its siblings and removing it reindexes orientations", () => {
  const m = makeCrystal(190, 155, 1, "linear");
  m.sites![0] = setCrystalVector(m.sites![0], 3, {x: -20, y: 4});
  const sheet = cellSheet(m, ["marks", 0], 0);
  assert.throws(() => sheet.write({row: 2, col: 1}, [[".35", "oops"]]), /C3/);
  assert.equal(m.sites![0].at, "fcc");
  const [[, next]] = sheet.write({row: 1, col: 0}, [[".25", ".5", "0", "1.4", "2.6"]]);
  const s = next as NonNullable<CrystalCellMark["sites"]>[number];
  assert.deepEqual(cellPoints(s)[1], [0.25, 0.5, 0]);
  assert.deepEqual(s.vectors![1], {x: 1.4, y: 2.6});
  assert.deepEqual(s.vectors![3], {x: -20, y: 4});
  const removed = removeCrystalPart({...m, sites: [s]}, "sites:0:1");
  assert.deepEqual(removed.sites![0].vectors![2], {x: -20, y: 4});
  assert.equal(crystalLayout(removed).sites.length, 13);
  assert.equal(crystalLayout(m).sites.length, 14);
});
test("plane movement is rigid, half-step snapping and projected disks work even on edge", async () => {
  const m = sample();
  const points: CellPoint[] = [
    [0, 0, 0],
    [1, 0, 0],
    [1, 1, 0],
    [0, 1, 0],
  ];
  const q = {points, disks: {at: "cornersAndCenter" as const, radius: 0.5, centerRadius: 0.2071}};
  m.sections = [q];
  assert.deepEqual(
    moveCrystalSection(m, q, 53, 12, true),
    points.map(([x, y, z]) => [x + 0.5, y, z]),
  );
  const disk = crystalLayout(m).sections[0].disks;
  assert.equal(disk.match(/M/g)?.length, 5);
  assert.equal(disk.match(/C/g)?.length, 8);
  m.a = {x: 0, y: 0};
  m.b = {x: 0, y: 0};
  assert.deepEqual(moveCrystalPoint(m, [0.5, 0, 0.5], 113, -11), [0.5, 0, 0.5]);
  const spec = {figureVersion: 1 as const, width: 400, height: 300, marks: [m]};
  assertFigureSchema(spec);
  const svg = await renderSVG(compileFigure(spec));
  assert.doesNotMatch(svg, /Infinity|NaN|undefined|data-gizmo/);
  assert.throws(() => assertFigureSchema({...spec, marks: [{...m, sites: [{at: [[1, 1]], radius: 8}]}]}));
  assert.throws(() => crystalLayout({...m, sections: [{...q, points: points.slice(1)}]}), /four corners/);
});
