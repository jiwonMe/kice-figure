import assert from "node:assert/strict";
import test from "node:test";
import {nerveLayout} from "../../src/biology/nerve-geometry.js";
import type {NerveDiagramMark} from "../../src/biology/nerve-types.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";

function example(count = 4): NerveDiagramMark {
  return {
    type: "nerveDiagram",
    x: 0, y: 0, unit: 70,
    fibers: [{id: "A", y: 50, start: 1, end: 9, myelinCount: count, myelinGap: 6,
      myelinFill: "#dfebff", myelinHeight: 14, schwannNuclei: true, features: [{kind: "relay", at: 5}]}],
    sites: [{id: "a", at: 4, hidden: true}],
  };
}

test("myelin stops before relay terminals and resumes after each cell", async () => {
  const m = example();
  const {sheaths, cell, features} = nerveLayout(m).rows[0];
  const relay = features[0];
  assert.equal(sheaths.length, 8);
  assert.ok(relay.kind === "relay");
  const left = (i: number) => sheaths[i].x - sheaths[i].width / 2;
  const right = (i: number) => sheaths[i].x + sheaths[i].width / 2;
  assert.ok(left(0) > cell!.exit.x && right(3) < relay.tip.x);
  assert.ok(left(4) > relay.cell.exit.x && right(7) < 630);
  assert.ok(Math.abs(left(2) - right(1) - 6) < 0.001);
  m.fibers[0].end += 1;
  const changed = nerveLayout(m).rows[0].sheaths;
  assert.deepEqual(changed.slice(0, 4), sheaths.slice(0, 4));
  assert.ok(changed[7].width > sheaths[7].width);
  const doc = assertFigureSchema({figureVersion: 1, marks: [m]});
  const svg = await renderSVG(compileFigure(doc));
  assert.match(svg, /#dfebff/i);
  assert.doesNotMatch(svg, /NaN|Infinity/);
});

test("no default myelin, zero gap and short oversubscribed axons stay finite", () => {
  const m = example(0);
  assert.equal(nerveLayout(m).rows[0].sheaths.length, 0);
  delete m.fibers[0].myelinCount;
  assert.equal(nerveLayout(m).rows[0].sheaths.length, 0);
  m.fibers = [{id: "A", y: 10, start: 1, end: 1.2, plain: true, myelinCount: 8, myelinGap: 50}];
  const sheaths = nerveLayout(m).rows[0].sheaths;
  assert.equal(sheaths.length, 8);
  assert.ok(sheaths.every((s) => s.width > 0 && s.x + s.width / 2 < 84 && s.height <= s.width));
  m.fibers[0].myelinGap = 0;
  assert.ok(nerveLayout(m).rows[0].sheaths[0].width > sheaths[0].width);
  for (const n of [-1, 1.5, 65]) {
    assert.throws(() => nerveLayout(example(n)), /myelin/);
    assert.throws(() => assertFigureSchema({figureVersion: 1, marks: [example(n)]}));
  }
});
