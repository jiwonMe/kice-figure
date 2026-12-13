import test from "node:test";
import assert from "node:assert/strict";
import {compileFigure, renderSVG} from "../src/index.js";
import {inkAngle, inkKinds, inkPitch, motifPath, type InkPattern} from "../src/pattern-motifs.js";
import {transformContour, removeContourPart} from "../src/contour-edit.js";
import type {ContourDrawingMark} from "../src/contour-types.js";

function contour(pattern: InkPattern): ContourDrawingMark {
  return {
    type: "contourDrawing",
    x: 7,
    y: 3,
    shapes: [
      {
        id: "layer",
        closed: true,
        fill: "white",
        pattern,
        knots: [
          {x: 0, y: 0},
          {x: 120, y: 6},
          {x: 95, y: 47},
          {x: 3, y: 90},
        ],
      },
    ],
  };
}

test("rock symbols repeat in a local frame and export one clipped vector path per fill", async () => {
  for (const kind of inkKinds) {
    const m = contour({kind, angle: 18, spacing: 8, size: 0.7, pitch: 14, offset: -2, phase: 5, color: "#1268f5"});
    const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 135, height: 100}, marks: [m]}));
    assert.equal(svg.match(/#1268f5/g)?.length, 1);
    assert.match(svg, /<clipPath/);
    assert.doesNotMatch(svg, /NaN|undefined|<image/);
    const turned = transformContour(m.shapes[0], {x: 0, y: 0}, 1, 1, 30);
    assert.equal(turned.pattern?.angle, 48);
    const blank = removeContourPart(m, "pattern:layer");
    assert.equal(blank.shapes[0].pattern, undefined);
    assert.ok(m.shapes[0].pattern);
  }
});
test("brick bonds are staggered and independently adjustable on each axis", () => {
  const spec: InkPattern = {kind: "brick", spacing: 8, offset: 1, phase: 2},
    center = {x: 0, y: 0};
  assert.equal(inkAngle(spec), 0);
  assert.equal(inkPitch(spec), 16);
  const path = motifPath(spec, center, 25);
  assert.ok(path.includes("M1,2L1,10"));
  assert.ok(path.includes("M9,10L9,18"));
  assert.ok(path.includes("M-7,-6L-7,2"));
  assert.equal(path, motifPath({...spec, offset: 17, phase: 18}, center, 25));
  assert.ok(motifPath({...spec, pitch: 12}, center, 25).includes("M7,10L7,18"));
  assert.throws(() => motifPath({...spec, pitch: 0.001}, center, 25), /density/);
  assert.throws(() => motifPath({...spec, spacing: 0.001}, center, 25), /density/);
});
