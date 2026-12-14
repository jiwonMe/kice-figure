import test from "node:test";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {mathInventory} from "../../scripts/math-references.js";
import {mathLibrary} from "../../src/math/library.js";
import {mathInputs, prepareMath} from "../../src/math/prepare.js";
import {renderMathSync} from "../../src/math/render.js";
import type {FigureSpec, FigureMark} from "../../src/types.js";
import bank from "../../src/math/print/upmath.json" with {type: "json"};

const root = fileURLToPath(new URL("../", import.meta.resolve("kice-figure/schema/figure-v1.schema.json")));

test("print formulas contain only shared outlines and positions, with no upstream markup", () => {
  const {paths, formulas} = bank;
  assert.equal(paths.length, new Set(paths).size);
  assert.ok(Object.keys(formulas).length >= 116);
  const seen = new Set<number>();
  for (const d of paths) assert.match(d, /^[MmZzLlHhVvCcSsQqTtAaEe0-9+.,\s-]+$/);
  for (const {ink, viewBox} of Object.values(formulas)) {
    const dims = viewBox.split(" ").map(Number);
    assert.equal(dims.length, 4);
    assert.ok(dims.every(Number.isFinite) && dims[2] > 0 && dims[3] > 0);
    assert.ok(ink.length > 0);
    for (const [i, ...xy] of ink) {
      assert.ok(Number.isInteger(i) && paths[Number(i)]);
      assert.ok(xy.length === 0 || (xy.length === 2 && xy.map(Number).every(Number.isFinite)));
      seen.add(Number(i));
    }
  }
  assert.equal(seen.size, paths.length);
});
test("offline export and initial editor load use Upmath for the entire shipped math catalogue", async (t) => {
  const network = t.mock.method(globalThis, "fetch", async () => {
    throw Error("No network in the installed catalogue");
  });
  let scenes = 0;
  const check = async (name: string, marks: FigureMark[]) => {
    const prepared = await prepareMath(marks);
    for (const [key, m] of mathInputs(marks)) {
      scenes++;
      const scene = prepared.get(key)!;
      assert.equal(scene.renderer, "upmath", name + " · npm run math:formulas");
      assert.ok(!scene.fallback);
      const sync = renderMathSync(m).scene;
      assert.equal(sync.renderer, "upmath", name);
      assert.deepEqual(sync.items, scene.items, name);
    }
  };
  for (const {id} of mathInventory(root)) {
    const doc: FigureSpec = JSON.parse(readFileSync(join(root, "examples/reference", id + ".figure.json"), "utf8"));
    await check(id, doc.marks ?? []);
  }
  for (const {code, dsl} of mathLibrary) await check(code, [{type: "mathDiagram", x: 0, y: 0, width: 709, dsl}]);
  assert.ok(scenes > 180);
  assert.equal(network.mock.callCount(), 0);
});
