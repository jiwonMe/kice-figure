import assert from "node:assert/strict";
import test from "node:test";
import {koreaLayout, koreaRegions} from "../../src/maps/korea-geography.js";
import {koreaMap, type KoreaMapMark} from "../../src/maps/korea-map.js";
import {changeScope} from "../../src/maps/korea-edit.js";
import {composeKorea} from "../../src/maps/map-compose.js";
import {districtMap, districtLink, newDistrictView, possibleDistricts} from "../../src/maps/district-view.js";
import {frameKorea, mapSymbols} from "../../src/maps/map-edit.js";
import {dragMap, type MapPart} from "../../src/maps/map-drag.js";
import {scaleMap} from "../../src/maps/map-size.js";

const capital: KoreaMapMark = {
  type: "koreaMap",
  x: 3,
  y: 7,
  width: 485,
  height: 300,
  level: "city",
  provinces: ["11", "28", "41"],
};
const q = {
  ...newDistrictView(capital, "11"),
  sourceFrame: true,
  regions: [{id: "11710", fill: "#b2b2b2", label: "A", dx: 4}],
  rivers: {ids: ["1000010"], fill: "#fff", strokeWidth: 0.65},
};
const m = composeKorea({...capital, districtView: q});
test("district window is a separate auto-fit of the selected province at SGIS district level", () => {
  const d = districtMap(m, q);
  assert.equal(koreaRegions(d).length, 25);
  assert.equal(koreaRegions(d).find((r) => r.id === "11710")?.name, "송파구");
  assert.equal(koreaRegions(m).filter((r) => r.id.startsWith("11")).length, 1);
  assert.equal(mapSymbols(m, "latin", 1)[0], "B");
  const group = koreaMap(m);
  assert.equal(group.marks!.at(-1)!.type, "group");
  assert.match(group.description as string, /하천/);
  assert.ok(!JSON.stringify(group).includes("NaN"));
  const layout = koreaLayout(m);
  const b = layout.provinceBounds("11")!;
  assert.ok(b.x + b.width < q.x);
  assert.ok(districtLink(m, q)?.arrow);
  const moved = {...m, view: {...layout.view, east: layout.view.east + 2000000}};
  assert.equal(districtLink(moved, q), undefined);
  assert.deepEqual(districtMap(moved, q), d);
});
test("districts cannot outlive their province or borrow a mark from another city", () => {
  assert.deepEqual(
    possibleDistricts(m)
      .map((r) => r.id)
      .sort(),
    ["11", "28", "41"],
  );
  assert.equal(changeScope(m, ["11", "41"]).districtView, q);
  assert.equal(changeScope(m, ["41"]).districtView, undefined);
  assert.equal(frameKorea(m, ["28"]).districtView, undefined);
  assert.equal(frameKorea(m, ["11"]).districtView, q);
  assert.throws(() => koreaMap({...m, districtView: {...q, province: "26"}}), /범위/);
  assert.throws(() => koreaMap({...m, districtView: {...q, regions: [{id: "26110"}]}}), /속하지/);
  assert.throws(() => koreaMap({...m, districtView: {...q, regions: [{id: "11000"}]}}), /Unknown/);
});
test("drag and scale preserve local district labels, river widths and projected geography", () => {
  const drag = (part: MapPart, x: number, y: number, shift = false, id = "district") =>
    (dragMap(m, {part, id}, {x: 0, y: 0}, {x, y}, [], shift) as KoreaMapMark).districtView!;
  const resized = drag("corner", -20, 0);
  assert.ok(Math.abs(resized.width / resized.height - q.width / q.height) < 0.002);
  assert.equal(drag("corner", -20, 0, true).height, Math.round(q.height * 1000) / 1000);
  assert.equal(drag("inset", 1000, -400).x, m.width - q.width);
  assert.equal(drag("districtBend", 0, 20, true).bend, 0);
  assert.notEqual(drag("districtBend", 0, 20).bend, 0.16);
  assert.equal(drag("district", 12, 5, false, "11710").regions![0].dx, 16);
  const docked = drag("districtDock", 40, -10, true);
  assert.equal(docked.dock?.at, 0.5);
  const b = districtLink(m, docked)!.arrow!.end;
  assert.ok(b.x === q.x + q.width / 2 || b.y === q.y + q.height / 2);
  const big = scaleMap(m, 2);
  assert.equal(big.districtView!.regions![0].dx, 8);
  assert.equal(big.districtView!.rivers!.strokeWidth, 1.3);
  assert.equal(koreaLayout(big).scale, koreaLayout(m).scale * 2);
  assert.equal(q.regions[0].dx, 4);
});
