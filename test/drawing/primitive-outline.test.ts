import test from "node:test";
import assert from "node:assert/strict";
import {primitiveOutline, patternOutline} from "../../src/drawing/primitive-outline.js";
import {contourShape} from "../../src/drawing/contour-geometry.js";
import {compileFigure, renderSVG} from "../../src/index.js";

const make = (type: string, attrs: Record<string, unknown>) => ({
  type,
  name: "box",
  encode: {
    update: Object.fromEntries(
      Object.entries({x: 32, y: 43, stroke: "black", strokeWidth: 1.25, ...attrs}).map(([key, value]) => [
        key,
        {value},
      ]),
    ),
  },
});

test("literal rectangles retain paint, rounded corners, joins, caps and dash offset on conversion", async () => {
  for (const [cornerRadius, count] of [
    [0, 4],
    [5, 8],
    [25, 6],
    [50, 6],
  ]) {
    const original = make("rect", {
      width: 100,
      height: 50,
      cornerRadius,
      fill: "#bababa",
      strokeJoin: "bevel",
      strokeCap: "square",
      strokeDash: [5, 3],
      strokeDashOffset: 2,
      strokeOpacity: 0.6,
      fillOpacity: 0.75,
    });
    const m = primitiveOutline(original)!;
    const {width, height, x, y, shape} = contourShape(m.shapes[0]);
    assert.deepEqual([m.x, m.y, m.name, x, y, width, height], [32, 43, "box", 0, 0, 100, 50]);
    assert.equal(shape.knots.length, count);
    assert.equal(shape.knots[0].x, Math.min(25, cornerRadius));
    assert.equal(shape.knots[0].y, 0);
    const painted = patternOutline(m, "brick");
    assert.equal(shape.pattern, undefined);
    const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 150, height: 110}, marks: [painted]}));
    for (const prop of [
      'stroke-linecap="square"',
      'stroke-linejoin="bevel"',
      'stroke-dashoffset="2"',
      'stroke-opacity="0.6"',
      'opacity="0.75"',
      "<clipPath",
    ])
      assert.ok(svg.includes(prop), prop);
  }
});
test("circles and other glyphs become editable loops, lines become open strokes", () => {
  for (const [shape, count] of [
    ["circle", 4],
    ["square", 4],
    ["triangle-up", 3],
    ["diamond", 4],
    ["cross", 12],
  ]) {
    const path = primitiveOutline(make("symbol", {size: 6400, shape}))!.shapes[0];
    assert.equal(path.knots.length, count);
    assert.equal(path.closed, true);
    assert.equal(contourShape(path).width, 80);
  }
  const line = primitiveOutline(make("rule", {x2: 24, y2: 68}))!.shapes[0];
  assert.equal(line.closed, false);
  assert.deepEqual(line.knots, [
    {x: 0, y: 0},
    {x: -8, y: 25},
  ]);
});
test("refuse conversions that would silently unlink data or lose an arbitrary gradient", () => {
  const m = make("rect", {
    width: 15,
    height: 30,
    fill: {
      gradient: "linear",
      x1: 0,
      x2: 1,
      y1: 0.5,
      y2: 0.5,
      stops: [
        {offset: 0, color: "red"},
        {offset: 0.3, color: "orange"},
        {offset: 1, color: "yellow"},
      ],
    },
  });
  assert.equal(primitiveOutline(m)?.shapes[0].colorStops?.[0].color, "orange");
  assert.equal(primitiveOutline({...m, from: {data: "row"}}), undefined);
  m.encode.update.x = {signal: "value"} as any;
  assert.equal(primitiveOutline(m), undefined);
  const f = make("rect", {
    width: 10,
    height: 30,
    fill: {
      gradient: "radial",
      x1: 0.34,
      r2: 0.28,
      stops: [
        {offset: 0, color: "white"},
        {offset: 1, color: "black"},
      ],
    },
  });
  assert.equal(primitiveOutline(f), undefined);
});
