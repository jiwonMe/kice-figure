import assert from "node:assert/strict";
import test from "node:test";
import {mathPresets} from "../../src/math/presets.js";
import {readSource} from "../../src/math/source.js";
import {coordinates} from "../../src/math/coordinates.js";
import {translate} from "../../src/math/edit.js";
import {moveHandle} from "../../src/math/manipulate.js";
import {setInputs} from "../../src/math/parameters.js";
import {renderMathSync} from "../../src/math/render.js";
import {inspectMath} from "../../src/math/inspect.js";
import {fillTone, editFills} from "../../src/math/fill-controls.js";
import {fillOffsets} from "../../src/math/fill-handles.js";

function load(dsl: string) {
  const mark = {type: "mathDiagram" as const, x: 42, y: 60, width: 739, dsl};
  const print = renderMathSync(mark, true);
  const inspection = inspectMath(mark, print);
  const c = coordinates(inspection.frame!, print.scene);
  return {dsl, scene: print.scene, inspection, c, seed: (id: string) => c.world(inspection.seeds![id])};
}
test("inspection resolves expression fills but leaves probes out of the point and path lists", () => {
  const a = load(mathPresets.mathArea.dsl);
  assert.deepEqual(a.seed("shade"), {x: 1.75, y: 2.40625});
  assert(!Object.keys(a.inspection.points).some((id) => id.startsWith("_pick")));
  assert(!Object.keys(a.inspection.paths).some((id) => id.startsWith("_pick")));
  const moved = translate(a.dsl, ["shade"], {x: 0.07, y: -0.18});
  const again = translate(moved, ["shade"], {x: 0.12, y: 0.08});
  const f = readSource(again).byId.get("shade")!.fields;
  assert.equal(f.seedX, "${midX+(0.19)}");
  assert.equal(f.seedY, "${midX*(slope+midX/2)+(-0.1)}");
  const b = load(setInputs(again, {slope: 0.6}));
  assert.deepEqual(b.seed("shade"), {x: 1.89, y: 2.365});
  assert.deepEqual(
    readSource(again).lines.filter((x) => !x.startsWith("shade:")),
    readSource(a.dsl).lines.filter((x) => !x.startsWith("shade:")),
  );
});
test("a linked centre can be moved by its offset grip without jumping or moving the sphere", () => {
  const a = load(mathPresets.mathSphere.dsl);
  const ins = a.inspection;
  const p = ins.seeds!.glow;
  const start = a.seed("glow");
  for (const z of [0.33, 1, 2.7]) {
    const offset = fillOffsets(ins, a.scene, z).get("glow")!;
    assert(offset);
    const from = {x: p.x + offset.x, y: p.y + offset.y};
    assert(Math.hypot(offset.x, offset.y) * z > 23);
    const next = moveHandle(
      a,
      {id: "glow", part: "seed"},
      ["glow"],
      from,
      {x: from.x + a.c.scale * 0.125, y: from.y},
      false,
      0,
      z,
    );
    const b = load(next);
    assert.deepEqual(b.seed("glow"), {x: start.x + 0.125, y: start.y});
    assert.deepEqual(b.inspection.points, ins.points);
    assert.equal(readSource(next).byId.get("glow")?.fields.seedY, "${originY}");
  }
});
test("fill targets reserve space for labels and one another at every zoom", () => {
  const seed = {x: 100, y: 100};
  const ins = {
    seeds: {one: seed, two: seed, plain: {x: 200, y: 190}},
    points: {A: seed},
    labels: {B: {x: 90, y: 70, width: 35, height: 30}},
    paths: {},
  };
  for (const z of [0.45, 1, 2]) {
    const placed = fillOffsets(ins, {width: 350, height: 280}, z);
    const one = placed.get("one")!,
      two = placed.get("two")!;
    assert(Math.hypot(one.x - two.x, one.y - two.y) * z >= 24);
    assert(!placed.has("plain"));
    for (const p of [one, two])
      assert((p.x + 10) * z <= -14 || (p.x - 25) * z >= 14 || p.y * z >= 14 || (p.y + 30) * z <= -14);
  }
});
test("linked fill controls accept expressions and can restore a solid after a hatch", () => {
  const base = mathPresets.mathArea.dsl;
  const first = load(base).seed("shade");
  assert.equal(editFills(base, ["shade"], first, {x: "7/4", percent: "16"}).dsl, base);
  const hatched = editFills(base, ["shade"], first, {hatch: true, x: "9/5"}).dsl;
  let row = readSource(hatched).byId.get("shade")!;
  assert.deepEqual(fillTone(row), {hatch: true, percent: 100});
  assert.equal(row.fields.seedX, "${midX+(0.05)}");
  const p = load(hatched).seed("shade");
  assert.equal(p.x, 1.8);
  const back = editFills(hatched, ["shade"], p, {hatch: false, percent: "50/2 + 5", x: "7/4"}).dsl;
  row = readSource(back).byId.get("shade")!;
  assert.deepEqual(fillTone(row), {hatch: false, percent: 30});
  assert.equal(row.fields.seedX, "${midX}");
  assert.deepEqual(load(back).seed("shade"), first);
  for (const percent of ["-1", "120", "2/0", "none"])
    assert.throws(() => editFills(base, ["shade"], first, {percent}), /불투명도/);
  assert.throws(() => editFills(base, ["shade", "Q"], first, {percent: "37"}), /음영/);
});
test("editing two different tints moves their anchors together and leaves boundaries and lights intact", () => {
  const dsl = mathPresets.mathSpherePair.dsl;
  const ids = ["underTone", "overTone"];
  const a = load(dsl);
  const p = a.seed(ids[0]);
  const tint = editFills(dsl, ids, p, {percent: "30"}).dsl;
  assert.equal(tint, dsl.replace(/fillOpacity=0\.2[25]/g, "fillOpacity=0.3"));
  const b = load(editFills(dsl, ids, p, {x: String(p.x + 0.2)}).dsl);
  for (const id of ids) assert.deepEqual(b.seed(id), {...a.seed(id), x: a.seed(id).x + 0.2});
  assert.equal(b.dsl.replaceAll("+(0.2)", ""), dsl);
});
