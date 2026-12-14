import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure} from "../../src/index.js";
import {kitPresetIds, makeKit} from "../../src/probability/presets.js";
import {kitLayout} from "../../src/probability/layout.js";
import {changeItems, reshape, reflow, flipItem, arrange, setCount, deleteItem} from "../../src/probability/edit.js";
import {applyKitAction, duplicateItems, kitText, pasteKit} from "../../src/probability/operations.js";
import {relatedPresets} from "../../src/assistant/native.js";
import type {Kit} from "../../src/probability/types.js";

const doc = (m: Kit) => ({figureVersion: 1 as const, page: {width: 660, height: 353}, marks: [m]});
test("probability templates compile as one editable object at different scales", () => {
  for (const k of kitPresetIds)
    for (const u of [0.4, 1, 2]) {
      const m = makeKit(k, 330, 176, u),
        d = doc(m);
      assertFigureSchema(d);
      const result = compileFigure(d);
      assert(!/NaN|Infinity/.test(JSON.stringify(result)), k);
      const loose = kitLayout(arrange(m, "loose"));
      kitLayout(m).cells.forEach((c, i) =>
        assert(Math.hypot(c.x - loose.cells[i].x, c.y - loose.cells[i].y) < 0.001, k),
      );
    }
  assert(relatedPresets("공 3개가 든 주머니").includes("ballBag"));
  assert(relatedPresets("타일 색칠").includes("tileGrid"));
  assert(relatedPresets("카드의 앞면과 뒷면").includes("numberCards"));
});
test("adding columns preserves the original cells, row names and typed fractions", () => {
  const m = makeKit("probabilityKit", 0, 0, 1);
  const data = changeItems(m, [3], () => ({text: "1/2", shade: "gray", angle: 20}));
  data.rowLabels![1].text = "가";
  const bigger = reshape(data, 4, 5);
  assert.deepEqual(bigger.items[5], data.items[3]);
  assert.equal(bigger.rowLabels?.[1].text, "가");
  assert.equal(bigger.columnLabels?.[4].text, "제5열");
  assert.equal(reflow(bigger, 3).items.length, 20);
  assert.equal(reshape(data, 100, 100).items.length, 100);
  assert.equal(reshape(bigger, 3, 3).items[3].text, "1/2");
  assert.equal(deleteItem(m, 4).items.length, 8);
  assert.equal(m.items.length, 9);
});
test("automatic packing fits changing counts in a visible part of a bag or box", () => {
  for (const k of ["ballBag", "cardBag", "ballBox"] as const)
    for (let i = 4; i <= 100; i++) {
      const m = setCount(makeKit(k, 0, 0, 1), i),
        l = kitLayout(m);
      assert.equal(m.items.length, i);
      assertFigureSchema(doc(m));
      for (const c of l.cells) {
        if (k === "ballBox") {
          const t = (-c.y - l.height / 2) / l.depthY;
          assert(Math.abs(c.x - t * l.depthX) + c.width / 2 < l.width * 0.5);
          assert(c.y + c.height / 2 < -l.height / 2);
        } else {
          assert(Math.abs(c.x) + c.width / 2 < l.width * 0.39);
          assert(c.y + c.height / 2 < l.height * 0.45);
          assert(c.y - c.height / 2 > -l.height * 0.12);
        }
      }
    }
});
test("flip a coin without overwriting a custom label", () => {
  const m = makeKit("coinRow", 0, 0, 1);
  const q = flipItem("coin", m.items[0]);
  assert.equal(q.caption, "뒷면");
  assert.equal(q.text, "500");
  assert.equal(flipItem("coin", {...q, text: "100", caption: "나"}).text, "100");
  assert.equal(flipItem("coin", {...q, caption: "나"}).caption, "나");
  assert.throws(() => assertFigureSchema(doc({...m, faces: [0, 2, 3]})));
  assert.throws(() => assertFigureSchema(doc({...m, items: [{shade: "bad" as never}]})));
});

test("spreadsheet input preserves blanks, typed fractions, positions and duplicate faces", () => {
  const m = makeKit("probabilityKit", 0, 0, 1);
  const t = pasteKit(m, "A\t\t1/2\n4\t4\t5\n");
  assert.equal(t.columns, 3);
  assert.equal(kitText(t), "A\t\t1/2\n4\t4\t5");
  assert.throws(() => pasteKit(m, "x,".repeat(101)));
  t.items[2].dx = 11;
  const swapped = applyKitAction(t, [0, 2], "swap");
  assert.deepEqual(swapped.items[0], {text: "1/2"});
  assert.deepEqual(swapped.items[2], {dx: 11, text: "A"});
  const copy = duplicateItems(swapped, [2, 1])!;
  assert.deepEqual(copy.items.slice(-2), [{text: "A"}, {text: ""}]);
  assert.equal(swapped.items.length, 6);
  assertFigureSchema(doc(copy));
});
