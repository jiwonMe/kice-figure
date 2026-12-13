import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {applyResult, parseResult} from "../../src/assistant/patch.js";
import {compileFigure, renderSVG, type FigureSpec} from "../../src/index.js";

const blank: FigureSpec = {figureVersion: 1, page: {width: 420, height: 235}, marks: []};
const proposal = (data: unknown) => parseResult(JSON.stringify(data));
const change = (path: string, value: unknown, op = "replace") => ({op, path, value});
const simple = {
  marks: [
    {type: "rule", x: 22, y: 166, x2: 387, y2: 166},
    {type: "rect", x: 60, y: 100, width: 48, height: 66, fill: "#e5e5e5"},
    {type: "text", x: 84, y: 126, text: "A"},
    {type: "circle", x: 242, y: 143, radius: 23},
    {type: "arrow", x: 268, y: 139, x2: 355, y2: 139, label: "v"},
  ],
};
test("AI drafts expand to ordinary editable text, vectors and arrows", async () => {
  const first = applyResult(blank, proposal({figure: simple}));
  assert.deepEqual(
    first.doc.marks?.map((m) => m.type),
    ["rule", "rect", "text", "symbol", "drawingGuide"],
  );
  const svg = await renderSVG(compileFigure(first.doc));
  assert.doesNotMatch(svg, /NaN|undefined|<image/);
  assert.match(svg, />A</);
  const next = applyResult(first.doc, proposal([change("/marks/2/encode/update/text/value", "B")]), {selected: ["2"]});
  assert.match(await renderSVG(compileFigure(next.doc)), />B</);
  assert.notDeepEqual(next.doc, first.doc);
  assert.equal(blank.marks?.length, 0);
});
test("the engine reuses a retrieved example without asking the model to repeat its full geometry", async () => {
  const id = "2025-CSAT-earth1-Q16-F01";
  const saved = JSON.parse(readFileSync("examples/reference/" + id + ".figure.json", "utf8"));
  const p = proposal({base: id, patch: [change("/marks/0/intrusions/1/label/text", "새 암맥")]});
  const next = applyResult(blank, p, {}, new Map([[id, saved]]));
  assert.equal(saved.marks[0].intrusions[1].label.text, "B");
  assert.match(await renderSVG(compileFigure(next.doc)), /새 암맥/);
  assert.throws(() => applyResult(blank, p), /참고 목록/);
  assert.throws(() => applyResult(saved, p), /기존 도판/);
});
test("a rejected operation cannot leave a partial edit, replace the current file, or change protected layers", () => {
  const d = applyResult(blank, proposal({figure: simple})).doc;
  d.marks![0].locked = true;
  const prior = structuredClone(d);
  const edits = (p: string, v: unknown) => proposal([change("/marks/1/encode/update/x/value", 23), change(p, v)]);
  assert.throws(() => applyResult(d, edits("/marks/0/encode/update/x/value", 10)), /잠겼/);
  assert.throws(
    () => applyResult(d, edits("/marks/3/encode/update/size/value", 1), {hidden: new Set(["3"])}),
    /숨겨진/,
  );
  assert.throws(() => applyResult(d, edits("/marks/2/encode/update/x/value", 100), {selected: ["1"]}), /선택/);
  assert.throws(() => applyResult(d, proposal({figure: simple})), /patch/);
  assert.throws(() => applyResult(d, edits("/marks/999/encode", {})), /항목/);
  assert.throws(() => applyResult(d, proposal([change("/marks/-", {type: "strata"}, "add")])));
  assert.throws(() => applyResult(d, edits("/marks/2/encode/update/text", {signal: "x"})), /변경/);
  assert.deepEqual(d, prior);
});
test("unknown operations and external content cannot become a proposed figure", () => {
  assert.equal(parseResult('```json\n{"done":true,"patch":[]}\n```').done, true);
  for (const bad of ["not json", '{"done":false}', "[]", '[{"op":"publish","path":"/marks/0"}]'])
    assert.throws(() => parseResult(bad));
  for (const invalid of [
    change("/marks/-", {type: "image"}, "add"),
    change("/marks/-", {type: "text", text: "data:image/png;base64,abcd"}, "add"),
    change("/marks/-", {type: "rect", encode: {update: {width: {signal: "abc"}}}}, "add"),
    change("/marks/-", {type: "text", href: "https://example.org"}, "add"),
    change("/page/__proto__", "x", "add"),
    change("/page/width", 1e10),
  ])
    assert.throws(() => applyResult(blank, proposal([invalid])));
});

test("a registered preset inserts one native element and can be adjusted by following operations", () => {
  const make = (key: string, at?: {x: number; y: number}) =>
    key === "fraction" ? {type: "fraction", ...at, numerator: "가", denominator: "나"} : undefined;
  const build = (preset: object) =>
    applyResult(
      blank,
      proposal([change("/marks/-", preset, "add"), change("/marks/0/numerator", "물체의 질량")]),
      {},
      new Map(),
      make,
    );
  assert.deepEqual(build({preset: "fraction", at: {x: 31, y: 72}, set: {denominator: "부피"}}).doc.marks, [
    {type: "fraction", x: 31, y: 72, numerator: "물체의 질량", denominator: "부피"},
  ]);
  assert.throws(() => build({preset: "absent"}), /등록된/);
  assert.throws(() => build({preset: "fraction", set: {type: "text"}}), /set/);
  assert.throws(() => build({preset: "fraction", at: {x: "abc", y: 1}}), /위치/);
});

test("local formatting cleanup preserves scientific text and rejects incomplete or multiple answers", () => {
  const sample = `결과\n\`\`\`json\n{ // one complete operation
 "patch":{ "op":"add","path":["marks","-"],"value":{"type":"text","x":.5,"y":50,"text":"a,] [ } // *b* 2π"},},
 }\n\`\`\``;
  const doc = applyResult(blank, parseResult(sample)).doc;
  assert.equal((doc.marks?.[0] as any).encode.update.text.value, "a,] [ } // *b* 2π");
  for (const bad of [
    '{"patch":[{"op":"remove","path":"/marks/0"}',
    '{} {"done":true}',
    '```json\n{"done":true}\n```\n{"patch":[]}',
    "explanation only",
  ])
    assert.throws(() => parseResult(bad));
});
test("schema hints normalize offset labels and numeric literals without losing data or accepting unknown keys", () => {
  const track = {
    type: "trajectory",
    x: "10",
    y: 160,
    arcs: [{id: "t", start: {x: 20, y: 0}, end: {x: 240, y: 0}, rise: "52"}],
    points: [{arc: "t", at: "0.5", label: "P"}],
  };
  const {doc} = applyResult(blank, proposal({marks: [track]}));
  const mark = doc.marks![0] as any;
  assert.deepEqual(mark.points[0].label, {text: "P"});
  assert.equal(mark.points[0].at, 0.5);
  assert.equal(mark.x, 10);
  assert.equal(track.x, "10");
  mark.points[0].label.dx = 12;
  const {doc: next, changes} = applyResult(
    doc,
    proposal({op: "replace", path: "marks[0].points[0].label", value: "Q"}),
  );
  assert.deepEqual((next.marks![0] as any).points[0].label, {text: "Q", dx: 12});
  assert.equal(changes[0].path, "/marks/0/points/0/label/text");
  assert.throws(() => applyResult(blank, proposal({marks: [{...track, absent: 1}]})), /absent/);
  assert.throws(() => applyResult(doc, proposal({op: "replace", path: "marks[1].text", value: "x"})));
  assert.throws(() => applyResult(doc, proposal({op: "add", path: "$.marks[0].__proto__.flag", value: true})));
});
test("existing Vega shorthand resolves only literal channels and still observes edit scope", () => {
  const {doc} = applyResult(blank, proposal({figure: simple}));
  const edit = proposal({patch: {op: "replace", path: "marks[2].text", value: "속력"}});
  const draft = applyResult(doc, edit, {selected: ["2"]});
  assert.equal(draft.changes[0].path, "/marks/2/encode/update/text/value");
  assert.equal((draft.doc.marks![2] as any).encode.update.text.value, "속력");
  assert.throws(() => applyResult(doc, edit, {selected: ["1"]}), /선택/);
  assert.throws(() => applyResult(doc, edit, {hidden: new Set(["2"])}), /숨겨진/);
});
