import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG, type GlasswareMark, type GlassKind} from "../../src/index.js";
import {
  addGlass,
  changeGlassKind,
  dragGlassLevel,
  glassPart,
  glassSheet,
  makeGlass,
  pinContents,
  removeGlassPart,
  setContents,
} from "../../src/apparatus/glass-edit.js";
import {glassLayout} from "../../src/apparatus/glass-geometry.js";
import {makeNatural} from "../../src/earth/natural-edit.js";
import {makeParticle} from "../../src/chemistry/particle-edit.js";
const render = (m: GlasswareMark) => renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, marks: [m]})));
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.0001, a + " ≠ " + b);

test("liquid and sediment measurements follow different levels, with optional snapping", () => {
  const m = makeGlass(250, 175),
    {vessels} = glassLayout(m),
    [a, b] = vessels;
  near(b.measure!.high, b.floor);
  near(b.measure!.low, b.bottom);
  const delta = b.surface - a.surface + 2;
  near(a.bottom - a.h * dragGlassLevel(a, vessels, false, delta, 3), b.surface);
  near(a.bottom - a.h * dragGlassLevel(a, vessels, false, delta), b.surface + 2);
  assert.equal(dragGlassLevel(b, vessels, true, -1000), 1);
  assert.equal(dragGlassLevel(b, vessels, true, 1000), 0);
  const n = changeGlassKind(m, 1, "bulb");
  near(glassLayout(n).vessels[1].bottom, b.bottom);
  assert.equal(n.vessels[1].bed, undefined);
  assert.equal(n.vessels[1].measure, undefined);
  assert.ok(m.vessels[1].bed);
});
test("a change of attachment preserves the specimen's current projected position", async () => {
  const m = setContents(makeGlass(300, 200), 1, makeNatural(1, 7, 0.18), "bed");
  const n = pinContents(m, 1, "surface");
  const height = (q: GlasswareMark) => glassLayout(q).vessels[1].anchor.y + q.vessels[1].contents!.mark.y;
  near(height(m), height(n));
  assert.ok(glassPart(m, "contents:1:items:2"));
  assert.equal(glassPart(m, "contents:1:items:3"), undefined);
  const less = removeGlassPart(m, "contents:1:items:1").vessels[1].contents!.mark;
  assert.ok(less.type === "naturalSymbols" && less.items.length === 2);
  n.vessels[1].level! += 0.1;
  near(height(m) - height(n), n.vessels[1].height * 0.1);
  const tree = setContents(n, 0, makeParticle(0, 0, 0.18));
  const svg = await render(tree);
  assert.match(svg, /clipPath/);
  assert.doesNotMatch(svg, /NaN|Infinity|<image/);
});
test("bridges attach to silhouettes and keep the level difference independent of the tap", () => {
  const m = makeGlass(300, 200);
  m.bridges = [{from: "A", to: "B", tap: 0.32, differenceOffset: -18, difference: {text: "Δ*h*"}}];
  const {
    vessels,
    bridges: [b],
  } = glassLayout(m);
  assert.equal(b.from, vessels[0].x + vessels[0].r);
  assert.equal(b.delta.x, b.x - 18);
  near(b.delta.y, (vessels[0].surface + vessels[1].surface) * 0.5);
  assert.equal(removeGlassPart(m, "vessels:1").bridges!.length, 0);
  assert.equal(removeGlassPart(m, "bridges:0").vessels.length, 2);
  assert.throws(() => glassLayout({...m, bridges: [{from: "B", to: "B"}]}), /two different/);
});
test("glassware sheets validate fractions and preserve nested styles, including unusual aspect ratios", async () => {
  let m = makeGlass(300, 200);
  for (const k of ["dish", "cone", "tube", "bulb"] as GlassKind[]) m = addGlass(m, k).next;
  const sheet = glassSheet(m, ["marks", 0]);
  assert.throws(() => sheet.write({row: 1, col: 7}, [["-1"]]), /수위/);
  const [[path, v]] = sheet.write({row: 1, col: 7}, [["0.9"]]);
  assert.deepEqual(path, ["marks", 0, "vessels"]);
  assert.deepEqual((v as typeof m.vessels)[1], {...m.vessels[1], level: 0.9});
  m.vessels[2].spout = "right";
  m.vessels[3].stopper = "rubber";
  m.vessels[5].neckWidth = 1;
  m.vessels[5].level = 1;
  m.vessels[0].addition = {width: 17, lift: 30, label: {text: "B(*s*)"}};
  m.vessels[1].bed!.texture = "sand";
  const svg = await render(m);
  assert.doesNotMatch(svg, /NaN|Infinity|<image/);
  assert.throws(
    () => glassLayout({...m, vessels: [{...m.vessels[0], measure: {part: "bed", offset: 7}}]}),
    /existing bed/,
  );
});
