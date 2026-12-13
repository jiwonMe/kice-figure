import assert from "node:assert/strict";
import test from "node:test";
import {Ajv} from "ajv";
import {applyResult, parseResult} from "../../src/assistant/patch.js";
import {renamePaths} from "../../src/assistant/guide.js";
import {outputMode} from "../../src/assistant/output.js";
import {validRequest, requestBody, type FigureRequest} from "../../src/assistant/protocol.js";
import {checkResponse} from "../../src/assistant/wire.js";
const image = "data:image/png;base64,YQ==";
const r: FigureRequest = {
  task: "라벨을 A에서 D로 바꿔줘",
  stage: "compose",
  blank: false,
  scope: "Entire artboard",
  current: "{}",
  image,
  examples: [],
  guidance: "",
  feedback: "",
  review: 0,
};
const doc = applyResult(
  {figureVersion: 1, page: {width: 280, height: 150}, marks: []},
  parseResult(
    JSON.stringify({marks: ["A", "B", "C", "D"].map((text, i) => ({type: "text", x: 20, y: 20 + i * 25, text}))}),
  ),
).doc;
doc.marks![3].locked = true;
test("auto mode only enables recognized first-party model families on the official service", () => {
  assert.equal(outputMode("gpt-4.1-mini", "auto", true), "structured");
  assert.equal(outputMode("gpt-5.4", "auto", true), "structured");
  assert.equal(outputMode("gpt-4o-2024-05-13", "auto", true), "json");
  assert.equal(outputMode("gpt-5.4", "auto", false), "text");
  assert.equal(outputMode("external", "auto", true), "text");
  assert.equal(outputMode("external", "structured", false), "structured");
  assert.equal(outputMode("gpt-4o-realtime", "auto", true), "text");
  assert.equal(outputMode("gpt-5", "text", true), "text");
});
test("constrain string replacement only when the complete request is a label rename", () => {
  const p = "/marks/0/encode/update/text/value";
  const scope = {selected: ["0", "1", "3"], hidden: new Set(["1"])};
  assert.deepEqual(renamePaths(doc, r.task, scope), [p]);
  assert.equal(renamePaths(doc, "라벨을 고치고 아래에 분수 추가", scope), undefined);
  assert.equal(renamePaths(doc, "텍스트의 글꼴 변경", scope), undefined);
  assert.equal(renamePaths(doc, "그래프를 그려 줘", scope), undefined);
  assert.equal(renamePaths(doc, "라벨 색 변경", scope), undefined);
  assert.equal(renamePaths(doc, "이름 바꿔줘", {selected: ["3"]}), undefined);
  for (const labelPaths of [[p, p], [], ["/page"], ["/marks/0/transform"], ["arbitrary"], ["a".repeat(500)]]) {
    assert.equal(validRequest({...r, labelPaths}), false);
  }
  assert.equal(validRequest({...r, labelPaths: [p], stage: "review"}), false);
  const data = {...r, labelPaths: [p]};
  assert.equal(validRequest(data), true);
  const resp = requestBody("model", data, "responses", true, "structured");
  const chat = requestBody("model", data, "chat", false, "structured");
  const format = resp.text!.format;
  if (format.type !== "json_schema") throw Error();
  const other = chat.response_format!;
  if (other.type !== "json_schema") throw Error();
  assert.equal(format.name, "figure_labels");
  assert.equal(format.strict, true);
  assert.deepEqual(format.schema, other.json_schema.schema);
  const ok = new Ajv().compile(format.schema);
  const answer = (path: string, value: unknown, op = "replace") => ({
    patch: [{op, path, value}],
    summary: "A를 D로 고쳤습니다.",
    done: true,
  });
  assert.ok(ok(answer(p, "D")));
  assert.ok(!ok(answer(p, 5)));
  assert.ok(!ok(answer(p, "D", "add")));
  assert.ok(!ok(answer("/marks/1/encode/update/text/value", "D")));
  assert.ok(!ok({...answer(p, "D"), extra: true}));
  assert.ok(ok({patch: [], summary: "변경 없음", done: true}));
  const result = applyResult(doc, parseResult(JSON.stringify(answer(p, "D"))), scope);
  assert.equal(result.changes.length, 1);
  assert.equal(result.changes[0].path, p);
});
test("image lookup cardinality, general JSON, and prompt-only requests stay distinct on both protocols", () => {
  const lookup = requestBody(
    "model",
    {stage: "image-query", attachments: [image, image]},
    "responses",
    false,
    "structured",
  );
  const fmt = lookup.text!.format;
  if (fmt.type !== "json_schema") throw Error();
  const check = new Ajv().compile(fmt.schema);
  assert.ok(check({queries: ["지층", ""]}));
  assert.ok(!check({queries: ["지층"]}));
  assert.ok(!check({queries: ["지층", "", "새"]}));
  for (const mode of ["json", "structured"] as const) {
    assert.deepEqual(requestBody("vision", r, "responses", true, mode).text, {format: {type: "json_object"}});
    assert.deepEqual(requestBody("vision", r, "chat", true, mode).response_format, {type: "json_object"});
  }
  assert.ok(!("text" in requestBody("model", r, "responses", true, "text")));
  assert.ok(!("response_format" in requestBody("model", r, "chat", true, "text")));
});
test("server format rejection recommends a manual setting change without echoing provider text", async () => {
  const res = new Response(
    JSON.stringify({error: {code: "unsupported_value", param: "text.format", message: "sensitive details"}}),
    {status: 400},
  );
  await assert.rejects(
    checkResponse(res),
    (e) => e instanceof Error && e.message.includes("프롬프트만 사용") && !e.message.includes("sensitive"),
  );
});
