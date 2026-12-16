import test from "node:test";
import assert from "node:assert/strict";
import {Resvg} from "@resvg/resvg-js";
import {referenceBox, traceOutline} from "../../src/drawing/trace-outline.js";
import {contourShape} from "../../src/drawing/contour-geometry.js";
import {insertContourPoint, moveContour} from "../../src/drawing/contour-edit.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";

function sample(f: (x: number, y: number) => number, width = 128, height = 96) {
  return {
    width,
    height,
    pixels: Uint8Array.from({length: width * height}, (_, i) => f(i % width, Math.floor(i / width))),
  };
}
const box = {x: 35, y: 12, width: 64, height: 48};

test("a selected patch uses the same contain transform as the reference overlay", () => {
  const portrait = {width: 80, height: 100},
    landscape = {width: 160, height: 80};
  assert.deepEqual(referenceBox(landscape, portrait), {x: 48, y: 0, scale: 0.8});
  assert.deepEqual(referenceBox(portrait, landscape), {x: 0, y: 30, scale: 0.5});
  const m = traceOutline(
    sample((x, y) => (x >= 16 && x < 80 && y >= 12 && y < 60 ? 255 : 0)),
    box
  );
  const s = contourShape(m.shapes[0]);
  for (const [actual, expected] of [
    [m.x + s.x, 43],
    [m.y + s.y, 18],
    [s.width, 32],
    [s.height, 24],
  ])
    assert.ok(Math.abs(actual - expected) < 0.4);
});

test("a hole stays transparent and an enclosed island remains editable without the image", async () => {
  const ink = sample((x, y) => {
    const r = Math.hypot(x - 64, y - 48);
    return (r < 36 && r >= 24) || r < 9 ? 255 : 0;
  });
  const mark = traceOutline(ink, box);
  assert.equal(mark.shapes.length, 2);
  const moved = moveContour(mark, 0, 1, 2, true);
  assert.notDeepEqual(moved.shapes[0], mark.shapes[0]);
  assert.deepEqual(moved.shapes[1], mark.shapes[1]);
  const s = mark.shapes[0];
  assert.equal(insertContourPoint(s, 1, 0.5).knots.length, s.knots.length + 1);
  const doc = assertFigureSchema(
    JSON.parse(JSON.stringify({figureVersion: 1, background: "#ffc080", page: {width: 120, height: 80}, marks: [mark]}))
  );
  const svg = await renderSVG(compileFigure(doc));
  assert.doesNotMatch(svg, /NaN|<image|base64|<foreignObject/);
  const {pixels, width} = new Resvg(svg).render();
  const color = (x: number, y: number) => Array.from(pixels.subarray(4 * (y * width + x), 4 * (y * width + x) + 3));
  assert.deepEqual(color(67, 36), [0, 0, 0]);
  assert.deepEqual(color(75, 36), [255, 192, 128]);
  assert.deepEqual(color(82, 36), [0, 0, 0]);
});

test("grayscale plates retain flat tints and line art preserves narrow strokes", () => {
  const ink = sample((x, y) => (y === 80 ? 255 : y > 68 ? 0 : x > 90 ? 255 : x > 60 ? 165 : x > 25 ? 45 : 0));
  const mark = traceOutline(ink, box, true);
  const colors = new Set(mark.shapes.map((s) => s.fill));
  assert.deepEqual(colors, new Set(["#d2d2d2", "#5a5a5a", "#000000"]));
  assert.ok(mark.shapes.every((s) => s.closed && s.strokeWidth === 0));
  assert.ok(traceOutline(ink, box).shapes.some((s) => contourShape(s).width > 62 && contourShape(s).height < 1));
});

test("empty selections and impractically noisy images don't create an empty drawing", () => {
  assert.throws(
    () =>
      traceOutline(
        sample(() => 0),
        box
      ),
    /드래그/
  );
  assert.throws(
    () =>
      traceOutline(
        sample((x) => (x % 2 ? 0 : 255), 480, 480),
        box
      ),
    /영역을 나누/
  );
  assert.throws(
    () =>
      traceOutline(
        sample((_, y) => (y % 2 ? 0 : 255), 480, 480),
        box
      ),
    /영역을 나누/
  );
});

test("soft gradients preserve neighbouring tints without consuming the whole path budget", () => {
  const ink = sample((x, y) => (y >= 78 && y < 82 ? 255 : x < 112 ? Math.round((x / 112) * 56) : 0));
  const m = traceOutline(ink, box, true);
  const tones = new Set(m.shapes.map((s) => s.fill));
  assert.ok(tones.has("#000000"));
  assert.ok(tones.size >= 6 && tones.size <= 12);
  assert.ok(m.shapes.reduce((n, s) => n + s.knots.length, 0) < 300);
});

test("a light part of a hairline survives next to dark ink even without flat patches", () => {
  const ink = sample((x, y) => (x > 5 && x < 120 ? (y === 18 ? 225 : y === 37 || y === 69 ? 67 : 0) : 0));
  const strokes = traceOutline(ink, box, true).shapes.map(contourShape);
  for (const y of [18, 37, 69]) assert.ok(strokes.some((s) => Math.abs(s.y - y / 2) < 1 && s.width > 50));
});

test("a scanned stroke remains continuous across half-covered pixels next to gray washes", () => {
  const image = sample((x, y) => {
    if (y < 25 && x > 22) return 62;
    if (y !== 56 || x <= 8 || x >= 119) return 0;
    return x % 13 ? 142 : 255;
  });
  const mark = traceOutline(image, box, true);
  const stroke = mark.shapes.find(
    (s) => contourShape(s).width > 52 && contourShape(s).height < 2 && s.fill === "#3d3d3d"
  );
  assert.ok(stroke);
  assert.ok(mark.shapes.some((s) => s.fill === "#c1c1c1"));
});

test("tiny variations in a common intermediate tint do not break it into stripes", () => {
  const ink = sample((x, y) => (x < 40 ? 65 : x < 70 ? 81 + (y % 2) : x < 119 ? 98 : 255));
  const mark = traceOutline(ink, box, true);
  assert.equal(mark.shapes.length, 4);
  const shade = contourShape(mark.shapes[1]);
  assert.ok(Math.abs(shade.x - 20) < 0.5);
  assert.ok(Math.abs(shade.height - 48) < 0.5);
});
