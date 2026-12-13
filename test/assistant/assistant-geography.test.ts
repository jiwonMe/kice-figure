import assert from "node:assert/strict";
import test from "node:test";
import {mapGuidance, mapTerms} from "../../src/assistant/geography.js";
import {applyResult, parseResult} from "../../src/assistant/patch.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {referenceIndex} from "../../src/assistant/references.js";
import {koreaMap, type KoreaMapMark} from "../../src/maps/korea-map.js";
import {worldMap, type WorldMapMark} from "../../src/maps/world-map.js";
import type {FigureSpec} from "../../src/types.js";

const blank: FigureSpec = {figureVersion: 1, page: {width: 660, height: 353}, marks: []};
const frame = {x: 0, y: 0, width: 410, height: 236};
const create = (type: string) =>
  type === "koreaMap"
    ? {...frame, type, level: "province", regions: []}
    : {...frame, type, centralMeridian: 150, scale: 1.12, equator: 136, pins: []};
function inserted(task: string) {
  const geography = mapGuidance(task, blank, {}, create)!;
  const lines = operationGuide({doc: blank, scope: {}, task, create, geography, presets: [geography.type]}).split("\n");
  const step = lines.find((l) => l.startsWith(geography.type + " → "))!;
  return applyResult(blank, parseResult(step.split(" → ")[1]), {}, new Map(), create).doc.marks![0];
}
test("geography suggestions compile in the same order as the prompt and respect the chosen administrative level", () => {
  const m = inserted("충청권 시군 지도에 청주시, 대전, 충주를 (가)부터 표시해 줘") as KoreaMapMark;
  assert.equal(m.type, "koreaMap");
  assert.equal(m.level, "city");
  assert.deepEqual(m.provinces, ["30", "36", "43", "44"]);
  assert.deepEqual(
    m.regions?.map((r) => [r.id, r.label]),
    [
      ["43110", "(가)"],
      ["30", "(나)"],
      ["43130", "(다)"],
    ],
  );
  assert.doesNotThrow(() => koreaMap(m));
  assert.match(mapTerms([m]), /충청권.*청주시/);
  assert.equal((inserted("용인시 수지구에 음영을 넣은 지도") as KoreaMapMark).regions?.[0].id, "41465");
  const multi = inserted("경기 광주시와 강원도 고성군을 지도에 표시") as KoreaMapMark;
  assert.deepEqual(
    multi.regions?.map((v) => v.id),
    ["41610", "51820"],
  );
  assert.deepEqual((inserted("수도권과 경남을 지도에 표시") as KoreaMapMark).provinces, ["11", "28", "41", "48"]);
  const amb = mapGuidance("시군 지도에 고성군 표시", blank, {}, create)!;
  assert.match(amb.hint, /동명/);
  assert.match(amb.hint, /강원 고성군/);
  assert.match(amb.hint, /경남 고성군/);
  assert.equal(amb.set?.regions, undefined);
});
test("world maps preserve leading zeroes, select a projection window and reject ungrounded inference", () => {
  const m = inserted("동남아시아 지도에 브루나이, 타이, 인도네시아를 회색으로") as WorldMapMark;
  assert.equal(m.type, "worldMap");
  assert.equal(m.centralMeridian, 110);
  assert.deepEqual(
    m.countries?.map((r) => r.id),
    ["096", "764", "360"],
  );
  assert.doesNotThrow(() => worldMap(m));
  const asia = inserted("세계지도 동아시아 한국, 중국, 일본 기호 표시") as WorldMapMark;
  assert.deepEqual(
    asia.countries?.map((c) => c.id),
    ["410", "156", "392"],
  );
  assert.equal(mapGuidance("대전된 두 물체", blank, {}, create), undefined);
  assert.equal(mapGuidance("한국지리 인구 피라미드", blank, {}, create), undefined);
});
test("existing map guidance is bound to selected layers and current region row indices", () => {
  const world = inserted("세계지도에 터키를 표시") as WorldMapMark;
  const local = inserted("수도권 지도에 서울을 표시") as KoreaMapMark;
  const doc = {...blank, marks: [world, local]};
  const hints = mapGuidance("기호 위치를 바꿔 줘", doc, {selected: ["1"]}, create, true)!;
  assert.equal(hints.type, "koreaMap");
  assert.equal(hints.set, undefined);
  assert.match(hints.hint, /\/marks\/1\/regions/);
  assert.doesNotMatch(hints.hint, /792|튀르키예|\/marks\/0/);
  assert.equal(mapGuidance("지도", doc, {selected: ["0"], hidden: new Set(["0"])}, create, true), undefined);
});
test("an explicit social subject and number beat generic geography and distractors", () => {
  const r = {
    subject: "한국지리",
    id: "a",
    number: 11,
    exam: "JUN",
    year: 2027,
    mode: "지도",
    sub: "공간",
    formats: ["geographic"],
    editable: true,
    evidence: "수도권",
  };
  const search = referenceIndex([
    r,
    {...r, id: "b", subject: "세계지리", terms: "중국 인구"},
    {...r, id: "c", subject: "동아시아사"},
  ]);
  assert.equal(search("2027학년도 6월 세계지리 11번")[0].item.id, "b");
  assert.equal(search("2027학년도 6월 한국지리 11번")[0].reason, "지정한 기출");
  assert.equal(search("2027학년도 6월 동아시아사 11번")[0].item.id, "c");
});
