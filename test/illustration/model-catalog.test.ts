import assert from "node:assert/strict";
import {test} from "node:test";
import {imageFamily, imageRequest, readIllustration, routerBase, nanoBanana} from "../../src/illustration/image-api.js";
import {imageChoices, combineChoices, guessWire, matchChoice} from "../../src/illustration/model-catalog.js";
const base = "https://compatible.example/v1";
test("Recognize image model aliases without rewriting their case, prefix or ID", () => {
  const list = imageChoices(
    {
      data: [
        "nanobanana",
        "Acme/NANO_BANANA-v3",
        nanoBanana,
        {id: "alias:32", display_name: "Nano Banana 2"},
        {id: "x/gemini-3-pro-image-preview"},
        {id: "q/gpt-image-1-mini"},
        {model: "GPT-Image-2.5-sunburst"},
        {name: "chatgpt-image-latest"},
        {id: "image-input", architecture: {input_modalities: ["image", "text"], output_modalities: ["text"]}},
        {id: "read-only", name: "vision image"},
        {id: "gpt-5"},
        {id: "bad id", name: "Nano Banana"},
        42,
        null,
      ],
    },
    base,
  );
  assert.deepEqual(
    list.map((q) => q.id),
    [
      "nanobanana",
      "Acme/NANO_BANANA-v3",
      nanoBanana,
      "alias:32",
      "x/gemini-3-pro-image-preview",
      "q/gpt-image-1-mini",
      "GPT-Image-2.5-sunburst",
      "chatgpt-image-latest",
    ],
  );
  assert.deepEqual(
    list.map((q) => q.family),
    Array(5).fill("banana").concat(Array(3).fill("gpt")),
  );
  assert.ok(list.every((q) => q.wire === "images"));
  assert.equal(imageFamily("gemini-3.1-flash"), "other");
  assert.equal(imageFamily("OpenAI GPT Image 1.5"), "gpt");
  assert.equal(matchChoice(list, "banana", "alias:32")?.id, "alias:32");
  assert.equal(matchChoice(list, "gpt", "alias:32")?.id, "q/gpt-image-1-mini");
  assert.deepEqual(imageChoices({data: "invalid"}, base), []);
});
test("Discovery uses output capabilities and explicit protocols, prioritizing an images-specific catalog", () => {
  const listed = imageChoices(
    {
      models: [
        {id: nanoBanana, architecture: {output_modalities: ["text", "image"]}},
        {id: "GPT-Image-2", supported_endpoints: ["/v1/images/generations", "/v1/chat/completions"]},
        {id: "company-paint", outputModalities: ["image"], endpoints: ["/chat/completions"]},
        {slug: "model-with-custom-id", type: "image-generation"},
        {id: "only-text", output_modalities: ["text"]},
      ],
    },
    base,
  );
  assert.deepEqual(
    listed.map((q) => q.wire),
    ["chat", "images", "chat", "images"],
  );
  const merged = combineChoices(imageChoices([nanoBanana], routerBase, true), listed);
  assert.equal(merged.length, 4);
  assert.equal(guessWire(routerBase, nanoBanana, merged), "openrouter");
  assert.equal(guessWire(base, nanoBanana, listed), "chat");
  assert.equal(guessWire(base, nanoBanana), "images");
  assert.equal(guessWire(base, "company-paint", listed), "chat");
  const r = imageRequest({
    wire: "chat",
    model: "vendor/NanoBanana-v3",
    resolution: "2K",
    ratio: "3:2",
    prompt: "과학 삽화",
  });
  assert.ok(r.json && "image_config" in r.json);
  assert.equal(r.json.image_config?.image_size, "2K");
});
test("Read Gemini inline parts, OpenAI image content and Markdown without following remote links", () => {
  const encoded = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB";
  const url = "data:image/png;base64," + encoded;
  for (const content of [
    [{type: "image_url", image_url: {url}}],
    [{type: "image_url", image_url: url}],
    [{text: "result"}, {inline_data: {data: encoded, mime_type: "image/png"}}],
    [{type: "text", text: "![](" + url + ")"}],
    "![Figure](" + url + ")",
    url,
  ])
    assert.equal(readIllustration({choices: [{message: {content}}]}), url);
  assert.equal(readIllustration({candidates: [{content: {parts: [{inlineData: {data: encoded}}]}}]}), url);
  assert.throws(() => readIllustration({choices: [{message: {content: "![](https://untrusted.invalid/private)"}}]}));
  assert.throws(() => readIllustration({data: [{url: "http://else.invalid/m.png"}]}), /임시 링크/);
  assert.throws(() => readIllustration({choices: [{message: {content: "data:image/svg+xml;base64,AA=="}}]}));
});
