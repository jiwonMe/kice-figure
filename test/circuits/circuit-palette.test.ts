import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {hitWire, insertPart} from "../../src/circuits/circuit-edit.js";
import {partBounds, partsAt} from "../../src/circuits/circuit-palette.js";
import {wirePoints, inlinePlacements} from "../../src/circuits/circuit-geometry.js";
import {inlineRange, wireParts} from "../../src/circuits/circuit-sheet.js";
import {compileFigure, renderSVG} from "../../src/index.js";
import type {CircuitMark, FigureSpec} from "../../src/types.js";

test("2027 CSAT physics I 15 can remove D2 and restore it at the pointer, leaving R2 in series", async () => {
  const file = new URL(
    "../examples/reference/2027-CSAT-physics1-Q15-F01.figure.json",
    import.meta.resolve("kice-figure/schema/figure-v1.schema.json")
  );
  const doc: FigureSpec = JSON.parse(readFileSync(file, "utf8"));
  const m = doc.marks![0];
  assert.ok(m.type === "circuit");
  const d = partBounds(m).find((p) => p.id === "D2")!;
  assert.ok(d.contains(d, 0));
  assert.equal(hitWire(m, d, 2), undefined);
  const blank = {...m, components: m.components.filter((c) => c.id !== "D2")};
  const hit = hitWire(blank, {x: d.x + 2, y: d.y}, 4)!;
  assert.equal(hit.wire, "w9");
  const diode = partsAt(blank, hit).find((p) => p.kind === "pnJunction");
  assert.ok(diode?.kind === "pnJunction");
  assert.equal(diode.id, "D2");
  assert.equal(diode.length, 65.24);
  assert.deepEqual(diode.regions, ["", ""]);
  assert.ok(typeof diode.label === "object" && diode.label.text === "D_2");
  const next = insertPart(blank, hit, diode);
  assert.deepEqual(next.wires, m.wires);
  assert.deepEqual(next.nodes, m.nodes);
  const w = m.wires!.find((w) => w.id === hit.wire)!;
  const cuts = inlinePlacements(wirePoints(next, w), w, wireParts(next, w.id));
  assert.deepEqual(
    cuts.map((c) => c.part.id),
    ["R2", "D2"]
  );
  const restored = partBounds(next).find((p) => p.id === "D2")!;
  assert.ok(Math.abs(restored.y - d.y) < 1e-7);
  assert.equal(restored.x, d.x);
  const svg = await renderSVG(compileFigure({...doc, marks: [next]}));
  assert.doesNotMatch(svg, /NaN|Infinity|data-handle|<image/);
});

test("placement menu offers only parts that fit, with unique IDs and correct diagonal drag projection", () => {
  const m: CircuitMark = {
    type: "circuit",
    nodes: [
      {id: "D1", x: 0, y: 0},
      {id: "R1", x: 240, y: 180}
    ],
    wires: [{id: "w", from: "D1", to: "R1"}],
    components: []
  };
  const center = hitWire(m, {x: 120, y: 90}, 0)!;
  const all = partsAt(m, center);
  assert.equal(all.length, 12);
  assert.equal(partsAt(m, hitWire(m, {x: 0, y: 0}, 0)!).length, 0);
  const few = partsAt(m, hitWire(m, {x: 8, y: 6}, 0)!);
  assert.ok(few.length > 0 && few.length < all.length);
  assert.ok(!few.some((p) => p.kind === "pnJunction"));
  for (const item of all) {
    const next = insertPart(m, center, item);
    const [bounds] = partBounds(next);
    assert.equal(bounds.contains({x: 120, y: 90}, 0), true);
    assert.ok(Math.abs(bounds.project(24, 18) - 0.6) < 1e-8);
    assert.ok(Math.abs(bounds.project(-18, 24) - 0.5) < 1e-8);
    assert.ok(item.id !== "D1" && item.id !== "R1");
    const {min, max} = inlineRange(next, wireParts(next, "w")[0]);
    assert.ok(min > 0 && min < 0.5 && max > 0.5 && max < 1);
    compileFigure({figureVersion: 1, marks: [next]});
  }
});
