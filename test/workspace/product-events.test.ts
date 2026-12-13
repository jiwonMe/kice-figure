import test from "node:test";
import assert from "node:assert/strict";
import {
  aiMedium,
  elementType,
  elapsedGroup,
  eventValues,
  products,
  subjectArea,
  usageGroup,
} from "../../src/workspace/product-events.js";

test("product events have at most two bounded dimensions and no raw text or numeric identifiers", () => {
  for (const [name, dimensions] of Object.entries(products)) {
    assert.match(name, /^[A-Za-z ]{1,64}$/);
    assert.ok(Object.keys(dimensions).length <= 2);
    for (const [field, values] of Object.entries(dimensions)) {
      assert.match(field, /^[a-z]+$/);
      assert.ok(values.length > 0);
      for (const value of values) assert.match(value, /^[a-zA-Z0-9_-]{1,63}$/);
    }
  }
  const privateValues = {
    document: "private-name",
    password: "fixture",
    query: "private-text",
    image: "data:image/png,secret",
    task: "비공개",
  };
  assert.deepEqual(eventValues("First Edit", {source: "file", elapsed: "under_10s", ...privateValues}), {
    source: "file",
    elapsed: "under_10s",
  });
  for (const source of ["arbitrary", "__proto__", 33, null, privateValues, ["file"]]) {
    assert.equal(eventValues("Document Open", {source}), undefined);
  }
  assert.equal(eventValues("AI Result", {channel: "chatgpt", outcome: "A request contained a prompt"}), undefined);
  assert.equal(eventValues("Document Open", Object.create({source: "blank"})), undefined);
  assert.equal(eventValues("nonexistent" as any, privateValues), undefined);
  assert.deepEqual(eventValues("Illustration API", {wire: "images", result: "created", ...privateValues}), {
    wire: "images",
    result: "created",
  });
  assert.equal(eventValues("Illustration API", {wire: "https://host.invalid/v1", result: "error"}), undefined);
  assert.equal(elementType("bitmapPlate"), "bitmapPlate");
  assert.equal(elementType("secret"), "other");
  assert.equal(elementType("koreaMap"), "koreaMap");
  assert.equal(elementType("rule"), "basic");
});
test("token and time buckets keep boundaries and subjects coarse", () => {
  assert.deepEqual([0, 9999, 10000, 29999, 30000, 120000, 300000].map(elapsedGroup), [
    "under_10s",
    "under_10s",
    "10s_30s",
    "10s_30s",
    "30s_2m",
    "2m_5m",
    "over_5m",
  ]);
  assert.deepEqual(usageGroup(4000, 1), {tokens: "4k_12k", passes: "one"});
  assert.deepEqual(usageGroup(39072, 4), {tokens: "over_32k", passes: "three-plus"});
  assert.deepEqual(usageGroup(0, 0), {tokens: "none", passes: "none"});
  assert.equal(subjectArea("한국지리"), "korean-geo");
  assert.equal(subjectArea("세계지리"), "world-geo");
  assert.equal(subjectArea("custom user input"), "other");
  assert.equal(aiMedium(true, true), "image-focus");
});
