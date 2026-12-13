import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {keyLayout, legendSymbols} from "../../src/diagrams/key-geometry.js";
import {addKeyEntry, keySheet, moveKeyEntry, removeKeyPart} from "../../src/diagrams/key-edit.js";
import type {LegendSymbol, SymbolLegendMark} from "../../src/diagrams/key-types.js";
const m: SymbolLegendMark = {
  type: "symbolLegend",
  x: 21,
  y: 40,
  spacing: 8,
  entries: [
    {id: "A", symbol: "dot", prefix: "*xy*", text: "평면에서\n수직으로\n나오는 방향", fontSize: 21, mathSize: 25},
    {id: "B", symbol: "cross", text: "들어가는 방향", size: 28},
    {id: "C", symbol: "line", text: "경계", dash: [4, 2]},
  ],
};
test("multiline legend rows leave an exact gap even with mixed icon sizes", () => {
  for (const horizontal of [true, false]) {
    const {rows} = keyLayout({...m, horizontal});
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1],
        b = rows[i];
      const gap = horizontal ? b.x - b.symbol / 2 - a.x - a.w : b.midY - b.h / 2 - a.midY - a.h / 2;
      assert.ok(Math.abs(gap - 8) < 1e-6);
    }
  }
});
test("long line swatches keep the same row spacing", () => {
  const entries = m.entries.map((e) => ({...e, symbol: "line" as const, size: 130}));
  assert.deepEqual(
    keyLayout({...m, entries}).rows.map((r) => r.y),
    keyLayout({...m, entries: entries.map((e) => ({...e, size: 14}))}).rows.map((r) => r.y),
  );
});
test("legend reordering keeps icons with their matching labels and renders without image assets", async () => {
  const {key, next} = addKeyEntry(m);
  assert.deepEqual(removeKeyPart(next, key), m);
  assert.deepEqual(moveKeyEntry(m, 0, 2), [m.entries[1], m.entries[2], m.entries[0]]);
  const table = keySheet(m, ["marks", 0]);
  assert.throws(() => table.write({row: 1, col: 1}, [["bad"]]), /기호/);
  const entries = (Object.keys(legendSymbols) as LegendSymbol[]).map((symbol, i) => ({
    id: "K" + i,
    symbol,
    text: "기호",
  }));
  const spec = {figureVersion: 1 as const, marks: [{...m, entries}]};
  assertFigureSchema(spec);
  assert.doesNotMatch(await renderSVG(compileFigure(spec)), /NaN|Infinity|<image/);
});
