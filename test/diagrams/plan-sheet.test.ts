import assert from "node:assert/strict";
import test from "node:test";
import type {GroupMark} from "vega";
import {assertFigureSchema, compileFigure, renderSVG, type FigureMark, type FigureSpec} from "../../src/index.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {makePlanSheet, planSheet, planSheetBox} from "../../src/diagrams/plan-sheet.js";

const doc = (marks: FigureMark[]): FigureSpec => ({
  figureVersion: 1,
  typography: "kice-print",
  page: {width: 660, height: 420},
  marks,
});
const at = (m: unknown, key: string) =>
  (m as {encode: {update: Record<string, {value: number}>}}).encode.update[key].value;
const named = (g: GroupMark, end: string) => g.marks!.filter((m) => m.name?.endsWith(end));

test("a speech plan is a group of native layers with one leader for each answer number", async () => {
  const g = makePlanSheet(330, 200);
  assert.equal(g.marks![0].type as string, "examPaper");
  assert.equal(named(g, "점선 칸").length, 5);
  assert.equal(named(g, "지시선").length, 5);
  assert.equal(named(g, "내용").length, 5);
  const svg = await renderSVG(compileFigure(assertFigureSchema(doc([g as FigureMark]))));
  assert.doesNotMatch(svg, /NaN|Infinity|<image\b/);
  for (const label of ["도입", "정리", "①", "⑤"]) assert.match(svg, new RegExp(label));
});

test("longer entries grow their own box and the paper without overlapping the next entry", () => {
  const sheet = (text: string) =>
    planSheet({sections: [{heading: "8월 4일", entries: [{text, note: "왜 그럴까?", label: "㉠"}, {text: "기록함.", label: "㉡"}]}], headingFill: "#e2e2e2"});
  const short = sheet("설명을 들음."),
    long = sheet("설명을 듣고 궁금한 점을 적은 다음 친구들과 이야기를 나누며 정리함. ".repeat(3));
  for (const g of [short, long]) {
    const [a, b] = named(g, "점선 칸");
    assert.ok(at(a, "y") + at(a, "height") < at(b, "y"));
    const paper = g.marks![0] as unknown as {height: number};
    assert.ok(at(b, "y") + at(b, "height") < paper.height);
  }
  assert.ok(planSheetBox(long).height > planSheetBox(short).height);
});

test("entries without a label have no leader, and the asset is found from a Korean request", () => {
  const g = planSheet({title: "활동 일지", sections: [{heading: "", entries: [{text: "기록함."}]}]});
  assert.equal(named(g, "지시선").length, 0);
  assert.ok(relatedPresets("발표 계획을 적은 수첩을 만들어 줘").includes("planSheet"));
  assert.ok(relatedPresets("체험 일지 자료").includes("planSheet"));
});
