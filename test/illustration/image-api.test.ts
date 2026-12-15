import {readFileSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {compileFigureInput} from "../../src/compile.js";
import {renderSVG} from "../../src/index.js";
import {illustrationPrompt} from "../../src/illustration/art-prompt.js";
import {
  imageRequest,
  nanoBanana,
  readIllustration,
  type IllustrationRequest,
} from "../../src/illustration/image-api.js";
const cart = JSON.parse(readFileSync("examples/illustrations/cart.figure.json", "utf8"));
const [first, second] = cart.marks;
const reference: string = first.url;
const job: IllustrationRequest = {
  model: nanoBanana,
  wire: "openrouter",
  ratio: "3:2",
  resolution: "1K",
  prompt: illustrationPrompt("추가 있는 역학 수레", "apparatus", false),
};
test("Nano Banana 3 uses the OpenRouter Images API for both generation and edits", async () => {
  const q = imageRequest(job);
  assert.equal(q.path, "/images");
  assert.deepEqual(q.json, {
    model: "google/gemini-nano-banana-3",
    response_format: "b64_json",
    aspect_ratio: "3:2",
    resolution: "1K",
    n: 1,
    prompt: job.prompt,
  });
  assert.match(job.prompt, /unlabeled monochrome/);
  const edit = imageRequest({...job, reference, prompt: illustrationPrompt("추 두 개", "apparatus", true)});
  assert.equal(edit.path, "/images");
  assert.ok(edit.json && "input_references" in edit.json);
  assert.deepEqual(edit.json.input_references, [{type: "image_url", image_url: {url: reference}}]);
  assert.match(edit.json!.prompt, /attached image/);
  assert.equal(readIllustration({data: [{b64_json: reference.split(",")[1]}]}), reference);
  assert.ok(second.url !== reference);
  const result = await renderSVG(compileFigureInput(cart));
  assert.equal(result.match(/<image /g)?.length, 2);
  assert.equal(result.match(/<text /g)?.length, 12);
});
test("OpenAI Image models use a JSON generation body or a multipart source edit without sending the API key as data", async () => {
  const options: IllustrationRequest = {...job, model: "gpt-image-2.5-flare", wire: "images", owner: "anon"};
  const plain = imageRequest(options);
  assert.equal(plain.path, "/images/generations");
  assert.ok(plain.json && "size" in plain.json);
  assert.equal(plain.json.size, "1536x1024");
  assert.equal(plain.json?.safety_identifier, "anon");
  const edit = imageRequest({...options, reference});
  assert.equal(edit.path, "/images/edits");
  const file = edit.form!.get("image") as File;
  assert.equal(file.type, "image/jpeg");
  assert.equal(edit.form!.get("safety_identifier"), "anon");
  assert.equal(Buffer.from(await file.arrayBuffer()).toString("base64"), reference.split(",")[1]);
});
test("chat-compatible providers use image modalities, and only inline pixels are accepted", () => {
  const chat = imageRequest({...job, wire: "chat", reference});
  assert.equal(chat.path, "/chat/completions");
  assert.ok(chat.json && "modalities" in chat.json);
  assert.deepEqual(chat.json.modalities, ["image", "text"]);
  assert.equal(chat.json?.image_config?.image_size, "1K");
  assert.equal(readIllustration({choices: [{message: {images: [{image_url: {url: reference}}]}}]}), reference);
  assert.throws(() => imageRequest({...job, reference: "https://example.org/x.png"}));
  for (const url of ["https://example.net/temporary.png", "file:foo", "data:image/svg+xml;base64,PHN2Zz4=", "", 42])
    assert.throws(() => readIllustration({data: [{url}]}));
  assert.throws(() => readIllustration({error: {message: "body"}}), /이미지 결과/);
  assert.throws(() => illustrationPrompt("  ", "nature", false));
});
test("territorial illustrations keep a fictional coastline and leave every caption editable",()=>{
 const map=illustrationPrompt("환핀대전 유머 이미지", "exam",true);
 for(const clue of ["offshore islands","fictional","blue Finland","red Korea","social media","Do not draw any text"])assert(map.includes(clue));
 const imaginary=illustrationPrompt("가상 대륙을 둘로 나눈 세력도","territory",false);
 assert(imaginary.includes("shared frontier"));
 assert(!imaginary.includes("Korea ("));
 const real=illustrationPrompt("서아시아 역사 지도","territory",true);
 assert(!real.includes("fictional"));
 assert(!illustrationPrompt("수레","action",true).includes("coast"));
});
