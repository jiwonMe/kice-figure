import assert from "node:assert/strict";
import test from "node:test";
import {compileFigure, renderSVG} from "../../src/index.js";
import {
  addStop,
  moveStop,
  reverseGradient,
  sampleGradient,
  setContourColors,
  contourColors,
  radialColors,
  finishColors,
} from "../../src/drawing/gradient.js";
import {removeContourPart} from "../../src/drawing/contour-edit.js";
import type {ContourDrawingMark, DrawingContour} from "../../src/drawing/contour-types.js";
import type {InkPattern} from "../../src/graphics/diagram-pattern.js";
const endpoints = [
  {offset: 0, color: "black"},
  {offset: 1, color: "#fff"},
];
const shape: DrawingContour = {
  id: "body",
  closed: true,
  knots: [
    {x: 3, y: 2},
    {x: 43, y: 2},
    {x: 43, y: 40},
    {x: 2, y: 40},
  ],
};
test("adding sampled intermediate colors, constrained dragging, reversal and radial offset", () => {
  const {next, index} = addStop(endpoints);
  assert.equal(index, 1);
  assert.deepEqual(next[1], {offset: 0.5, color: "#808080"});
  assert.equal(
    sampleGradient(
      [
        {offset: 0, color: "#0000"},
        {offset: 1, color: "#ffffffff"},
      ],
      0.5,
    ),
    "#80808080",
  );
  const q = addStop(next, 0.23);
  assert.equal(q.index, 1);
  assert.equal(q.next[q.index].color, "#3b3b3b");
  assert.equal(moveStop(q.next, 1, 0.92)[1].offset, 0.5);
  assert.equal(moveStop(q.next, 2, 0.14)[2].offset, 0.23);
  assert.equal(moveStop(q.next, 2, 0.67, true)[2].offset, 0.7);
  assert.deepEqual(reverseGradient(reverseGradient(q.next)), q.next);
  assert.deepEqual(
    radialColors(next, 0.4).map((q) => q.offset),
    [0, 0.4, 0.7, 1],
  );
  assert.deepEqual(endpoints, [
    {offset: 0, color: "black"},
    {offset: 1, color: "#fff"},
  ]);
});
test("closed paths retain optional texture when changing or deleting a multi-stop gradient", async () => {
  const m: ContourDrawingMark = {
    type: "contourDrawing",
    x: 0,
    y: 0,
    shapes: [{...setContourColors(shape, finishColors.metal), pattern: {kind: "hatch", spacing: 7}}],
  };
  assert.deepEqual(contourColors(m.shapes[0]), finishColors.metal);
  const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 53, height: 43}, marks: [m]}));
  assert.match(svg, /<linearGradient/);
  assert.equal(svg.match(/<stop /g)?.length, 7);
  assert.match(svg, /<clipPath/);
  const clean = removeContourPart(m, "gradient:body").shapes[0];
  assert.equal(clean.endFill, undefined);
  assert.equal(clean.colorStops, undefined);
  assert.equal(clean.pattern?.kind, "hatch");
  assert.throws(
    () =>
      contourColors({
        ...shape,
        colorStops: [
          {offset: 0.8, color: "white"},
          {offset: 0.2, color: "#111"},
        ],
      }),
    /순서/,
  );
});
test("grain and fibers stay editable, clipped, repeatable and independent of another shape's seed", async () => {
  async function pattern(kind: InkPattern["kind"], seed: number, spacing = 4) {
    const mark: ContourDrawingMark = {
      type: "contourDrawing",
      x: 3,
      y: 2,
      shapes: [{...shape, pattern: {kind, spacing, color: "#123456", opacity: 0.75, angle: 40, seed}}],
    };
    const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 53, height: 43}, marks: [mark]}));
    assert.match(svg, /<clipPath/);
    assert.doesNotMatch(svg, /<image/);
    assert.match(svg, /#123456/);
    return svg.match(/ d="[^"]+"/g)?.sort((a, b) => b.length - a.length)[0]!;
  }
  for (const k of ["grain", "fibers"] as const) {
    const a = await pattern(k, 11),
      b = await pattern(k, 12);
    assert(a.length > 100);
    assert.notEqual(a, b);
    assert.equal(await pattern(k, 11), a);
    await assert.rejects(pattern(k, 11, 0.0001), /density/);
  }
});
