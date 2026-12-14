import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {automaticPoints} from "../../src/math/motion/visibility.js";
import {pointMotions} from "../../src/math/motion/inputs.js";
import {mathLibrary} from "../../src/math/library.js";
import {inspectMath} from "../../src/math/inspect.js";
import {renderMathSync} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";
const fixture = (code: string) => {
  const item = mathLibrary.find((q) => q.code === code);
  const dsl: string =
    item?.dsl ?? JSON.parse(readFileSync("examples/reference/" + code + "-F01.figure.json", "utf8")).marks[0].dsl;
  const m = {type: "mathDiagram" as const, x: 0, y: 0, width: 709, dsl};
  const out = renderMathSync(m, true),
    ins = inspectMath(m, out),
    s = readSource(dsl),
    motions = pointMotions(s);
  return (z: number) => automaticPoints(s, ins, motions, z);
};
test("a plate with unprinted handles exposes the controls needed to start editing", () => {
  for (const [name, ids] of Object.entries({
    mathLimits: "P Q",
    "TRI-05": "A B M",
    "EXP-02": "V1 V2 H1 H2",
    "SPC-04": "O A B C U D E F",
    "2024-JUN-math_geo-Q30": "V H R",
    "2025-JUN-math_common-Q13": "A B",
    "2026-CSAT-math_common-Q07": "A B",
    "2027-SEP-math_calc-Q26": "P Q U V",
  })) {
    const visible = fixture(name);
    for (const z of [0.3, 1, 3.8])
      for (const id of ids.split(" ")) assert(visible(z).has(id), name + " " + id + " at " + z);
  }
});
test("temporary guides don't overwhelm the visible geometry even when zoomed in", () => {
  for (const [name, main, extra] of [
    ["mathLoci", "P", "xBack"],
    ["CAL-09", "K", "V"],
  ]) {
    const visible = fixture(name);
    for (const z of [0.4, 1, 2.4]) {
      assert(visible(z).has(main));
      assert(!visible(z).has(extra));
    }
  }
});
