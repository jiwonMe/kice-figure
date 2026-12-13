import test from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {request} from "node:http";
import {type AddressInfo} from "node:net";
import {companion} from "../../scripts/chatgpt/server.js";
import {accountManager} from "../../scripts/chatgpt/account.js";
import {hostedStudio, localStudio} from "../../src/assistant/protocol.js";
test("the local connector only dispatches first-party drawing requests and returns progress and final text", async (t) => {
  const profile = {
    id: "a",
    origin: hostedStudio,
    subject: "id",
    name: "Alice",
    client: "test",
    tokens: {
      access: "test-access",
      idToken: "test-id",
      refresh: "test-refresh",
      expires: Date.now() + 3600000,
      scopes: "chatgpt.tokens.use.direct",
    },
  };
  const state = {host: "test", active: {[hostedStudio]: "a"}, accounts: [profile]};
  const service = await accountManager({read: async () => state, write: async () => {}});
  const calls: string[] = [];
  const server = companion(service, async (u, init) => {
    calls.push(String(u));
    assert.equal(new Headers(init?.headers).get("authorization"), "Bearer test-access");
    if (u === "https://api.openai.com/v1/models") return Response.json({models: [{slug: "x", visibility: "list"}]});
    assert.equal(u, "https://api.openai.com/v1/responses");
    const b = JSON.parse(String(init?.body));
    assert(b.stream && !b.store);
    if (b.text.format.name === "figure_annotations") {
      assert.equal(b.text.format.strict, true);
      assert.equal(b.text.format.schema.properties.notes.maxItems, 4);
      assert.equal(b.input[0].content.length, 2);
      assert.equal(b.input[0].content[1].image_url, "data:image/png;base64,Yw==");
      assert.match(b.instructions, /editable annotations/);
      const data = {type: "response.output_text.delta", delta: JSON.stringify({notes: []})};
      const done = {type: "response.completed", response: {}};
      return new Response([data, done].map((d) => "data: " + JSON.stringify(d) + "\n\n").join(""), {
        headers: {"content-type": "text/event-stream"},
      });
    }
    if (b.instructions.includes("extract short search terms")) {
      assert.equal(b.text.format.name, "figure_search");
      assert.equal(b.text.format.strict, true);
      assert.equal(b.input[0].content.length, 2);
      assert.equal(b.input[0].content[1].image_url, "data:image/png;base64,Yg==");
      const packet = {
        type: "response.completed",
        response: {
          output: [{type: "message", content: [{type: "output_text", text: JSON.stringify({queries: ["포물선"]})}]}],
        },
      };
      return new Response("data: " + JSON.stringify(packet) + "\n\n", {headers: {"content-type": "text/event-stream"}});
    }
    assert.match(b.instructions, /Figure Studio/);
    assert.equal(b.text.format.type, "json_object");
    assert.equal(b.input[0].content[1].type, "input_image");
    assert.deepEqual(
      b.input[0].content
        .filter((p: {type: string}) => p.type === "input_image")
        .map((p: {image_url: string}) => p.image_url),
      ["data:image/png;base64,YQ==", "data:image/png;base64,Yg=="],
    );
    const s = [
      {type: "response.output_text.delta", delta: "완료"},
      {type: "response.completed", response: {usage: {output_tokens: 7}}},
    ];
    return new Response(s.map((v) => "data: " + JSON.stringify(v) + "\n\n").join(""), {
      headers: {"content-type": "text/event-stream"},
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const {port} = server.address() as AddressInfo;
  const post = (path: string, data: unknown, origin = hostedStudio) =>
    new Promise<{status: number; body: string}>((resolve, reject) => {
      const req = request(
        {
          hostname: "127.0.0.1",
          port,
          path,
          method: "POST",
          headers: {
            host: new URL(localStudio).host,
            origin,
            "x-figure-studio": "1",
            "content-type": "application/json",
          },
        },
        (r) => {
          let body = "";
          r.on("data", (d) => (body += d));
          r.on("end", () => resolve({status: r.statusCode!, body}));
        },
      );
      req.on("error", reject);
      req.end(JSON.stringify(data));
    });
  assert.equal((await post("/status", {}, "https://example.org")).status, 403);
  assert.equal((await post("/draw", {account: "a", model: "x", request: {}})).status, 400);
  assert.equal((await post("/models", {account: "a"})).body.trim(), JSON.stringify({models: [{id: "x", label: "x"}]}));
  assert.equal(JSON.parse((await post("/status", {})).body).structured, true);
  assert.equal(
    (
      await post("/draw", {
        account: "a",
        model: "x",
        output: {type: "foreign"},
        request: {stage: "image-query", attachments: ["data:image/png;base64,Yg=="]},
      })
    ).status,
    400,
  );
  const result = await post("/draw", {
    output: "json",
    account: "a",
    model: "x",
    request: {
      stage: "compose",
      task: "막대그래프",
      scope: "전체",
      current: "{}",
      image: "data:image/png;base64,YQ==",
      attachments: ["data:image/png;base64,Yg=="],
      examples: [],
      feedback: "",
      guidance: "",
      review: 0,
    },
  });
  assert.equal(result.status, 200);
  assert.match(result.body, /"characters":2/);
  assert.match(result.body, /"text":"완료"/);
  assert.doesNotMatch(result.body, /test-access/);
  const lookup = await post("/draw", {
    output: "structured",
    account: "a",
    model: "x",
    request: {stage: "image-query", attachments: ["data:image/png;base64,Yg=="]},
  });
  assert.equal(lookup.status, 200);
  assert.match(lookup.body, /포물선/);
  assert.equal(JSON.parse((await post("/status", {})).body).imageNotes, true);
  const proposal = await post("/draw", {
    output: "structured",
    account: "a",
    model: "x",
    request: {stage: "image-notes", image: "data:image/png;base64,Yw==", task: "바퀴에 A", limit: 4, existing: []},
  });
  assert.equal(proposal.status, 200);
  assert.match(proposal.body, /notes/);
  assert.deepEqual(calls, [
    "https://api.openai.com/v1/models",
    "https://api.openai.com/v1/responses",
    "https://api.openai.com/v1/responses",
    "https://api.openai.com/v1/responses",
  ]);
});
