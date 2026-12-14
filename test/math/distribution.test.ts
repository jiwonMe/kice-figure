import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {normalArea, normalRows, normalSettings, probabilityTable, zSteps} from "../../src/probability/distribution.js";
import {makeKit} from "../../src/probability/presets.js";
import {isInlineFormula} from "../../src/math/inline.js";
import type {TableMark} from "../../src/charts/table-types.js";

test("interval probabilities round to all six original z tables", () => {
  let count = 0;
  for (const file of readdirSync("examples/reference").filter((f) => /math_prob-Q\d+-T\d+\.figure\.json$/.test(f))) {
    const d = assertFigureSchema(JSON.parse(readFileSync("examples/reference/" + file, "utf8")));
    const m = d.marks![0] as TableMark;
    const q = normalSettings(m);
    if (!q) continue;
    assert(q.matches && q.regular && q.valid, file);
    assert.deepEqual(normalRows(q.labels, q.digits, m.rows), m.rows);
    count++;
  }
  assert.equal(count, 6);
  assert.deepEqual(zSteps(0.5, 0.2, 4), ["0.5", "0.7", "0.9", "1.1"]);
  assert(Math.abs(normalArea(1) - 0.3413447460685) < 1e-9);
  assert(Math.abs(normalArea(0.12) - 0.0477584260206) < 1e-9);
  assert.equal(normalArea(0), 0);
  assert.equal(normalArea(12), 0.5);
  assert.throws(() => normalArea(-0.1));
  assert.throws(() => normalRows(["1", "NaN"], 3));
  assert.throws(() => normalRows(["1"], 7));
});
test("only an explicit formula uses the math pipeline in a table or a card", async () => {
  assert.equal(isInlineFormula("text $5 and $6"), false);
  assert.equal(isInlineFormula("$x$ and $y$"), false);
  assert.equal(isInlineFormula("$$"), false);
  const cards = makeKit("numberCards", 230, 178, 1);
  cards.items[0].text = "$\\sqrt{2}$";
  cards.items[1].text = "$a^2$";
  for (const m of [
    cards,
    probabilityTable("normalTable", 330, 178, 1),
    probabilityTable("distributionTable", 330, 178, 1),
  ]) {
    const spec = compileFigure({figureVersion: 1, page: {width: 660, height: 353}, marks: [m]});
    const svg = await renderSVG(spec);
    assert.match(svg, /mark-path/);
    assert(!svg.includes("\\mathrm") && !svg.includes("NaN") && !svg.includes("$a^2$") && !svg.includes("\\sqrt"));
  }
});
