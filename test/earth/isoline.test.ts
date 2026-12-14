import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {curveRuler, roundedPath} from "../../src/graphics/curve-ruler.js";
import {makeIsoline, contourRing} from "../../src/earth/isoline/presets.js";
import {fieldLayout, fieldLine, hachurePath} from "../../src/earth/isoline/layout.js";
import type {IsolineMapMark as Field, ContourLine} from "../../src/earth/isoline/types.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";
import {layerResize} from "../../src/workspace/layer-resize.js";

const make = () => makeIsoline(330, 176);
const doc = (m: Field) => ({figureVersion: 1 as const, page: {width: 660, height: 353}, marks: [m]});
const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);
test("projecting and trimming straight and cubic sections uses fractions of arc length", () => {
  const ruler = curveRuler([
    {x: 0, y: 0},
    {x: 90, y: 0},
    {x: 90, y: 10},
  ]);
  near(ruler.at(0.5).x, 50);
  near(ruler.nearest({x: 96, y: 4}).at, 0.94);
  near(ruler.nearest({x: 96, y: 4}).distance, 6);
  const ink = ruler.visible(
    [
      {x: 60, y: 0, angle: 0, width: 14, height: 8},
      {x: 50, y: 0, angle: 90, width: 14, height: 8},
    ],
    1,
  );
  assert.equal(ink.length, 2);
  near(ink[0].end, 0.45);
  near(ink[1].start, 0.68);
  const c = curveRuler(
    roundedPath([
      {x: 0, y: 5},
      {x: 55, y: 134},
      {x: 114, y: 4},
      {x: 212, y: 23},
    ]),
  );
  const pos = c.at(0.38);
  near(c.nearest(pos).at, 0.38, 0.0002);
  const path = c.slice(0.38, 0.85);
  assert.ok(path.startsWith("M" + pos.x + "," + pos.y + "C"));
  assert.ok(path.endsWith(c.at(0.85).x + "," + c.at(0.85).y));
  const flat = curveRuler([
    {x: 7, y: 3},
    {x: 7, y: 3},
  ]);
  assert.equal(flat.length, 0);
  assert.deepEqual(flat.visible([]), []);
  near(flat.nearest({x: 7, y: 10}).distance, 7);
});
test("an editable value removes only its own ink, across both ends of a closed contour", () => {
  const m = make();
  const q: ContourLine = {
    id: "pit",
    value: "−2",
    labels: [0],
    closed: true,
    knots: contourRing({x: 110, y: 100}, 72, 65),
    hachures: {length: 8, spacing: 11},
  };
  const line = fieldLine(m, q);
  assert.equal(line.ink.length, 1);
  assert.ok(line.ink[0].start > 0.005 && line.ink[0].end < 0.995);
  const duplicate = fieldLine(m, {...q, labels: [0, 0.5, 1]});
  assert.equal(duplicate.ink.length, 2);
  const intersection = fieldLine(m, {...q, dy: 3, dx: 45});
  assert.deepEqual(intersection.ink, [{start: 0, end: 1}]);
  for (const knots of [q.knots, q.knots.toReversed()]) {
    const g = fieldLine(m, {...q, knots});
    const d = hachurePath(g);
    const strokes = Array.from(d.matchAll(/M([^,]+),([^l]+)l([^,]+),([^M]+)/g));
    assert.ok(strokes.length > 20);
    for (const [, x, y, dx, dy] of strokes) assert.ok((+x - 110) * +dx + (+y - 100) * +dy < 0);
  }
});
test("2026 June earth II Q9 retains A on 4 and B,C on −12 during edits", () => {
  const f = JSON.parse(readFileSync("examples/reference/2026-JUN-earth2-Q09-F01.figure.json", "utf8"))
    .marks[0] as Field;
  const layout = fieldLayout(f);
  const attached = layout.sites.map(({s}) => {
    const p = s.position;
    assert.ok("line" in p);
    return f.lines.find((q) => q.id === p.line)!;
  });
  assert.deepEqual(
    attached.map((q) => q.value),
    ["4", "−12", "−12"],
  );
  for (const p of attached[1].knots) p.x -= 12;
  fieldLayout(f).sites.forEach(({x, y}, i) => {
    near(x, layout.sites[i].x - (i ? 12 : 0));
    near(y, layout.sites[i].y);
  });
  assert.ok(drawingAnchors(f).some((a) => a.key === "site:C"));
  assert.throws(() => fieldLayout({...f, lines: []}), /연결/);
  assert.throws(() => fieldLayout({...f, lines: [...f.lines, attached[0]]}), /중복/);
  assert.throws(() => assertFigureSchema(doc({...f, stations: [{id: "X", position: {line: "L1", at: 2}}]})));
});
test("resizing scales the map and tangents, preserving station and value fractions", () => {
  const m = make();
  m.lines[1].knots[0].out = {x: 15, y: 5};
  const plan = layerResize(doc(m), ["0"], new Map([["0", {x: m.x, y: m.y, w: m.width, h: m.height}]]))!;
  const r = plan.apply({x: 0, y: 0, w: m.width * 2, h: m.height * 2})[0][1] as Field;
  assert.deepEqual(r.lines[1].knots[0].out, {x: 30, y: 10});
  assert.deepEqual(r.stations![0].position, m.stations![0].position);
  assert.deepEqual(r.lines[2].labels, m.lines[2].labels);
  near(fieldLayout(r).sites[0].x, fieldLayout(m).sites[0].x * 2, 0.1);
  near(r.scaleBar!.width, m.scaleBar!.width * 2);
  near(r.interval!, 2);
});
test("contour presets are native RAG candidates with validated printable geometry", async () => {
  for (const [task, preset] of [
    ["해저 등온선과 관측 지점", "isolineMap"],
    ["함몰지와 등고선", "terrainMap"],
    ["저기압 등압선", "pressureMap"],
  ] as const) {
    assert.equal(relatedPresets(task)[0], preset);
    const m = makeIsoline(330, 176, 1, preset);
    const guide = operationGuide({
      doc: {...doc(m), marks: []},
      task,
      presets: [preset],
      scope: {},
      create: (k) => (k === preset ? m : undefined),
    });
    assert.ok(guide.includes(preset + " → "));
    assert.match(guide, /value is a STRING/);
    const svg = await renderSVG(compileFigure(assertFigureSchema(doc(m))));
    assert.match(svg, /clipPath/);
    assert.doesNotMatch(svg, /NaN|Infinity|data-gizmo|<image/);
  }
});
