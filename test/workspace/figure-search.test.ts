import {test} from "node:test";
import assert from "node:assert/strict";
import {libraryIndex, type LibraryRecord} from "../../src/workspace/figure-search.js";

const row: LibraryRecord = {
  id: "2027-CSAT-hangukji-Q11-F01",
  year: 2027,
  exam: "CSAT",
  number: 11,
  placement: "대표",
  subject: "한국지리",
  mode: "지도",
  sub: "국가 식별도",
  evidence: "후보 지역",
  terms: "춘천시",
  editable: true,
};
const physics = {
  ...row,
  id: "2025-JUN-physics1-Q01-F02",
  subject: "물리학Ⅰ",
  year: 2025,
  exam: "JUN",
  number: 1,
  mode: "역학",
  sub: "운동",
  terms: "",
};
test('teacher exam aliases distinguish the two papers from the CSAT', () => {
  const a = {...row, id: '2027-TEACHA-math-Q03-F01', subject: '수학', exam: 'TEACHA', number: 3};
  const b = {...a, id: '2027-TEACHB-math-Q03-F01', exam: 'TEACHB'};
  const find = libraryIndex([row, a, b], () => []);
  assert.deepEqual(find({query: '27중등임용 수학 3번'}), [a, b]);
  assert.deepEqual(find({query: '임용고사 전공B'}), [b]);
  assert.deepEqual(find({exam: 'TEACHA'}), [a]);
});
const other = {...physics, subject: "물리학Ⅱ", id: "2025-JUN-physics2-Q01-F02", editable: false};
const search = libraryIndex(
  [{...row, placement: "부도구", mode: "관계", sub: "예·아니요"}, physics, other, row],
  (r) => (r.mode === "지도" ? ["좌표 지도"] : []),
);
test("indexed exam search accepts shorthand, Korean initials, exact IDs and numbered questions", () => {
  for (const query of ["27수능 한지 11번", "2027학년도 ㅎㄱㅈㄹ 11번", "한국지리11번 춘천", "좌표지도", row.id])
    assert.deepEqual(search({query}), [row], query);
  for (const query of ["2025년 6모 물1 1번", "25 6평 물리학1", "물리학Ⅰ", "물리1 Q01"])
    assert.deepEqual(search({query}), [physics], query);
  assert.deepEqual(search({query: "물리학Ⅱ"}), [other]);
  assert.deepEqual(search({query: "수능 1번"}), []);
  assert.deepEqual(search({query: "물리"}), [physics, other]);
});
test("each panel occurs once with secondary topics searchable and collection order retained", () => {
  assert.deepEqual(search({query: "춘천 예아니요"}), [row]);
  assert.equal(search({mode: "관계"})[0].placement, "부도구");
  assert.deepEqual(search({mode: "관계", sub: "국가 식별도"}), []);
  assert.deepEqual(search({kind: "이미지"}), [other]);
  assert.deepEqual(search({kind: "JSON", only: [other.id, physics.id, row.id]}), [physics, row]);
  assert.deepEqual(search({only: []}), []);
});
