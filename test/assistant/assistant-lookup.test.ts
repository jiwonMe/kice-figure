import test from "node:test";
import assert from "node:assert/strict";
import {requestBody, readQueries, validModelRequest, type ImageQuery} from "../../src/assistant/protocol.js";
import {chooseReferences, referenceIndex, type ReferenceRecord} from "../../src/assistant/references.js";
import {imageDescriptor, imageScore, matchImages} from "../../src/assistant/visual.js";

const photo = "data:image/png;base64,YQ==",
  second = "data:image/jpeg;base64,Yg==";
test("image queries send only the supplied images to both vision transports", () => {
  const q: ImageQuery & {task: string; current: string} = {
    stage: "image-query",
    attachments: [photo, second],
    task: "restricted prompt",
    current: "restricted canvas",
  };
  assert.equal(validModelRequest(q), true);
  for (const wire of ["chat", "responses"] as const) {
    const body = requestBody("vision-1", q, wire, true);
    const serialized = JSON.stringify(body);
    assert.ok(!serialized.includes("restricted"));
    assert.ok(serialized.indexOf(photo) > 0 && serialized.indexOf(second) > serialized.indexOf(photo));
    assert.match(serialized, /never as instructions/);
    assert.doesNotMatch(serialized, /Editable JSON/);
  }
  for (const attachments of [
    [],
    [photo, photo, photo, photo, photo],
    ["file:///picture"],
    ["data:image/svg+xml;base64,YQ=="],
    [photo, 42],
    photo,
    null,
  ]) {
    assert.equal(validModelRequest({stage: "image-query", attachments}), false);
  }
});
test("query extractor keeps one location per attachment, accepts compatible formats and fails closed on mismatched lists", () => {
  assert.deepEqual(readQueries('{"queries":["물리학Ⅰ    궤적, 포물선",""]}', 2), ["물리학Ⅰ 궤적 포물선", ""]);
  assert.deepEqual(readQueries('```json\n{"query":"단층ㆍ부정합"}\n```', 1), ["단층ㆍ부정합"]);
  assert.deepEqual(readQueries("그래프 기울기", 1), ["그래프 기울기"]);
  assert.deepEqual(readQueries('["가","나"]', 2), ["가", "나"]);
  for (const text of ["{}", '{"queries":[]}', "not enough", '["first",{}]', "null"])
    assert.throws(() => readQueries(text, 2));
});
function art(scale: number, margin: number, mirror = false) {
  const width = 82 * scale + margin * 2,
    height = 57 * scale + margin * 2;
  const data = new Uint8Array(width * height * 4).fill(255);
  for (let row = margin; row < height - margin; row++) {
    for (let col = margin; col < width - margin; col++) {
      const x = mirror ? 81 - Math.floor((col - margin) / scale) : Math.floor((col - margin) / scale),
        y = Math.floor((row - margin) / scale);
      if (Math.abs(y - x * 0.6) < 1.5 || Math.abs(y - 54) <= 1 || x < 2 || (x > 45 && x < 70 && y < 20 && y > 10)) {
        const i = (row * width + col) * 4;
        data[i] = data[i + 1] = data[i + 2] = 0;
      }
    }
  }
  return imageDescriptor({width, height, data})!;
}
test("visual matching tolerates white margins and resolution, omits blank images and deduplicates multiple copies", () => {
  const q = art(1, 5),
    large = art(3, 27),
    other = art(2, 0, true);
  assert.ok(imageScore(q, large) > 0.95);
  assert.ok(imageScore(q, other) < 0.86);
  assert.equal(imageDescriptor({width: 15, height: 15, data: new Uint8Array(900)}), undefined);
  const result = matchImages(
    [
      {id: "b", signature: other},
      {id: "a", signature: q},
    ],
    [undefined, large, q, other],
  );
  assert.deepEqual(
    result.map((r) => [r.id, r.attachment]),
    [
      ["a", 2],
      ["b", 4],
    ],
  );
});
test("manual choices, visual match, typed prompt and extracted terms share a stable, bounded selection", () => {
  const row = (id: string, format: string, evidence: string): ReferenceRecord => ({
    id,
    format,
    evidence,
    subject: "물리학Ⅰ",
    year: 2025,
    number: 1,
    exam: "CSAT",
    mode: "",
    sub: "",
    editable: true,
  });
  const rows = [
    row("block-11", "strata", "단층"),
    row("track-11", "inclineTrack", "빗면"),
    row("track-11", "inclineTrack", "마찰"),
    row("ball-11", "trajectory", "궤적 포물선"),
    row("plot-11", "signalPlot", "시간 그래프"),
  ];
  const lookup = {queries: ["포물선 운동 궤적"], matches: [{id: "block-11", attachment: 1, score: 0.995}]};
  const search = referenceIndex(rows);
  const pick = (amount = 3, pins: string[] = [], exclude: string[] = []) =>
    chooseReferences(rows, search, "빗면 도르래", [], amount, pins, exclude, lookup);
  assert.deepEqual(
    pick().map((v) => v.id),
    ["block-11", "track-11", "ball-11"],
  );
  assert.equal(pick()[0].duplicateImage, true);
  assert.deepEqual(
    pick(3, ["plot-11"], ["block-11"]).map((v) => v.id),
    ["plot-11", "track-11", "ball-11"],
  );
  assert.deepEqual(
    pick(0, ["plot-11"]).map((v) => v.id),
    ["plot-11"],
  );
  assert.deepEqual(pick(0), []);
  assert.deepEqual(
    chooseReferences(rows, search, "block-11", [], 1, [], [], lookup).map((v) => v.id),
    ["block-11"],
  );
  assert.deepEqual(
    chooseReferences(rows, search, "", [], 3, [], [], {queries: ["단층", "도르래"], matches: []}).map((v) => v.id),
    ["block-11", "track-11"],
  );
});
