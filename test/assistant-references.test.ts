import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync, readdirSync} from "node:fs";
import {join} from "node:path";
import {figureTerms, referenceIndex, requestedTypes, type ReferenceRecord} from "../src/assistant/references.js";
function library() {
  const file = readdirSync("reference").find((p) => p.normalize() === "목록.js")!;
  const rows: ReferenceRecord[] = JSON.parse(
    readFileSync(join("reference", file), "utf8")
      .replace(/^window\.REFS=/, "")
      .replace(/;\s*$/, ""),
  ).rows;
  const names = new Set(readdirSync("examples/reference"));
  return rows.map((r) => ({...r, editable: names.has(r.id + ".figure.json")}));
}
test("retrieval resolves Korean exam names, course numbers and direct IDs across the real corpus", () => {
  const search = referenceIndex(library());
  for (const [q, id] of [
    ["2026학년도 수능 지구과학Ⅰ 20번 그림", "2026-CSAT-earth1-Q20-F01"],
    ["물리 Ⅱ 2023년 6평 8번", "2023-JUN-physics2-Q08-F01"],
    ["2025 수능 지구과학1 16번", "2025-CSAT-earth1-Q16-F01"],
    ["2023-SEP-EARTH1-Q19-F01", "2023-SEP-earth1-Q19-F01"],
    ["지1 2027학년도 9월 모의평가 20번", "2027-SEP-earth1-Q20-F01"],
  ])
    assert.equal(search(q)[0].item.id, id, q);
  assert.equal(search("2025 수능 지구과학1 16번")[0].reason, "지정한 기출");
});
test("retrieval weights related types, editable examples and evidence without importing images", () => {
  const source = library()[0];
  const a = {...source, id: "a1", evidence: "첫 번째 사면을 이동하는 공", format: "inclineTrack", editable: true};
  const b = {...source, id: "b1", evidence: "두 물체가 포물선 궤적 위에서 충돌", format: "trajectory", editable: true};
  const c = {...a, id: "c1", editable: false};
  const s = referenceIndex([a, b, c]);
  assert.equal(s("도르래와 경사면 위의 상자")[0].item.id, a.id);
  assert.equal(s("최고점을 지나 떨어지는 포물체")[0].item.id, b.id);
  assert.equal(s("움직여줘", 1, ["inclineTrack"])[0].item.id, a.id);
  assert.deepEqual(s("A를 B로 바꿔줘"), []);
  assert(requestedTypes("저항을 병렬로 넣는 회로도").includes("circuit"));
  const terms = figureTerms([
    {type: "strata", name: "주상도", beds: [{title: "석회암"}], encode: {url: "data:image/png;base64,raw"}},
  ]);
  assert(terms.includes("석회암"));
  assert(!terms.includes("base64"));
});
