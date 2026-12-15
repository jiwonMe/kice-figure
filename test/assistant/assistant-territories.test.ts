import test from "node:test";
import assert from "node:assert/strict";
import {finnoKoreanMap, finnoKoreanSource} from "../../src/maps/finno-korean.js";
import type {WorldMapMark} from "../../src/maps/world-types.js";
import {renderSVG, compileFigure, type FigureSpec} from "../../src/index.js";
import {zonePath} from "../../src/maps/zones/path.js";
import {mapProjection} from "../../src/maps/world-projection.js";
import {applyResult, parseResult} from "../../src/assistant/patch.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {mapSearchQuery} from "../../src/assistant/world-context.js";
import {zoneRequest} from "../../src/assistant/zone-context.js";
import {
  hyperwarGuide,
  hyperwarId,
  isHyperwar,
  imaginary,
  territoryRequest,
  territoryPrompt,
} from "../../src/assistant/territories.js";

test("alternate history preserves the premise without sending a fictional example for real maps", () => {
  for (const s of ["제1차 환핀대전", "환·핀 대전 유머 이미지", "first Finno-Korean Hyperwar"]) {
    assert(isHyperwar(s));
    assert(relatedPresets(s).includes("finnoKoreanMap"));
    assert(territoryRequest(s));
    assert(mapSearchQuery(s).includes("유라시아"));
    assert.match(territoryPrompt(s, true), /social UI/);
    assert.match(territoryPrompt(s, true), /fictional date/);
  }
  for (const s of [
    "가상의 두 나라가 나오는 세계관 지도",
    "동로마 제국 세력권",
    "대체역사 영토 지도",
    "유머로 만든 지도",
  ]) {
    assert(territoryRequest(s));
    assert(!isHyperwar(s));
    assert.match(territoryPrompt(s, true), /clipped to land/);
  }
  for (const s of [
    "한국 지도에서 서울과 경기 사이 경계 색상 변경",
    "세계지도에서 한국과 핀란드 색칠",
    "구역별 음영이 있는 세계지도",
    "가상 실험에서 전압계 추가",
  ]) {
    assert(!zoneRequest(s));
    assert(!imaginary(s));
    assert.equal(territoryPrompt(s, false), "");
  }
});
test("the printable original and scaled editable map retain two independent regions and the same shared frontier", async () => {
  const m = finnoKoreanMap(330, 176, 1);
  assert.ok(m.x > 0 && m.y > 0 && m.borders === false && !m.countries?.length);
  assert.deepEqual(
    m.pins?.map((p) => p.label),
    ["핀란드 제국", "한국 제국"],
  );
  assert.ok(m.zones?.length === 2 && m.zones.every((z) => z.clip === "land" && z.strokeWidth));
  const doc = finnoKoreanSource();
  const original = doc.marks![0] as WorldMapMark;
  const a = mapProjection(m),
    b = mapProjection(original);
  for (const [i, z] of m.zones.entries()) {
    assert.deepEqual(z.vertices, original.zones![i].vertices);
    assert.ok(zonePath(m, z));
    for (const point of z.vertices) {
      const v: [number, number] = [point.lon, point.lat];
      assert(Math.abs(a(v)![0] / m.width - b(v)![0] / original.width) < 1e-5);
    }
  }
  m.zones[0].fill = "#aaaaaa";
  assert.notEqual(m.zones[0].fill, original.zones![0].fill);
  const svg = await renderSVG(compileFigure(doc));
  const labels = svg.replace(/<[^>]*>/g, "");
  assert.match(labels, /제1차 환핀대전/);
  assert.match(labels, /가상 설정/);
  assert.doesNotMatch(svg, /<image|\bNaN\b/);
});
test("the suggested base is a legal blank-page operation and never replaces an existing sheet", () => {
  const blank: FigureSpec = {figureVersion: 1, page: {width: 660, height: 353}, marks: []};
  const sample = finnoKoreanSource();
  const source = new Map([[hyperwarId, sample]]);
  const line = hyperwarGuide()
    .split("\n")
    .find((s) => s.startsWith("환핀대전 → "))!;
  const reply = parseResult(line.split(" → ")[1]);
  const result = applyResult(blank, reply, {}, source);
  assert.deepEqual(result.doc, sample);
  assert.throws(() => applyResult(result.doc, reply, {}, source), /기존 도판/);
  assert.throws(() => applyResult(blank, reply, {selected: ["0"]}, source), /기존 도판/);
});
