import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {koreaLayout, koreaMap, type KoreaMapMark} from "../../src/maps/korea-map.js";
import {provinces, districts} from "../../src/maps/korea-geography.js";
import {provinceNames} from "../../src/maps/map-places.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {
  chooseRivers,
  koreanRivers,
  groupIds,
  majorRivers,
  regionalRivers,
  riverById,
  riverCourses,
  toggleCourse,
  waterwayNames,
} from "../../src/maps/korea-river-index.js";
import {koreaRiverMarks, waterway} from "../../src/maps/korea-water.js";

const map: KoreaMapMark = {type: "koreaMap", level: "district", x: 5, y: 10, width: 300, height: 245, province: "11"};
const over = (m: KoreaMapMark) => koreaRiverMarks(m, koreaLayout(m));
const doc = (m: KoreaMapMark) => assertFigureSchema({figureVersion: 1, page: {width: 330, height: 267}, marks: [m]});

test("the river directory points to closed, finite ground polygons for every river and known SGIS districts", () => {
  const valid = new Set(districts.map((d) => d.id));
  assert.equal(koreanRivers.length, 3873);
  assert.equal(riverById.size, koreanRivers.length);
  assert.equal(koreanRivers.filter((r) => r.national).length, 89);
  for (const r of koreanRivers) {
    assert.ok(r.districts.length && r.districts.every((id) => valid.has(id)), r.name);
    const shape = waterway(r.id);
    assert.ok(shape.coordinates.length);
    for (const poly of shape.coordinates)
      for (const points of poly) {
        assert.ok(points.length >= 4, r.name);
        assert.deepEqual(points.at(0), points.at(-1), r.name);
        assert.ok(
          points.every(([x, y]) => Math.abs(x - 1e6) < 520000 && Math.abs(y - 1.8e6) < 600000),
          r.name,
        );
      }
  }
  assert.deepEqual(
    majorRivers.map((id) => riverById.get(id)?.name),
    ["한강", "낙동강", "금강", "섬진강", "영산강"],
  );
});
test("Korean river search is scoped to the actual geography, including grouped metropolitan cities and cropped district maps", () => {
  assert.deepEqual(groupIds(map, "major"), ["1000010"]);
  assert.deepEqual(groupIds({...map, province: "27"}, "major"), ["2000010"]);
  assert.deepEqual(groupIds({...map, level: "city", province: "11", include: ["11"]}, "major"), ["1000010"]);
  assert.ok(groupIds({...map, province: undefined, level: "province"}, "national").length === 89);
  assert.deepEqual(groupIds({...map, include: ["11110"]}, "major"), []);
  const matches = regionalRivers(map).filter((r) => r.name === "청계천");
  assert.equal(matches.length, 2);
  assert.equal(riverCourses(matches).size, 1);
  assert.ok(riverCourses(koreanRivers.filter((r) => r.name === "청계천")).size > 1);
  assert.deepEqual(toggleCourse([], matches), ["1015270", "1025271"]);
  assert.deepEqual(toggleCourse(["1000010", "1015270", "1025271"], matches), ["1000010"]);
  assert.ok(matches.some((r) => waterwayNames(r, provinceNames).includes("서울 종로구")));
  assert.ok(provinces.every((p) => regionalRivers({...map, province: p.id}).length));
  const visible = chooseRivers(map, ["1000010", "1000010"]);
  assert.deepEqual(visible.rivers?.ids, ["1000010"]);
  assert.deepEqual(chooseRivers(visible, []), map);
  assert.equal(over({...visible, province: "27"}).length, 0);
});
test("river geometry follows the map projection, clips to district boundaries and is drawn below text", async () => {
  const seoul: KoreaMapMark = {
    ...map,
    rivers: {ids: ["1000010"], stroke: "#345678", fill: "#f2f2f2", dash: [4, 3]},
    regions: [{id: "11710", label: "송파구"}],
  };
  const group = over(seoul)[0];
  assert.equal(group.type, "group");
  if (group.type !== "group") return;
  assert.equal(group.marks?.length, 1);
  assert.equal(group.marks?.[0].description, "한강");
  assert.deepEqual(group.clip, {
    path: {
      signal: JSON.stringify(
        koreaLayout(map)
          .paths.map((r) => r.d)
          .join(""),
      ),
    },
  });
  const rotated = {...seoul, view: {...koreaLayout(map).view, rotation: 24}};
  assert.notDeepEqual(over(rotated), over(seoul));
  const double = scaleMap(seoul, 2);
  assert.deepEqual(double.rivers?.ids, seoul.rivers?.ids);
  assert.deepEqual(double.rivers?.dash, [8, 6]);
  assert.equal(double.rivers?.strokeWidth, 1.44);
  const svg = await renderSVG(compileFigure(doc(seoul)));
  assert.match(svg, /clip-path=/);
  assert.match(svg, /#345678/);
  assert.ok(svg.indexOf("#345678") < svg.lastIndexOf("송파구"));
  assert.doesNotMatch(svg, /NaN|Infinity/);
});
test("insets use a second projection and never duplicate mainland water", () => {
  const jeju = regionalRivers({...map, province: "50"})[0];
  const both: KoreaMapMark = {
    ...map,
    province: undefined,
    provinces: ["11", "50"],
    rivers: {ids: ["1000010", jeju.id]},
    insets: [{area: "jeju", x: 180, y: 180, width: 110, height: 60, mainIsland: true}],
  };
  const groups = over(both);
  assert.deepEqual(
    groups.map((g) => g.type === "group" && g.marks?.map((m) => m.description)),
    [["한강"], [jeju.name]],
  );
  assert.notDeepEqual(koreaLayout(both).waterLayers[0].clip, koreaLayout(both).waterLayers[1].clip);
});
test("invalid river entries fail before output", () => {
  for (const ids of [
    [],
    ["1"],
    ["한강"],
    ["1000010", "1000010"],
    Array.from({length: 501}, (_, i) => koreanRivers[i].id),
  ])
    assert.throws(() => doc({...map, rivers: {ids}}));
  assert.throws(() => koreaMap({...map, rivers: {ids: ["9999999"]}}), /하천 코드/);
});
