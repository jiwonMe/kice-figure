import assert from "node:assert/strict";
import {test} from "node:test";
import {describe} from "../../src/assistant/engine.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {applyResult, type StepChange} from "../../src/assistant/patch.js";
import {assertFigureSchema} from "../../src/validate.js";
import {requestBody, validModelRequest} from "../../src/assistant/protocol.js";
import {noteRequest, noteSuggestions} from "../../src/illustration/note-draft.js";
import {plateGeometry} from "../../src/illustration/bitmap-geometry.js";
import {fitCallouts} from "../../src/illustration/callout-layout.js";
import type {BitmapPlateMark, PlateNote} from "../../src/illustration/bitmap-types.js";

const m: BitmapPlateMark = {
  type: "bitmapPlate",
  width: 400,
  height: 220,
  x: 20,
  y: 15,
  url: "data:image/png;base64,YQ==",
  name: "개인 파일",
  notes: [
    {kind: "label", x: 0.5, y: 0.5, text: "가", locked: true},
    {kind: "label", x: 0.7, y: 0.5, text: "숨긴 글자", hidden: true},
  ],
};
const page = {width: 440, height: 250};
const image = "data:image/jpeg;base64,Yg==";
test("A note request only contains the thumbnail, visible names and the bounded additive task", () => {
  const r = noteRequest(m, image, "  바퀴에 A를 표시  ");
  assert.deepEqual(r, {stage: "image-notes", task: "바퀴에 A를 표시", image, existing: ["가"], limit: 16});
  assert.ok(validModelRequest(r));
  for (const p of [
    {image: "https://test.invalid/url"},
    {task: ""},
    {task: "a".repeat(1501)},
    {limit: 0},
    {limit: 17},
    {existing: [42]},
    {existing: Array(41).fill("abc")},
  ]) {
    assert.equal(validModelRequest({...r, ...p}), false);
  }
  const q = requestBody("gpt-4.1", r, "chat", true, "structured") as any;
  assert.equal(q.response_format.json_schema.name, "figure_annotations");
  assert.deepEqual(q.response_format.json_schema.schema.properties.notes.items.required, [
    "kind",
    "text",
    "x",
    "y",
    "x2",
    "y2",
  ]);
  assert.equal(q.messages[1].content.length, 2);
  assert.equal(q.messages[1].content[1].image_url.url, image);
  assert.doesNotMatch(JSON.stringify(q), /개인 파일|숨긴 글자|YQ==|marks\//);
});
test("Invalid rows, links, unknown properties and duplicates cannot replace the embedded image or existing ink", () => {
  const row = {kind: "leader", text: "A", x: 460, y: 670, x2: 250, y2: 170, stroke: "red", locked: true};
  const source = structuredClone(m);
  const {notes, skipped} = noteSuggestions(
    m,
    page,
    JSON.stringify({
      notes: [
        row,
        row,
        {kind: "leader", text: "", x: 12, y: 0, x2: 14, y2: 27},
        {kind: "point", x: "0.25", y: ".6"},
        {kind: "patch", op: "remove", path: "/marks/0"},
        {kind: "box", x: 20, y: 60, x2: 20, y2: 80},
        {kind: "label", text: "https://test.invalid", x: 70, y: 31},
        {kind: "label", text: "B", x: -1, y: 2},
        {kind: "line", a: {x: 0.25, y: 0.3}, b: {x: 0.7, y: 0.3}},
      ],
    }),
  );
  assert.equal(notes.length, 3);
  assert.equal(skipped, 6);
  assert.equal(notes[0].kind, "leader");
  assert.ok(!("locked" in notes[0]) && !("stroke" in notes[0]));
  assert.deepEqual(notes[1], {kind: "point", x: 0.25, y: 0.6});
  assert.ok(notes[2].kind === "line" && notes[2].b.y === 0.3);
  assertFigureSchema({figureVersion: 1, page, marks: [{...m, notes: [...m.notes, ...notes]}]});
  assert.deepEqual(m, source);
  assert.throws(() => noteSuggestions(m, page, '{"notes":['));
  assert.throws(() => noteRequest({...m, notes: Array(512).fill(m.notes[0])}, image, "A"));
});
test("Figure AI can target a visible note but cannot expose or overwrite hidden or locked ink", () => {
  const first = {kind: "label", x: 0.27, y: 0.4, text: "A"};
  const doc = assertFigureSchema({
    figureVersion: 1,
    page,
    marks: [{type: "group", marks: [{...m, notes: [first, ...m.notes]}]}],
  });
  const current = describe(doc);
  assert.doesNotMatch(current, /숨긴 글자|base64/);
  assert.match(current, /\[hidden\]/);
  const scope = {selected: ["0.0"]};
  const guide = operationGuide({doc, scope, presets: [], create: () => undefined, task: "라벨 A를 B로 바꿔 줘"});
  assert.match(guide, /normalized/);
  assert.match(guide, /\/marks\/0\/marks\/0\/notes\/0\/text/);
  assert.doesNotMatch(guide, /숨긴 글자|\/notes\/[12]\//);
  const path = "/marks/0/marks/0/notes";
  const edit = (op: StepChange["op"], part: string, value?: unknown) =>
    applyResult(doc, {done: false, summary: "", patch: [{op, path: path + part, value}]}, scope);
  assert.throws(() => edit("replace", "/1/text", "B"), /삽화 주석/);
  assert.throws(() => edit("remove", "/2"), /삽화 주석/);
  assert.throws(() => edit("replace", "", [first]), /삽화 주석/);
  assert.throws(
    () => applyResult(doc, {done: false, summary: "", patch: [{op: "remove", path: "/marks/0"}]}),
    /삽화 주석/,
  );
  const changed = edit("replace", "/0/text", "B");
  assert.match(describe(changed.doc), /"text":"B"/);
  assert.doesNotMatch(describe(edit("remove", "/0").doc), /"text":"A"/);
});
test("Local callout placement avoids existing text, dark ink and clipped captions without moving locked items", () => {
  const pixels = {width: 400, height: 220, data: new Uint8ClampedArray(400 * 220 * 4).fill(255)};
  for (let y = 20; y <= 66; y++)
    for (let x = 35; x < 120; x++) pixels.data.fill(0, 4 * (y * 400 + x), 4 * (y * 400 + x) + 3);
  const todo: PlateNote[] = [
    {kind: "leader", text: "동력", a: {x: 0.2, y: 0.26}, b: {x: 0.2, y: 0.2}},
    {kind: "leader", text: "B", a: {x: 0.7, y: 0.78}, b: {x: 0.5, y: 0.5}},
    {kind: "label", text: "오른쪽 글자", x: 1, y: 0.04},
  ];
  const result = fitCallouts(m, page, todo, pixels, false);
  const labels = result.map((n) => plateGeometry(m, n).label!);
  assert.ok(labels[0].y < 15 || labels[0].y > 71 || labels[0].x < 20 || labels[0].x > 130);
  assert.ok(Math.hypot(labels[1].x - 200, labels[1].y - 110) > 16);
  assert.ok(labels.every((l) => l.x + m.x + l.width / 2 <= page.width && l.y + m.y - l.height / 2 >= 0));
  assert.equal(m.notes.length, 2);
  assert.deepEqual(m.notes[0], {kind: "label", x: 0.5, y: 0.5, text: "가", locked: true});
  assert.ok(result[1].kind === "leader" && result[1].a.y === 0.78);
  const point: PlateNote = {kind: "point", x: 0.2, y: 67 / 220};
  const [snapped] = fitCallouts(m, page, [point], pixels, true);
  assert.ok(snapped.kind === "point" && snapped.y < point.y);
});
