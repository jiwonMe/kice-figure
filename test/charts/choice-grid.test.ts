import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {choiceNumber, choiceLayout} from "../../src/charts/choices/layout.js";
import {
  choiceGrid,
  choiceIssues,
  completeChoices,
  moveChoices,
  withoutChoiceNumbers,
} from "../../src/charts/choices/edit.js";
import {
  cellGrid,
  copyTableRange,
  clearCells,
  pasteTableRange,
  editTableLine,
  mergeCells,
} from "../../src/charts/table-compose.js";
import type {TableMark} from "../../src/charts/table-types.js";
import {relatedPresets} from "../../src/assistant/native.js";

const sample = () => choiceGrid(232, 180, 1);
const svg = (m: TableMark) =>
  renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, page: {width: 500, height: 400}, marks: [m]})));
const choices = (m: TableMark) => {
  const g = cellGrid(m);
  return choiceLayout(m, g.xs, g.ys)!;
};

test("answer numbers follow row centres without leaking into the copy range", async () => {
  const m = sample(),
    g = cellGrid(m),
    l = choices(m);
  assert.deepEqual(
    l.numbers.map((q) => q.label),
    [..."①②③④⑤"],
  );
  assert.equal(l.numbers[0].y, 58.5);
  assert.equal(l.lines.length, 2);
  assert.equal(copyTableRange(g, g.cells), "(가)\t(나)\nA\tB\nB\tC\nB\tD\nC\tA\nD\tC");
  assert.match(await svg(m), /⑤/);
  assert.doesNotMatch(await svg(withoutChoiceNumbers(m)), /⑤/);
  const q = choices({...m, choices: {header: false, numbering: "latin"}});
  assert.equal(q.numbers[0].label, "A");
  assert.equal(q.lines.length, 0);
  assert.equal(choiceNumber({numbering: "latin"}, 26), "AA");
  assert.equal(choiceNumber({}, 20), "(21)");
  const more = editTableLine(m, "row", 6);
  assert.equal(choices(more).numbers[5].label, "⑥");
  assert.equal(choices({...m, choices: {underlineWidth: 0}}).lines.length, 0);
  assert.equal(choices({...m, choices: {underlineWidth: 999}}).lines[0].x > 0, true);
});
test("moving any set of whole options retains the header, type settings and row order", () => {
  const m = sample();
  const moved = moveChoices(m, [3, 1], 5)!;
  assert.deepEqual(moved.indices, [4, 5]);
  assert.deepEqual(
    moved.mark.rows!.map((q) => q.cells.join("")),
    ["(가)(나)", "BC", "CA", "DC", "AB", "BD"],
  );
  assert.deepEqual(
    moveChoices(m, [1, 2], 3)!.mark.rows!.map((q) => q.cells.join("")),
    ["(가)(나)", "BD", "AB", "BC", "CA", "DC"],
  );
  assert.equal(moveChoices(m, [0], 2), undefined);
  assert.equal(moveChoices(m, [1], 1), undefined);
  const g = cellGrid(m);
  const merged = mergeCells(m, [g.view(1, 0), g.view(2, 0)]);
  assert.throws(() => moveChoices(merged, [3], 1), /병합/);
});
test("distinct answer completion respects entered values and finds an alternative for a constrained row", () => {
  const m = sample();
  const a = pasteTableRange(m, cellGrid(m).view(1, 0), "A\t\n\tB\nC\tB\nB\tA\nB\tC");
  // A,B would consume the only option for the second row, so fill A,C here.
  const b = completeChoices(a, ["A", "B", "C"]);
  assert.deepEqual(
    b.rows!.slice(1, 3).map((r) => r.cells),
    [
      ["A", "C"],
      ["A", "B"],
    ],
  );
  assert.equal(a.rows![1].cells[1], "");
  assert.deepEqual(choiceIssues(b), []);
  const duplicate = pasteTableRange(b, cellGrid(b).view(1, 0), "A\tB");
  assert.deepEqual(
    choiceIssues(duplicate).map((q) => q.row),
    [2],
  );
  assert.match(choiceIssues(duplicate)[0].message, /①/);
  const g = cellGrid(m);
  const empty = clearCells(
    m,
    g.cells.filter((c) => c.row !== 0),
  );
  assert.throws(() => completeChoices(empty, ["A", "B"]), /부족/);
  assert.equal(choiceIssues(empty).length, 5);
  const named = completeChoices(empty, ["전주", "창원", "안동"]);
  assert.deepEqual(choiceIssues(named), []);
  assert.deepEqual(named.rows![0], m.rows![0]);
});
test("an editable trip notebook renders with its numbered 5-option table and four native map labels", async () => {
  const f = JSON.parse(readFileSync("examples/reference/2023-JUN-hangukji-Q04-F01.figure.json", "utf8"));
  assert.equal(f.marks.find((q: {type: string}) => q.type === "koreaMap").regions.length, 4);
  const q = f.marks.find((m: TableMark) => m.choices);
  assert.deepEqual(choiceIssues(q), []);
  const text = await renderSVG(compileFigure(assertFigureSchema(f)));
  assert.match(text, /⑤/);
  assert.doesNotMatch(text, /<image|NaN/);
  assert.ok(relatedPresets("가와 나로 5지선다 조합표를 만들어 줘").includes("choiceGrid"));
});
