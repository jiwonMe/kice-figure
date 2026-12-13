import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG, type RadialDiagramMark, type RadialSlice} from "../../src/index.js";
import {annularPath, circleArc, radialAngle, radialLayout, radialPoint, signedTurn} from "../../src/charts/radial-geometry.js";
import {
  makeRadial,
  makeRadialLayers,
  makeRadialPie,
  radialSheet,
  removeRadialPart,
  resizeBand,
  resizeSlice,
  splitBand,
  splitSlice,
} from "../../src/charts/radial-edit.js";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-7, a + " ≠ " + b);
const doc = (m: RadialDiagramMark) => ({figureVersion: 1, page: {width: 360, height: 340}, marks: [m]});

test("moving a divider conserves the sum, keeps other edges in place and updates the printed shares", () => {
  const m = makeRadialPie(150, 150),
    b = m.bands[0];
  m.start = 310;
  m.sweep = 220;
  const orig = radialLayout(m).bands[0];
  const after = resizeSlice(b, 1, 22, 220);
  assert.deepEqual(
    after.map((q) => q.value),
    [65, 17, 18],
  );
  assert.deepEqual(
    b.slices.map((q) => q.value),
    [55, 27, 18],
  );
  m.bands[0] = {slices: after};
  const q = radialLayout(m).bands[0].slices;
  near(q[1].begin - orig.slices[1].begin, 22);
  near(q[2].begin, orig.slices[2].begin);
  near(q[2].end, 530);
  assert.equal(q[1].label?.text, "B\n(17%)");
  const clamped = resizeSlice(b, 1, 900, 220);
  assert.ok(clamped.every((s) => s.value > 0));
  near(clamped[0].value + clamped[1].value, 82);
  near(signedTurn(355, 8), 13);
  near(radialAngle(radialPoint(155, 359)), 359);
});

test("ring thickness and slice splits can be reversed without changing their neighbours", () => {
  const m = makeRadialLayers(140, 145);
  m.hole = 0.15;
  const before = radialLayout(m);
  const q = radialLayout({...m, bands: resizeBand(m, 1, 13)});
  near(q.bands[1].inner, before.bands[1].inner + 13);
  near(q.bands[1].outer, before.bands[1].outer);
  near(q.bands[2].outer, m.radius);
  const added = splitBand(m, 1);
  assert.deepEqual(removeRadialPart(added.next, added.key), m);
  const divided = splitSlice(m, 2, 0);
  assert.deepEqual(removeRadialPart(divided.next, divided.key), m);
  const single = {...m, bands: m.bands.slice(0, 1)};
  assert.equal(removeRadialPart(single, "slice:0:0"), single);
});

test("a full annulus uses separate closed contours, and cycle and guide directions survive SVG export", async () => {
  assert.equal((annularPath(20, 50, 90, 360).match(/A/g) ?? []).length, 4);
  assert.doesNotMatch(annularPath(20, 50, 90, 360), /L/);
  assert.match(circleArc(21, 20, -237), /A21,21,0,1,0/);
  const m = makeRadial(150, 150);
  m.guides = [
    {start: 23, sweep: -35, offset: 24, arrow: true},
    {start: 40, sweep: 360, offset: 13, dot: 3},
  ];
  const a = radialLayout(m);
  assert.deepEqual(a.guides[1].anchor, a.guides[1].end);
  m.cycle!.reverse = true;
  const b = radialLayout(m);
  assert.notEqual(a.bands[0].slices[1].ribbon, b.bands[0].slices[1].ribbon);
  assert.equal(a.bands[0].slices[1].path, b.bands[0].slices[1].path);
  for (const mark of [m, makeRadialPie(170, 160), makeRadialLayers(170, 160)]) {
    const svg = await renderSVG(compileFigure(assertFigureSchema(doc(mark))));
    assert.doesNotMatch(svg, /NaN|Infinity|<image/);
    if (mark.bands[0].slices[1]?.pattern) assert.match(svg, /clipPath/);
  }
});

test("pasting a series keeps pattern and label settings, and rejects invalid areas", () => {
  const m = makeRadialPie(150, 150),
    sheet = radialSheet(m, ["marks", 0], 0);
  const [[path, values]] = sheet.write({row: 1, col: 0}, [
    ["광물", "7", "white"],
    ["기타", "0.7"],
    ["D", "1.9"],
  ]);
  assert.deepEqual(path, ["marks", 0, "bands", 0, "slices"]);
  const slices = values as RadialSlice[];
  assert.equal(slices[1].label?.percent, "below");
  assert.equal(slices[1].label?.text, "광물");
  assert.deepEqual(slices[1].pattern, m.bands[0].slices[1].pattern);
  assert.equal(slices[3].value, 1.9);
  assert.throws(() => sheet.write({row: 0, col: 1}, [["0"]]), /B1/);
  for (const v of [{sweep: 361}, {hole: 1}, {bands: []}, {bands: [{slices: [{value: 0}]}]}])
    assert.throws(() => assertFigureSchema(doc({...m, ...v})));
});
