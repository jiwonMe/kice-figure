import assert from "node:assert/strict";
import test from "node:test";
import {
  addNatural,
  explodeNatural,
  makeNatural,
  naturalPart,
  naturalSheet,
  removeNaturalPart,
} from "../../src/earth/natural-edit.js";
import {naturalFrame, naturalLayout} from "../../src/earth/natural-geometry.js";
import {assertFigureSchema, compileFigure, renderSVG, type NaturalSymbolsMark} from "../../src/index.js";

const render = (m: NaturalSymbolsMark) => renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, marks: [m]})));

test("splitting a row of trees preserves its exact shape, order and one label", async () => {
  const m = makeNatural(300, 200);
  m.items[0].label = {text: "침엽수"};
  m.items[0].group = "숲";
  m.items[0].angle = 14;
  m.items[0].repeat!.dy = 12;
  const copies = naturalLayout(m).items[0].copies;
  const n = explodeNatural(m, 0);
  assert.deepEqual(
    n.items.slice(0, 3).map((q) => naturalFrame(q).path),
    copies.map((q) => q.path),
  );
  assert.deepEqual(
    n.items.slice(0, 3).map((q) => q.group),
    ["숲", "숲", "숲"],
  );
  assert.equal(n.items.filter((q) => q.label).length, 1);
  // Vega's gradient IDs increase across views. Preserve each reference.
  const stable = (svg: string) => {
    const ids = new Map<string, number>();
    return svg.replace(/gradient_\d+/g, (id) => {
      if (!ids.has(id)) ids.set(id, ids.size);
      return "gradient_" + ids.get(id);
    });
  };
  assert.equal(stable(await render(m)), stable(await render(n)));
  assert.equal(m.items[0].repeat?.count, 3);
  assert.equal(n.items.length, 5);
});
test("independent seeds and local coordinates keep tilted symbols stable", async () => {
  let m = makeNatural(300, 200);
  for (const kind of ["mountain", "grain", "mineral"] as const) m = addNatural(m, kind);
  const q = m.items.at(-1)!;
  q.angle = -33;
  q.pattern = {kind: "hatch", spacing: 5};
  const {at, project, path} = naturalFrame(q);
  const a = at(0.2, 0.3),
    u = project(a.x - q.x, a.y - q.y);
  assert.ok(Math.abs(u.x - q.width * 0.1) < 0.001 && Math.abs(u.y - q.height * 0.15) < 0.001);
  m.items[0].seed = 99;
  assert.equal(naturalLayout(m).items.at(-1)!.first.path, path);
  assert.notEqual(naturalFrame({...q, seed: 445}).path, path);
  const svg = await render(m);
  assert.match(svg, /clipPath/);
  assert.doesNotMatch(svg, /NaN|<image/);
  assert.equal(naturalPart(m, "items:4")?.i, 4);
  assert.equal(naturalPart(m, "items:6"), undefined);
  assert.equal(removeNaturalPart(m, "items:4").items.length, 5);
});
test("symbol table edits keep repeat parameters and reject fractional seeds", () => {
  const m = makeNatural(200, 150);
  const sheet = naturalSheet(m, ["marks", 0]);
  const [[path, v]] = sheet.write({row: 0, col: 2}, [["22", "36", "50", "80", "-3", "나무", "312"]]);
  assert.deepEqual(path, ["marks", 0, "items"]);
  assert.deepEqual((v as typeof m.items)[0], {
    ...m.items[0],
    x: 22,
    y: 36,
    width: 50,
    height: 80,
    angle: -3,
    group: "나무",
    seed: 312,
  });
  assert.throws(() => sheet.write({row: 1, col: 8}, [["1.5"]]), /정수/);
  assert.throws(() => sheet.write({row: 1, col: 4}, [["0"]]), /양수/);
  assert.throws(() => naturalLayout({...m, items: [m.items[0], m.items[0]]}), /Distinct/);
});
