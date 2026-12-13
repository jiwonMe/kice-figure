import assert from "node:assert/strict";
import test from "node:test";
import {assetMatches} from "../../src/workspace/asset-search.js";

test("quick insert ranks short aliases above incidental syllables, retaining groups and user-entered token order independence", () => {
  const items = {
    drawingGuide: ["화살표·치수와 각도", null, "선 길이"],
    table: ["자료표", null, "표 table"],
    crossTable: ["교차표", null, "대각선 머리글 table"],
    rect: ["사각형", null, "네모 사각"],
  } as const;
  const sections: [string, (keyof typeof items)[]][] = [
    ["기본", ["drawingGuide", "rect"]],
    ["차트", ["crossTable", "table"]],
  ];
  function keys(q: string, g = "") {
    return assetMatches(q, g, sections, items).flatMap((e) => e.kinds);
  }
  assert.deepEqual(keys(""), ["drawingGuide", "rect", "crossTable", "table"]);
  assert.equal(keys("표")[0], "table");
  assert.equal(keys("TABLE")[0], "table");
  assert.equal(keys("사 각 형")[0], "rect");
  assert.deepEqual(keys("머리글 교차표"), ["crossTable"]);
  assert.deepEqual(keys("표", "기본"), ["drawingGuide"]);
  assert.deepEqual(keys("누락"), []);
});
