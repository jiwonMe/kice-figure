import test from "node:test";
import assert from "node:assert/strict";
import {isMathAsset, mathAssets, mathLibrary, placeMathAsset} from "../../src/math/library.js";
import {renderMathSync} from "../../src/math/render.js";

test("the palette and the DSL catalogue share the same editable examples", () => {
  assert.equal(mathAssets.length, 48);
  assert.equal(new Set(mathAssets.map((q) => q.key)).size, mathAssets.length);
  assert(!isMathAsset("math.__proto__"));
  assert(!isMathAsset("math.mathBlank"));
  assert(!isMathAsset("CAL-03"));
  for (const q of mathLibrary) {
    const key = "math." + q.code;
    if (q.category === "start") continue;
    assert(isMathAsset(key), q.code);
    const m = placeMathAsset(key, 202, 516, 1.26);
    assert.equal(m.type, "mathDiagram");
    assert.equal(m.dsl, q.dsl);
    assert(Math.abs(m.x + m.width / 2 - 202) < 0.00001);
  }
});
test("even unframed math assets fit the default artboard and are centred on the drop point", () => {
  for (const q of mathAssets) {
    const mark = placeMathAsset(q.key, 330, 176.5);
    const {scene} = renderMathSync(mark, true);
    assert(scene.items.length > 0, q.code);
    assert(mark.x >= 0 && mark.x + mark.width <= 660 && mark.y >= 0 && mark.y + scene.height <= 353, q.code);
    assert(Math.abs(mark.y + scene.height / 2 - 176.5) < 0.55, q.code);
  }
});
