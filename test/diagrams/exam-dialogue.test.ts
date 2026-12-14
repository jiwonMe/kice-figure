import test from "node:test";
import assert from "node:assert/strict";
import {compileFigureInput} from "../../src/compile.js";
import {renderSVG, type FigureSpec} from "../../src/index.js";
import {textAlignmentMode, type TextSources} from "../../src/print/text-source.js";
import {
  makeExamDialogue,
  makeReadingPassage,
  dialogueSheet,
  addTurn,
  moveTurn,
  removeExamDialoguePart,
  makeSlot,
} from "../../src/diagrams/exam-dialogue-edit.js";
import {dialogueLayout} from "../../src/diagrams/exam-dialogue-layout.js";
import {dialogueAround} from "../../src/workspace/dialogue-group.js";
import {node} from "../../src/workspace/figure-path.js";
import {editLayers} from "../../src/workspace/layer-selection.js";
import type {ExamDialogueMark} from "../../src/diagrams/exam-dialogue-types.js";

test("reading paragraphs keep the first indent outside the text and use one editable column", () => {
  const m = makeReadingPassage(320, 180);
  const sheet = dialogueSheet(m, ["marks", 0]);
  assert.deepEqual(sheet.headers, ["문단"]);
  const edited = sheet.write({row: 0, col: 0}, [
    ["첫 문단\n이어서 쓰는 줄"],
    ["둘째 문단"],
    ["셋째 문단"],
  ])[0][1] as ExamDialogueMark;
  assert.deepEqual(edited.turns[2], {text: "셋째 문단"});
  assert.throws(() => sheet.write({row: 1, col: 0}, [["단서", "남는 열"]]), /한 열/);
  assert(!addTurn(edited).turns.at(-1)!.speaker);
  for (const side of ["left", "right"] as const) {
    const {blocks, px, slot} = dialogueLayout({...edited, slot: makeSlot(edited, side)});
    const [line, next] = blocks[0].rows;
    assert.equal(line.x - next.x, edited.firstIndent);
    assert.equal(line.available + edited.firstIndent!, next.available);
    assert.equal(line.x, px + edited.firstIndent! + (side === "left" ? slot!.width + slot!.gap : 0));
  }
  const mixed = {...edited, turns: [{speaker: "교사", text: "질문"}, ...edited.turns]};
  const {blocks, px, indent} = dialogueLayout(mixed);
  assert.equal(blocks[0].rows[0].x, px + indent);
  assert.equal(blocks[1].rows[0].x, px + edited.firstIndent!);
});
test("a speaker occupies one hanging column and each line uses the space remaining beside the illustration", () => {
  const m = makeExamDialogue(320, 180);
  m.turns = [
    {
      speaker: "교사",
      text: "대전 지역과 기온이 다른 [[(가)]] 지점을 살펴봅시다.\n" + "높고 낮은 지역을 찾습니다. ".repeat(5),
    },
    {text: "주어진 자료를 바탕으로 비교하시오."},
  ];
  for (const side of ["left", "right"] as const) {
    const next = {...m, slot: makeSlot(m, side)};
    const {blocks, slot, width, px, indent, height} = dialogueLayout(next);
    const first = blocks[0].rows[0],
      last = blocks[0].rows.at(-1)!;
    assert(slot);
    assert.equal(first.x, px + indent + (side === "left" ? slot.width + slot.gap : 0));
    assert.equal(last.x, px + indent);
    assert(first.available < last.available);
    assert.equal(blocks[1].rows[0].x, px);
    assert(blocks[0].rows.every((r) => r.x + r.width <= width - px + 1e-7));
    assert.equal(blocks[0].rows.flatMap((q) => q.runs).filter((r) => r.blank).length, 1);
    assert(height > slot.height);
    const narrow = dialogueLayout({...next, width: width * 0.71});
    assert(narrow.height > height);
  }
});
test("blank spacing, highlighted fragments and repeated speakers retain editable source paths", async () => {
  const m = makeExamDialogue(320, 170);
  m.turns = [
    {speaker: "갑", text: "__첫 단서__는 [[(가)]]입니다."},
    {speaker: "갑", text: "다음은 [[(나)]]입니다."},
  ];
  const a = dialogueLayout(m),
    b = dialogueLayout({...m, blankGap: 6});
  assert.equal(b.blocks[0].y, a.blocks[0].y);
  assert.equal(b.blocks[1].y - a.blocks[1].y, 6);
  const labels: TextSources = new Map();
  const spec = compileFigureInput({figureVersion: 1, page: {width: 640, height: 340}, marks: [m]}, undefined, labels);
  const path = [...labels.values()];
  for (const i of [0, 1]) {
    const head = "marks/0/turns/" + i + "/";
    assert(path.some((q) => q.join("/") === head + "speaker"));
    assert(path.filter((q) => q.join("/") === head + "text" && textAlignmentMode(q) === "block").length >= 2);
  }
  const svg = await renderSVG(spec);
  assert.doesNotMatch(svg, /NaN|Infinity|\[\[|__/);
  assert.match(svg, /SM JMyungJo/);
});
test("the two-column sheet appends speaker and body pairs, supports unnamed paragraphs and never removes the last row", () => {
  const m = makeExamDialogue(320, 180);
  const sheet = dialogueSheet(m, ["marks", 0]);
  const next = sheet.write({col: 0, row: 1}, [
    ["A", "한 줄\n두 줄"],
    ["", "해설"],
  ])[0][1] as ExamDialogueMark;
  assert.deepEqual(next.turns.slice(1), [
    {speaker: "A", text: "한 줄\n두 줄"},
    {speaker: "", text: "해설"},
  ]);
  assert.throws(() => sheet.write({col: 1, row: 1}, [["A", "B"]]), /두 열/);
  const swapped = moveTurn(next, 2, 0);
  assert.equal(swapped.turns[0].text, "해설");
  const copy = addTurn(swapped, 0, swapped.turns[1]);
  assert.notEqual(copy.turns[0], copy.turns[2]);
  const single = {...m, turns: [m.turns[0]]};
  assert.equal(removeExamDialoguePart(single, "turn:0"), single);
  assert.equal(m.turns.length, 2);
});
test("grouping uses measured bounds and parent translations and leaves the underlying map editable", () => {
  const doc: FigureSpec = {
    figureVersion: 1,
    page: {width: 660, height: 353},
    marks: [
      {
        type: "group",
        encode: {update: {x: {value: 37}, y: {value: 21}}},
        marks: [{type: "koreaMap", x: 8, y: 6, width: 221, height: 260, level: "province"}],
      },
    ],
  };
  const box = {x: 43, y: 25, w: 225, h: 264};
  const measured = new Map([["0.0", box]]);
  assert(!dialogueAround(doc, ["0.0"], new Set(["0.0"]), measured));
  const result = dialogueAround(doc, ["0.0"], new Set(), measured)!()!;
  const d = node(result.doc, result.ids[0]) as ExamDialogueMark;
  assert.equal(d.type, "examDialogue");
  const l = dialogueLayout(d);
  assert.equal(l.slot!.side, "left");
  assert.equal(d.x + l.slot!.x, box.x - 37);
  assert.equal(d.y + l.slot!.y, box.y - 21);
  assert.equal(l.slot!.width, box.w);
  assert.equal(l.slot!.height, box.h);
  assert.deepEqual(node(result.doc, "0.0.1"), node(doc, "0.0"));
  const unwrapped = editLayers(result.doc, ["0.0"], result.hidden, "ungroup")!;
  assert.equal(node(unwrapped.doc, "0.1").type, "koreaMap");
  assert.equal(node(doc, "0.0").x, 8);
});
