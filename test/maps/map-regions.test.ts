import test from "node:test";
import assert from "node:assert/strict";
import { compileFigure, renderSVG, type KoreaMapMark, type WorldMapMark } from "../../src/index.js";
import { koreaPaths, provinces, districts } from "../../src/maps/korea-map.js";
import { regionFill, validateRegions } from "../../src/maps/map-regions.js";
const korea: KoreaMapMark = { type: "koreaMap", x: 0, y: 0, width: 480, height: 420, level: "province" };
const classes = { breaks: [0, 10], colors: ["#eeeeee", "#cccccc", "#333333"], legend: { x: 2, y: 2 } };
const compile = (mark: KoreaMapMark | WorldMapMark) =>
  compileFigure({ figureVersion: 1, page: { width: 480, height: 420 }, marks: [mark] });
test("Korean maps fit all 17 provinces and 252 districts, including single-province views", () => {
  assert.equal(provinces.length, 17);
  assert.equal(districts.length, 252);
  const ids = new Set<string>();
  for (const { id } of provinces) {
    const all = koreaPaths({ ...korea, province: id, level: "district" });
    assert.ok(all.length);
    for (const r of all) {
      ids.add(r.id);
      assert.ok(r.id.startsWith(id));
      assert.match(r.d, /^M/);
      assert.doesNotMatch(r.d, /NaN|Infinity/);
      assert.ok(r.x > 0 && r.y > 0 && r.x < 480 && r.y < 420);
    }
  }
  assert.equal(ids.size, 252);
  const islands = koreaPaths({ ...korea, level: "district", province: "47" }).find((r) => r.id === "47940");
  assert.ok(islands && islands.d.split("M").length - 1 >= 5, "retain the offshore island rings of Ulleung-gun");
  assert.equal(koreaPaths(korea).length, 17);
  assert.equal(koreaPaths({ ...korea, level: "district", province: "51" }).length, 18);
});
test("Korean view cache survives alternating maps and ignores styling and placement", () => {
  const nationwide = koreaPaths(korea);
  const district = koreaPaths({ ...korea, level: "district" });
  assert.notEqual(district, nationwide);
  assert.equal(koreaPaths({ ...korea, x: 10, strokeWidth: 2 }), nationwide);
  assert.notEqual(koreaPaths({ ...korea, width: 150 }), nationwide);
});

test("missing observations, zero, boundaries, and explicit overrides are distinct", () => {
  assert.equal(regionFill({ id: "11" }, classes), undefined);
  assert.deepEqual(
    [-1, 0, 9, 10].map((value) => regionFill({ id: "11", value }, classes)),
    ["#eeeeee", "#cccccc", "#cccccc", "#333333"],
  );
  assert.equal(regionFill({ id: "11", value: 0, fill: "red" }, classes), "red");
  assert.throws(() => validateRegions([], [], { ...classes, breaks: [1, 1] }), /increasing/);
  assert.throws(() => validateRegions([], [], { ...classes, colors: ["white"] }), /colors/);
  assert.throws(() => compile({ ...korea, regions: [{ id: "11" }, { id: "11" }] }), /Duplicate/);
  assert.throws(() => compile({ ...korea, regions: [{ id: "11110" }] }), /Unknown/);
  assert.throws(() => compile({ ...korea, province: "99" }), /Unknown/);
  assert.throws(() => compile({ ...korea, regions: [{ id: "11", value: 0 }] }), /requires classes/);
});
test("both map types emit region labels, fills and legends; Korean SVG retains attribution", async () => {
  const marks: [KoreaMapMark, WorldMapMark] = [
    { ...korea, classes, regions: [{ id: "51", value: 10, label: "A" }] },
    {
      type: "worldMap",
      x: 0,
      y: 0,
      width: 480,
      height: 420,
      scale: 4,
      centralMeridian: 10,
      equator: 200,
      classes,
      countries: [{ id: "566", value: 10, label: "A" }],
    },
  ];
  for (const m of marks) {
    const svg = await renderSVG(compile(m));
    assert.match(svg, />A</);
    assert.match(svg, /미만/);
    assert.ok(svg.split("#333333").length >= 3);
    if (m.type === "koreaMap") assert.match(svg, /SGIS.*admdongkor/);
  }
});
