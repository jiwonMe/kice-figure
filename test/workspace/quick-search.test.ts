import assert from "node:assert/strict";
import test from "node:test";
import {actionHistory, quickIndex} from "../../src/workspace/quick-search.js";

const find = quickIndex([
  {id: "tool:arrow", title: "화살표", section: "작업", aliases: "arrow"},
  {id: "action:open", title: "기출 라이브러리", section: "작업", aliases: "기출 검색"},
  {id: "asset:table", title: "표", section: "에셋", aliases: "table 자료표"},
  {id: "asset:phase", title: "상평형 곡선", section: "에셋", group: "화학", aliases: "증기압 phaseBoundary"},
  {id: "layer:1", title: "증기 압력", section: "레이어", aliases: "상평형"},
]);
test("quick search prioritizes exact names, scoped aliases, Hangul initials and spaced input", () => {
  assert.equal(find("표", "전체", ["tool:arrow"])[0].id, "asset:table");
  assert.equal(find("화학 ㅅㅍㅎ")[0]?.id, "asset:phase");
  assert.equal(find("ㄱㅊㄹ")[0]?.id, "action:open");
  assert.equal(find("상 평형 곡선")[0]?.id, "asset:phase");
  assert.equal(find("PHASE-boundary")[0]?.id, "asset:phase");
  assert.equal(find("증기", "레이어")[0].id, "layer:1");
  assert.deepEqual(find("증기", "탭"), []);
});
test("quick search recents are bounded, deduplicated and restricted to built-in ids", () => {
  const stored = JSON.stringify(["tool:arrow", "tab:private", "layer:1", 17, {}, "action:open", "asset:table"]);
  const hot = actionHistory(stored, "asset:table");
  assert.deepEqual(hot, ["asset:table", "tool:arrow", "action:open"]);
  assert.equal(find("", "전체", hot)[0].id, "asset:table");
  assert.deepEqual(actionHistory("{", "exam:private"), []);
  assert.equal(actionHistory(JSON.stringify(Array.from({length: 20}, (_, i) => "action:item" + i))).length, 6);
});
