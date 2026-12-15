import assert from "node:assert/strict";
import test from "node:test";
import {categoryTableText, isCategoryTable, readCategoryTable} from "../../src/maps/categories/table.js";
import {rowsOf} from "../../src/maps/map-edit.js";
import {mapPlaces} from "../../src/maps/map-places.js";
import {usedCategories} from "../../src/maps/categories/key.js";
import type {KoreaMapMark} from "../../src/maps/korea-map.js";
import type {WorldMapMark} from "../../src/maps/world-types.js";

const paper = {x: 0, y: 0, width: 420, height: 250, fontSize: 18};
const world: WorldMapMark = {...paper, type: "worldMap", centralMeridian: 150, equator: 136, scale: 1.2};
const base: KoreaMapMark = {
  ...paper,
  type: "koreaMap",
  level: "province",
  regions: [
    {id: "11", value: 12, fill: "#f5f5f5", label: "A", dx: 3},
    {id: "28", label: "B"},
  ],
};
test("Category sheets accept named CSV/TSV columns, retain source data, and clear only membership", () => {
  const raw = '\uFEFF지명,분류,기호,색상\n서울,"인구, 증가",,#fcc\n경기,"인구, 증가",㉠,\n인천,유지,,#444';
  assert(isCategoryTable(raw));
  assert(!isCategoryTable("지역\t값\t기호\n서울\t1\tA"));
  const data = readCategoryTable(base, raw);
  assert.deepEqual(data.errors, []);
  assert.equal(data.added, 2);
  assert.equal(data.entries.get("11")?.group?.fill, "#ffcccc");
  assert.equal(data.entries.get("11")?.group, data.entries.get("41")?.group);
  assert.equal(rowsOf(data.map).find((r) => r.id === "41")?.label, "㉠");
  assert.deepEqual(rowsOf(data.map)[0], {...base.regions![0], category: "g1"});
  const saved = categoryTableText(data.map);
  const pasted = readCategoryTable(base, saved);
  assert.deepEqual(pasted.errors, []);
  assert.deepEqual(pasted.map.categories, data.map.categories);
  const clear = readCategoryTable(data.map, "서울\t-");
  assert.deepEqual(rowsOf(clear.map)[0], base.regions![0]);
  assert.equal(rowsOf(clear.map)[1].category, "g2");
  assert.equal(base.regions![0].category, undefined);
});
test("Merging an existing category preserves its colours unless explicitly changed", () => {
  const layer = readCategoryTable(base, "서울\t상\t#000\n경기\t하\t#eee").map;
  const raw = "인천,상,#eee";
  const kept = readCategoryTable(layer, raw);
  assert.deepEqual(kept.conflicts, ["상"]);
  assert.equal(kept.added, 0);
  assert.equal(kept.entries.get("28")?.group?.fill, "#000000");
  const changed = readCategoryTable(layer, raw, {replaceColors: true});
  assert.equal(changed.map.categories?.groups[0].fill, "#eeeeee");
  assert.equal(layer.categories?.groups[0].fill, "#000000");
});
test("Ambiguity, duplicates and conflicting or invalid colours block the entire operation", () => {
  for (const raw of [
    "서울,a,#efe\n경기,a,#abc",
    "인천,공원,#777\n28,공원,#777",
    "서울,농업,인식불가",
    "제주,",
    "지명,분류,메모\n서울,A,부도심",
  ]) {
    const data = readCategoryTable(base, raw);
    assert(data.errors.length);
    assert.equal(data.map, base);
  }
  const dup = readCategoryTable({...base, level: "city"}, "고성군,어업");
  assert.match(dup.errors[0], /코드/);
  assert.equal(readCategoryTable({...base, level: "city"}, "시도,시군,분류\n강원,고성군,어업").entries.size, 1);
});
test("State and country columns disambiguate mixed national sheets. Filtered rows stay untouched", () => {
  const m: WorldMapMark = {
    ...world,
    divisions: {country: "world", countries: ["410", "840", "392"], regions: [{id: "CA-QC", value: 4}]},
  };
  const raw = "국가,주·도,그룹,색\n미국,California,해안,#abc\n일본,JP-13,해안,#abc\n대한민국,KR-11,내륙,#def";
  const data = readCategoryTable(m, raw);
  assert.deepEqual(data.errors, []);
  assert.deepEqual([...data.entries.keys()], ["US-CA", "JP-13", "KR-11"]);
  assert.deepEqual(rowsOf(data.map)[0], {id: "CA-QC", value: 4});
  assert(readCategoryTable(m, "국가,주·도,그룹\n일본,US-CA,대도시").errors.length);
  assert.equal(readCategoryTable(m, categoryTableText(data.map)).entries.size, 3);
  assert.equal(readCategoryTable(world, "국가,분류\n36,대륙").entries.get("036")?.id, "036");
});
test("A large world table needs one row per actual subdivision and stable category IDs", () => {
  const m: WorldMapMark = {...world, divisions: {country: "world"}};
  const ids = mapPlaces(m).map((p) => p.id);
  const data = readCategoryTable(m, ids.map((id, i) => id + "\t" + (i % 3)).join("\n"), {palette: "texture"});
  assert.deepEqual(data.errors.slice(0, 2), []);
  assert.equal(data.entries.size, 4515);
  assert.equal(data.added, 3);
  assert.equal(rowsOf(data.map).length, 4515);
  assert.equal(data.map.categories?.groups[1].pattern?.kind, "hatch");
  assert.equal(readCategoryTable(m, Array(5001).fill("US-CA,x").join("\n")).map, m);
});
test("Country keys use the rendered outline when globally subdivided and isolated", () => {
  const countries = [
    {id: "840", category: "g1"},
    {id: "392", category: "g2"},
  ];
  assert.deepEqual(
    [...usedCategories({...world, countries, divisions: {country: "world", countries: ["840"], isolate: true}})],
    ["g1"],
  );
  assert.equal(usedCategories({...world, countries, divisions: {country: "840", isolate: true}}).size, 0);
});
