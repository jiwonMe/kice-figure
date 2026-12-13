import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG, type NumberLineMark} from "../../src/index.js";
import {
  draftNumberLine,
  addNumberItem,
  removeNumberLinePart,
  lineTicks,
  numberSheet,
  scaleSelection,
  snapNumber,
  zoomRange,
  makeNumberLine,
} from "../../src/charts/number-line-edit.js";
import {numberLineLayout} from "../../src/charts/number-line-geometry.js";

const build = (m: NumberLineMark) => compileFigure(assertFigureSchema({figureVersion: 1, marks: [m]}));

test("a number line keeps its scale and origin in all four drag directions", () => {
  for (const [dx, dy] of [
    [280, 1],
    [-280, 1],
    [0, 280],
    [0, -280],
  ]) {
    const m = draftNumberLine("ruler", 340, 320, dx, dy, 20, 1.2);
    const l = numberLineLayout(m);
    assert.deepEqual([m.x, m.y], [Math.min(340, 340 + dx), dx ? 320 : Math.max(320, 320 + dy)]);
    assert.equal(l.vertical, !dx);
    for (const t of [0, 0.1, 3, 10]) {
      const q = l.at(t, 11);
      assert.equal(l.value(q.x, q.y), t);
      assert.equal(l.project(q.x, q.y).v, 11);
    }
    assert.equal(l.origin?.text, "0");
    assert.equal(m.origin?.text, "{value}");
    build(m);
  }
  const m = draftNumberLine("powerRuler", 0, 0, 300, 0, 20, 1);
  const points = numberLineLayout(m).points;
  assert.deepEqual(
    points.filter((t) => t.label).map((q) => q.label?.text),
    ["10^{−12}", "10^{−9}", "10^{−6}", "10^{−3}", "1", "10^{3}"],
  );
  assert.equal(points.length, 16);
  assert.equal(points[12].center.x, 240);
  assert.equal(m.points?.[12].label?.text, "{value}");
  assert.throws(() => numberLineLayout({...m, min: m.max}));
  build(m);
});
test("sliding and distributing a point selection keeps unrelated ticks, symbols and labels", () => {
  let m = draftNumberLine("ruler", 20, 50, 500, 0, 20, 1);
  for (const v of [7, 2, 2.954]) m = addNumberItem(m, "dot", v, v, 0, "korean").mark;
  assert.equal(snapNumber(m, 2.954, 2), 2.954);
  assert.equal(snapNumber(m, 2.96, 2), 2.954);
  assert.equal(snapNumber(m, 2.96, 2, true), 3);
  assert.equal(snapNumber(m, 2.96, 2, false, true), 2.96);
  assert.equal(scaleSelection(m, ["points:0", "title"]), undefined);
  const keys = ["points:0", "points:1", "points:2"];
  const a = scaleSelection(m, keys)!.change("toggle");
  const b = scaleSelection(a, keys)!.change("split");
  assert.deepEqual(
    b.points!.map((t) => t.at),
    [7, 2, 4.5],
  );
  assert.deepEqual(
    b.points!.map((t) => t.label!.text),
    ["(가)", "(나)", "(다)"],
  );
  assert(b.points!.every((t) => t.kind === "open"));
  assert.equal(m.points![2].at, 2.954);
  const c = scaleSelection(b, keys)!.change("flip");
  assert(c.points!.every((t) => t.label!.dy! > 0));
  const d = lineTicks(c, 10, 2);
  assert.deepEqual(d.points.slice(-3), c.points);
  assert.deepEqual(removeNumberLinePart(b, "points:1").points, [b.points![0], b.points![2]]);
  build(d);
});
test("linked magnified ranges, endpoint styles and annotations work in both orientations", async () => {
  for (const v of [false, true]) {
    let m: NumberLineMark = {...makeNumberLine(250, 150, 1), vertical: v};
    for (const [i, kind] of (["bars", "box", "arrows", "interval", "bracket"] as const).entries()) {
      m = addNumberItem(m, kind, 6, 4, -(i + 1) * 21).mark;
    }
    const s = m.spans![1];
    s.zoom = zoomRange(s);
    const l = numberLineLayout(m),
      t = l.spans[1];
    assert.equal(t.span.from, 4);
    assert.equal(t.span.to, 6);
    assert.deepEqual(t.connectors![0].b, l.at(s.zoom.from, s.zoom.offset));
    assert.deepEqual(t.connectors![1].b, l.at(s.zoom.to, s.zoom.offset));
    const svg = await renderSVG(build(m));
    assert.doesNotMatch(svg, /NaN|Infinity|\{value\}/);
    const bad = structuredClone(m);
    bad.spans![0].from = bad.spans![0].to;
    assert.throws(() => build(bad));
  }
});
test("range sheet changes both ends atomically and preserves visual formatting", () => {
  const m = makeNumberLine(200, 100, 1);
  const sheet = numberSheet(m, [], "spans");
  const [[, q]] = sheet.write({row: 0, col: 0}, [["9", "12", "36", "거리"]]);
  const next = q as NumberLineMark;
  assert.deepEqual(next.spans![0], {...m.spans![0], from: 9, to: 12, offset: 36, label: {text: "거리"}});
  assert.throws(() => sheet.write({row: 0, col: 0}, [["3", "1"]]));
  assert.throws(() => sheet.write({row: 0, col: 1}, [["infinite"]]));
  assert.equal(m.spans![0].from, 3);
  build(next);
});
