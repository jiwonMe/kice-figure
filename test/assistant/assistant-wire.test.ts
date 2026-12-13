import assert from "node:assert/strict";
import test from "node:test";
import {requestBody, validRequest, type FigureRequest} from "../../src/assistant/protocol.js";
import {readCompletion, parseModels} from "../../src/assistant/wire.js";

const image = "data:image/png;base64,YQ==";
const sample: FigureRequest = {
  stage: "compose",
  task: "지층 단면을 그려줘",
  image,
  current: "{}",
  scope: "전체",
  guidance: "",
  examples: [{id: "1", image, title: "예시", spec: "{}"}],
  feedback: "",
  review: 1,
};
test("both provider formats get the current render first; ChatGPT receives only supported inference parameters", () => {
  const a = requestBody("vision", sample, "responses", true);
  assert.deepEqual(Object.keys(a).sort(), ["input", "instructions", "model", "store", "stream"]);
  assert.equal(a.store, false);
  assert.match(a.instructions!, /기본 도형으로 그리는 것은 최후/);
  assert.match(a.instructions!, /strata · 지층/);
  assert.match(a.instructions!, /opticalBench/);
  assert.equal(a.stream, true);
  assert.deepEqual(a.input![0].content[1], {type: "input_image", image_url: image});
  const b = requestBody("vision", sample, "chat", false);
  assert.equal(b.messages![1].role, "user");
  assert.match(JSON.stringify(b.messages![1]), /image_url/);
  assert(!validRequest({...sample, image: "https://example.com"}));
  assert(!validRequest({...sample, stage: "other"}));
  assert.deepEqual(
    parseModels(
      {
        models: [
          {slug: "a", display_name: "A", visibility: "list"},
          {slug: "b", visibility: "hide"},
        ],
      },
      true,
    ),
    [{id: "a", label: "A"}],
  );
});
function stream(...packets: unknown[]) {
  const body = packets.map((p) => "data: " + (typeof p === "string" ? p : JSON.stringify(p)) + "\r\n\r\n").join("");
  return new Response(
    new ReadableStream({
      start(c) {
        for (const n of new TextEncoder().encode(body)) c.enqueue(new Uint8Array([n]));
        c.close();
      },
    }),
    {headers: {"Content-Type": "text/event-stream"}},
  );
}
test("progress decodes split UTF-8, ignores unrelated events, and waits for response.completed", async () => {
  const delta = {type: "response.output_text.delta", delta: "한글"};
  const last = {type: "response.completed", response: {usage: {input_tokens: 48, output_tokens: 7}}};
  const progress: number[] = [];
  const reply = await readCompletion(
    stream({type: "response.reasoning.delta", delta: "skip"}, delta, last),
    "responses",
    (n) => progress.push(n),
    true,
  );
  assert.deepEqual(reply, {text: "한글", input: 48, output: 7});
  assert.deepEqual(progress, [2]);
  await assert.rejects(readCompletion(stream(delta), "responses", undefined, true), /끊겼/);
  await assert.rejects(
    readCompletion(
      stream(delta, {type: "response.failed", response: {error: {code: "usage_limit_reached"}}}),
      "responses",
      undefined,
      true,
    ),
    /한도/,
  );
  await assert.rejects(readCompletion(Response.json({output_text: "early"}), "responses", undefined, true), /끊겼/);
});
test("compatible servers can send complete JSON or streaming chat results", async () => {
  const frame = (content: string) => ({choices: [{delta: {content}}]});
  assert.equal((await readCompletion(stream(frame("부"), frame("정합"), "[DONE]"), "chat")).text, "부정합");
  assert.equal((await readCompletion(Response.json({choices: [{message: {content: "라벨"}}]}), "chat")).text, "라벨");
  await assert.rejects(readCompletion(stream(frame("응답")), "chat"), /끊겼/);
  await assert.rejects(
    readCompletion(Response.json({error: {message: "never echo this"}}, {status: 401}), "chat"),
    (e) => e instanceof Error && /인증/.test(e.message) && !e.message.includes("never echo"),
  );
});

test("uploaded images remain ordered between the canvas and retrieved examples", () => {
  const a = "data:image/png;base64,Yg==",
    b = "data:image/jpeg;base64,Yw==";
  const entry = {...sample, attachments: [a, b]};
  const chat = requestBody("model", entry, "chat", true).messages![1].content as Array<{image_url?: {url: string}}>;
  assert.deepEqual(
    chat.flatMap((p) => p.image_url?.url ?? []),
    [image, a, b, image],
  );
  const response = requestBody("model", entry, "responses", true).input![0].content;
  assert.deepEqual(
    response.flatMap((p) => ("image_url" in p ? (p.image_url ?? []) : [])),
    [image, a, b, image],
  );
  assert.ok(!validRequest({...sample, attachments: ["https://example.invalid/picture.png"]}));
  assert.ok(!validRequest({...sample, attachments: [a, b, a, b, a]}));
});

test("the selected region is marked as reference, not a replacement for edit scope or the clean artboard", () => {
  const focus = {info: '{"path":"/marks/3"}', image: "data:image/png;base64,Yg=="};
  const request = requestBody("vision", {...sample, focus}, "responses", true);
  const parts = request.input![0].content;
  assert.equal(parts[1].image_url, sample.image);
  assert.match(JSON.stringify(parts[2]), /Original canvas selection/);
  assert.ok(JSON.stringify(parts).includes(focus.image));
  assert.equal(validRequest({...sample, focus: {...focus, image: "file://image"}}), false);
});

test("simple edits and reviews omit the insertion catalog, preserve the native policy, and keep guidance last", () => {
  const commands = "Use /marks/5/label/text";
  const normal = requestBody("vision", {...sample, blank: true}, "responses", true);
  for (const opts of [
    {stage: "review" as const},
    {task: "제목만 고쳐줘"},
    {scope: "Only edit within these layers: /marks/5"},
  ]) {
    const body = requestBody("vision", {...sample, blank: false, guidance: commands, ...opts}, "responses", true);
    assert.ok(body.instructions!.includes("기본 도형으로 그리는 것은 최후"));
    assert.ok(!body.instructions!.includes("PRESET IDS"));
    assert.ok(!body.instructions!.includes("opticalBench"));
    assert.ok(body.instructions!.length + 700 < normal.instructions!.length);
    const parts = body.input![0].content;
    assert.ok(JSON.stringify(parts.at(-2)).includes(commands));
  }
});
