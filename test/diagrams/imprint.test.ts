import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {assertFigureSchema, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import {originalRun, cardStyle} from "../../src/print/imprints/imprint.js";
import {defaultLabelText, type TextSources} from "../../src/print/text-source.js";
import type {TableMark} from "../../src/charts/table-types.js";
import type {ExamCardMark} from "../../src/diagrams/card-types.js";

function source(id = "2024-CSAT-segyeji-Q20-F01") {
  return assertFigureSchema(JSON.parse(readFileSync("examples/reference/" + id + ".figure.json", "utf8")));
}
function labels(doc: unknown) {
  const addresses: TextSources = new Map();
  const compiled = compileFigureInput(doc, undefined, addresses);
  const original = new Map(
    [...addresses.values()].filter((q) => defaultLabelText(q) != null).map((q) => [q.join("/"), defaultLabelText(q)]),
  );
  return {compiled, original};
}
test("each printed card and cell is a vector path tied to its editable field", async () => {
  const f = source(),
    {compiled, original} = labels(f);
  assert.equal(original.size, 24);
  assert.equal(original.get("marks/3/rows/2/cells/0"), "34");
  const svg = await renderSVG(compiled);
  assert.doesNotMatch(svg, /<image\b|data:image|base64|NaN|Infinity/);
  assert.match(svg, /<path[^>]+d="M[^"]*[cC]/);
  assert.doesNotMatch(svg, />34<|>도시/);
});
test("cell edits, restoration, translation, reflow and sheet retypesetting stay local", () => {
  const f = source(),
    m = f.marks![3] as TableMark;
  const key = "marks/3/rows/2/cells/0",
    initial = labels(f).original;
  m.x += 7.5;
  m.y -= 15;
  assert.deepEqual(labels(f).original, initial);
  m.rows![2].cells[0] = "41";
  const after = labels(f).original;
  assert.equal(after.has(key), false);
  assert.equal(after.size, 23);
  m.rows![2].cells[0] = "34";
  assert.deepEqual(labels(f).original, initial);
  m.imprint!.disabled = true;
  assert.equal(labels(f).original.size, 14);
  m.imprint!.disabled = false;
  m.fontSize = 13;
  assert.equal(labels(f).original.size, 14);
});
test("unknown sheet or run keys never emit paths from document data", () => {
  const f = source(),
    card = f.marks![1] as ExamCardMark;
  const ref = card.imprint!,
    style = cardStyle(card);
  assert.ok(originalRun(ref, "text", card.text, style));
  for (const name of ["toString", "constructor", "__proto__", "M1,2L40,22"]) {
    assert.equal(originalRun({...ref, source: name}, "text", card.text, style), undefined);
    assert.equal(originalRun({...ref, part: name}, "text", card.text, style), undefined);
    assert.equal(originalRun(ref, name, card.text, style), undefined);
  }
  card.width += 2;
  assert.equal(labels(f).original.size, 23);
  card.width -= 2;
  card.text = "새로운 질문입니다.";
  const {original} = labels(f);
  assert.equal(original.size, 23);
  assert.equal(original.has("marks/1/text"), false);
});
test("a torn table hides the printed labels as well as the underlying text", () => {
  const f = source("2024-SEP-sahoe-Q06-T01");
  const i = f.marks!.findIndex((m) => m.type === "table");
  const table = f.marks![i] as TableMark;
  const key = "marks/" + i + "/rows/" + (table.rows!.length - 1) + "/cells/" + (table.rows!.at(-1)!.cells.length - 1);
  const before = labels(f).original;
  assert.ok(before.has(key));
  table.tear = {start: "B2"};
  assert.equal(labels(f).original.has(key), false);
  delete table.tear;
  assert.deepEqual(labels(f).original, before);
});
