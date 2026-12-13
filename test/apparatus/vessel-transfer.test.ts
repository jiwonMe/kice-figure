import assert from "node:assert/strict";
import test from "node:test";
import {vesselPorts, vesselTransfer} from "../../src/apparatus/vessel-geometry.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import type {VesselSystemMark} from "../../src/apparatus/vessel-types.js";

test("a beaker transfer follows both walls, preserving the inset, notes, and direction", () => {
  const m: VesselSystemMark = {
    type: "vesselSystem",
    x: 0,
    y: 0,
    vessels: [260, 0].map((x, i) => ({
      id: "AB"[i],
      x,
      y: 10,
      width: 100,
      height: 100,
      shape: "box",
      chambers: [{text: ""}],
    })),
    links: [
      {
        kind: "arrow",
        from: "A",
        to: "B",
        fromAt: 0.25,
        toAt: 0.75,
        notes: [{text: "첨가", dy: -12}],
        gap: 8,
        headSize: 11,
        headWidth: 8,
      },
    ],
  };
  const [q] = vesselPorts(m),
    arrow = vesselTransfer(q, 26);
  assert.deepEqual(q.from, {x: 260, y: 35});
  assert.deepEqual(q.to, {x: 100, y: 85});
  assert.deepEqual(arrow.mid, {x: 180, y: 60});
  assert.ok(arrow.start.x > arrow.end.x);
  assert.ok(Math.abs(Math.hypot(arrow.start.x - 260, arrow.start.y - 35) - 8) < 1e-8);
  m.vessels[0].x += 20;
  assert.deepEqual(vesselPorts(m)[0].center, {x: 190, y: 60});
  m.links![0].axis = "y";
  m.vessels[0].y = 210;
  assert.equal(vesselPorts(m)[0].from.y, 210);
  assert.equal(vesselPorts(m)[0].from.x, 305);
  assert.equal(vesselPorts(m)[0].to.x, 75);
});
test("addition arrows and side-by-side fractions render with no raw TeX or zero-length paths", async () => {
  const m: VesselSystemMark = {
    type: "vesselSystem",
    x: 0,
    y: 0,
    vessels: [
      {
        id: "A",
        shape: "box",
        x: 0,
        y: 0,
        width: 200,
        height: 190,
        open: "top",
        dividers: [{kind: "surface", at: 0.45}],
        chambers: [{text: "A", pour: true, dy: -7}, {text: "\\frac{[HA]}{[A^−]} = \\frac{3}{2}"}],
      },
    ],
  };
  async function svg() {
    return renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, marks: [m]})));
  }
  const full = await svg();
  assert.doesNotMatch(full, /frac|NaN/);
  assert.match(full, />3</);
  assert.match(full, />2</);
  m.vessels[0].dividers![0].at = 0.01;
  const small = await svg();
  assert.ok(small.length < full.length);
  assert.doesNotMatch(small, /NaN|Infinity/);
});
