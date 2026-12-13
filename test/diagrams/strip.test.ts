import assert from "node:assert/strict";
import test from "node:test";
import {
  makeReadingStrip,
  toggleReading,
  addStripRow,
  addStripSite,
  addStripSpan,
  makeIntervalStrip,
  removeStripPart,
  splitStripBand,
  stripLimit,
  stripSheets,
  stripSnap,
} from "../../src/diagrams/strip-edit.js";
import {stripLayout} from "../../src/diagrams/strip-geometry.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";

test("split and merge preserve boundary references, even across empty gaps", () => {
  const m = makeIntervalStrip(220, 140),
    old = stripLayout(m);
  const {next, key} = splitStripBand(m, 0, 1);
  assert.equal(next.rows[0].bands.length, 4);
  assert.deepEqual(next.spans![0].to, {edge: 3});
  assert.equal(stripLayout(next).spans[0].to, old.spans[0].to);
  const merged = removeStripPart(next, key);
  assert.equal(merged.rows[0].bands.length, 3);
  assert.equal(stripLayout(merged).spans[0].to, old.spans[0].to);
  const reduced = removeStripPart(m, "bands:1:1");
  assert.equal(reduced.spans![1].from, 50);
  assert.equal(stripLayout(reduced).spans[1].to, 100);
  assert.throws(() => stripSheets(m, [], 1).bands.write({row: 1, col: 0}, [["50"]]), /increase/);
});
test("a timeline site carries both intervals and detaches at the last displayed coordinate", () => {
  const m = makeIntervalStrip(280, 120, 1, true);
  const q = m.sites![1];
  q.at = 53;
  const g = stripLayout(m);
  assert.equal(g.spans[1].a.x, g.spans[0].b.x);
  assert.equal(g.spans[0].b.x, g.sites[1].pos.x);
  assert.equal(stripSnap(m, 0, "to", 53.01), q.id);
  assert.equal(stripSnap(m, 0, "to", 53.01, false), 53.01);
  assert.deepEqual(stripSnap(m, 0, "to", 100.11), {edge: 1});
  const constrained = stripLimit(m, q.at, 200, (n, x) => {
    n.sites![1].at = x;
  });
  assert.ok(constrained < 85 && constrained > 84);
  const next = removeStripPart(m, "sites:E2");
  assert.deepEqual(
    stripLayout(next).spans.map((s) => s.mid),
    g.spans.map((s) => s.mid),
  );
  assert.throws(() => stripSheets(m, [], 0).sites.write({row: 1, col: 2}, [["120"]]), /positive/);
});
test("curved bands, bridges and a brace share the same horizontal parameterisation", async () => {
  const m = makeIntervalStrip(220, 140);
  m.rows[0].curve = {out: -75, in: 31, end: 8};
  m.rows[0].rungs = {row: "R2", count: 12};
  m.spans![0].style = "brace";
  const g = stripLayout(m);
  assert.equal(g.ladders[0].positions.length, 12);
  const {mid, gap, row} = g.spans[0];
  assert.ok(Math.abs(row.at(mid.x).y - row.half - gap - mid.y) < 0.00001);
  assert.match(g.spans[0].d, /C/);
  const extra = addStripRow(m, 1, "bar").next;
  assert.equal(addStripSite(extra, 2).next.sites?.length, 1);
  const n = addStripSpan(extra, 0, "dimension", 1).next;
  const svg = await renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, marks: [n]})));
  assert.doesNotMatch(svg, /NaN|Infinity|data:image/);
  assert.ok(!removeStripPart(n, "rows:R2").rows[0].rungs);
});

test("reading positions belong to a column, independent of row visibility", () => {
  const m = makeReadingStrip(260, 180);
  const s = m.sites![0],
    c = s.reading!;
  c.rows = toggleReading(c.rows, "B");
  s.at = 33;
  const a = stripLayout(m).sites[0];
  assert.equal(a.stripes.length, 2);
  assert.ok(a.stripes.every((p) => p.enabled && Math.abs(p.mid.x - 33 * m.unit) < 1e-6));
  assert.ok(a.tail < 0 && a.top < a.tail);
  const {next} = addStripRow(m, 1, "copy");
  assert.deepEqual(next.sites![0].reading!.rows, ["A", "B", "R1"]);
  const removed = removeStripPart(next, "rows:B");
  assert.deepEqual(removed.sites![0].reading!.rows, ["A", "R1"]);
  assert.doesNotThrow(() => stripLayout(removed));
  m.rows[0].output = {gap: 9, length: 74};
  assert.equal(stripLayout(m).rows[0].output!.end.x, 323);
  m.rows[0].bands[0].end = 80;
  assert.equal(stripLayout(m).rows[0].output!.end.x, 275);
  c.rows.push("absent");
  assert.throws(() => stripLayout(m), /Unknown strip/);
});
