import assert from "node:assert/strict";
import test from "node:test";
import {compileFigureInput} from "../../src/compile.js";
import {renderSVG} from "../../src/index.js";
import type {TextSources} from "../../src/print/text-source.js";
import type {KoreaMapMark} from "../../src/maps/korea-map.js";
import {rowsOf} from "../../src/maps/map-edit.js";
import {changeLevel} from "../../src/maps/korea-edit.js";
import {legendForMap} from "../../src/maps/map-key.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {categoryFont, categoryKey, categoryMarks} from "../../src/maps/categories/key.js";
import {placeCategoryKey} from "../../src/maps/categories/placement.js";
import {
  collectCategories,
  editCategory,
  editRegionStyle,
  paintRegions,
  removeCategory,
  reorderCategory,
} from "../../src/maps/categories/edit.js";
import {resolveCategory, checkCategoryIds} from "../../src/maps/categories/model.js";
import {applyPalette, defaultCategories} from "../../src/maps/categories/palette.js";
import {insidePaintOutline} from "../../src/maps/categories/shapes.js";

const m: KoreaMapMark = {type: "koreaMap", x: 0, y: 0, width: 320, height: 315, fontSize: 16, level: "province"};
const base = defaultCategories(m);
const set = applyPalette(m, base, "texture");
test("link, restyle, detach and erase categories keep data and independent annotations intact", () => {
  const row = {id: "11", label: "A", value: 12, fill: "#efefef"};
  const a = paintRegions({...m, regions: [row]}, set, ["11", "28", "28"], "g2");
  assert.equal(rowsOf(a).length, 2);
  assert.equal(paintRegions(a, set, ["11"], "g2"), a);
  assert.equal(paintRegions(a, set, ["11"], "unknown"), a);
  const before = rowsOf(a)[0];
  const changed = editCategory(set, "g2", {text: "도시", fill: "#abc123"});
  const updated = resolveCategory(before, changed);
  assert.equal(updated.fill, "#abc123");
  assert.equal(updated.pattern?.kind, "hatch");
  assert.equal(before.fill, row.fill);
  assert.equal(editRegionStyle(a, before, {label: "B"}).category, "g2");
  const single = editRegionStyle(a, before, {fill: "#bbbbbb"});
  assert.equal(single.category, undefined);
  assert.equal(single.pattern?.kind, "hatch");
  assert.equal(single.value, 12);
  assert.deepEqual(rowsOf(paintRegions(a, set, ["11", "28"])), [row]);
  assert.deepEqual(rowsOf(removeCategory(a, "g2")), [row]);
  assert.throws(() => resolveCategory(before, {groups: []}), /정의되지/);
  assert.throws(() => checkCategoryIds({groups: [...set.groups, set.groups[0]]}), /중복/);
});

test("palette merge, ordering and reclassification cover districts and retain the original fills", () => {
  const a = collectCategories({
    ...m,
    regions: [
      {id: "11", fill: "#ababab"},
      {id: "41", fill: "#ABABAB"},
      {id: "28", value: 5},
    ],
  });
  assert.equal(a.categories?.groups.length, 1);
  assert.deepEqual(
    rowsOf(a).map((r) => r.category),
    ["g1", "g1", undefined],
  );
  const b = paintRegions(
    {...m, districtView: {province: "11", x: 1, y: 20, width: 120, height: 118}},
    set,
    ["11"],
    "g2",
    ["11110", "11200"],
  );
  const c = removeCategory(b, "g2", "g1");
  assert(c.type === "koreaMap");
  assert.equal(c.districtView!.regions!.length, 2);
  assert(c.districtView!.regions!.every((r) => r.category === "g1"));
  assert.equal(c.regions![0].category, "g1");
  const d = changeLevel({...m, regions: c.regions, categories: c.categories}, "district");
  assert(d.map.regions!.length > 10);
  assert.deepEqual(d.conflicts, []);
  assert.deepEqual(changeLevel(d.map, "province").map.regions, c.regions);
  const e = reorderCategory(set, "g3", 0);
  assert.deepEqual(
    e.groups.map((g) => g.id),
    ["g3", "g1", "g2", "g4"],
  );
  assert.equal(set.groups[0].id, "g1");
  assert.deepEqual(
    applyPalette(m, set, "contrast").groups.map((g) => g.pattern),
    [undefined, undefined, undefined, undefined],
  );
});

test("category key follows the used rows and exposes title, caption, and remainder as editable source paths", async () => {
  const a = paintRegions(m, set, ["11", "28"], "g2");
  assert.equal(categoryKey(a), undefined);
  const legend = {...placeCategoryKey(a, set, []), title: "지역 유형", other: {text: "기타"}};
  const b = {...a, categories: {...set, legend}};
  const key = categoryKey(b)!;
  assert.deepEqual(
    key.key.entries.map((q) => q.text),
    ["(나)", "기타"],
  );
  assert.equal(key.key.entries[0].pattern?.kind, "hatch");
  assert(key.box.x >= 0 && key.box.x + key.box.width <= b.width);
  assert.equal(categoryMarks(b).length, 1);
  const enlarged = scaleMap(b, 2);
  assert.equal(categoryFont(enlarged), categoryFont(b) * 2);
  assert.equal(categoryKey(enlarged)!.box.x, key.box.x * 2);
  assert.equal(enlarged.categories.groups[1].pattern!.spacing, +(set.groups[1].pattern!.spacing! * 2).toFixed(6));
  assert(legendForMap(b, {width: 600, height: 420}).entries.some((r) => r.text === "(나)"));
  const sources: TextSources = new Map();
  const spec = compileFigureInput({figureVersion: 1, page: {width: 330, height: 330}, marks: [b]}, undefined, sources);
  const paths = new Set([...sources.values()].map((path) => path.join("/")));
  for (const p of ["legend/title", "legend/other/text", "groups/1/text"])
    assert(paths.has("marks/0/categories/" + p), p);
  const svg = await renderSVG(spec);
  assert.match(svg, /지역 유형/);
  assert.doesNotMatch(svg, /NaN|Infinity/);
});

test("paint outlines support reversed bounds, round corners, concavity and segment boundaries", () => {
  const bound = [
    {x: 10, y: 10},
    {x: 0, y: 0},
  ];
  assert(insidePaintOutline("rect", bound, {x: 10, y: 10}));
  assert(!insidePaintOutline("ellipse", bound, {x: 10, y: 10}));
  assert(insidePaintOutline("ellipse", bound, {x: 10, y: 5}));
  const poly = [
    {x: 0, y: 0},
    {x: 12, y: 0},
    {x: 5, y: 5},
    {x: 0, y: 10},
  ];
  assert(insidePaintOutline("polygon", poly, {x: 2, y: 2}));
  assert(!insidePaintOutline("polygon", poly, {x: 8, y: 8}));
  assert(insidePaintOutline("polygon", poly, {x: 5, y: 5}));
  assert(!insidePaintOutline("polygon", bound, {x: 5, y: 5}));
});
test("category key placement can keep the entire frame clear of occupied land", () => {
  const sheet = paintRegions(m, set, ["11", "28"], "g2");
  const room = placeCategoryKey(sheet, set, [], (r) =>
    r.y + r.height > sheet.height * 0.45 || r.x < sheet.width * 0.45 ? 1 : 0,
  );
  const layout = categoryKey({...sheet, categories: {...set, legend: room}})!;
  assert(layout.box.y + layout.box.height <= sheet.height * 0.45);
  assert(layout.box.x >= sheet.width * 0.45);
});
