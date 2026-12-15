import assert from "node:assert/strict";
import test from "node:test";
import {geoArea} from "d3-geo";
import {feature} from "topojson-client";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {decodeLine} from "../../src/maps/atlas-code.js";
import {
  regionSets,
  divisionKey,
  divisionCountries,
  divisionRows,
  divisionBounds,
  regionKey,
  subdivisionCode,
  atlasZones,
  divisionZones,
} from "../../src/maps/division-index.js";
import {divisionData} from "../../src/maps/division-store.js";
import {mapPlaces, searchPlaces, countries} from "../../src/maps/map-places.js";
import {focusDivisions, frameCountries, resetWorld, patchRows, rowsOf, greatLakes} from "../../src/maps/map-edit.js";
import {landings} from "../../src/maps/map-landings.js";
import {worldMap, worldPaths, type WorldMapMark} from "../../src/maps/world-map.js";
import {changeLabels, mapItems} from "../../src/maps/map-labels.js";
import {clearMapClasses, readMapData, mapDataText} from "../../src/maps/map-data.js";
import {legendForMap} from "../../src/maps/map-key.js";
import {scaleMap} from "../../src/maps/map-size.js";

const page = {width: 440, height: 246};
const blank: WorldMapMark = {type: "worldMap", ...page, x: 0, y: 0, equator: 120, centralMeridian: 150, scale: 1.2};
const usa = focusDivisions(blank, "840");
test("encoded administration and lakeshore polygons retain winding, fit and stable keys in all atlas chunks", () => {
  const ids = new Set<string>();
  let shores = 0;
  assert.deepEqual(new Set([...divisionCountries, ...regionSets].map(divisionZones)), new Set(atlasZones));
  assert.equal(divisionCountries.length, 210);
  for (const country of divisionCountries) {
    assert.ok(countries.some((p) => p.id === country));
    const rows = divisionRows(country);
    const [edges, parts, variants = []] = divisionData(country)!;
    const arcs = edges.map((s) => decodeLine(s));
    const topology = {type: "Topology" as const, arcs, objects: {}};
    assert.equal(rows.length, parts.length);
    for (const [id, name, english] of rows) {
      assert.ok(subdivisionCode(id) && !!name && !!english && !ids.has(id), id);
      ids.add(id);
    }
    for (const polygons of [...parts, ...variants.map((v) => v[2])]) {
      const geometry = feature(topology, {type: "MultiPolygon", arcs: polygons});
      const area = geoArea(geometry);
      assert.ok(area > 0 && area < 2 * Math.PI, country);
    }
    shores += variants.length;
    const m = focusDivisions(blank, country);
    const paths = worldPaths({...m, lakes: {rank: 0}});
    assert.ok(paths.length > 0, country);
    for (const p of paths)
      assert.ok(Number.isFinite(p.x + p.y) && p.d.startsWith("M") && !/NaN|Infinity/.test(p.d), p.id);
  }
  assert.equal(ids.size, 4515);
  assert.equal(shores, 69);
  assert.throws(() => divisionRows("__proto__"), /주·도/);
  assert.equal(divisionRows("410").length, 17);
  assert.throws(() => divisionData("999"), /주·도/);
});
test("themed divisions preserve the parent country and the four language areas remain selectable", async () => {
  const counts = new Map([
    ["056:language", 4],
    ["826:nations", 4],
    ["392:regions", 8],
    ["840:regions", 4],
    ["840:divisions", 9],
  ]);
  assert.deepEqual(new Set(regionSets), new Set(counts.keys()));
  for (const [key, n] of counts) {
    const m = focusDivisions(blank, key);
    assert.equal(divisionKey(m.divisions!), key);
    assert.equal(m.divisions!.country, key.slice(0, 3));
    assert.equal(m.divisions!.isolate, true);
    const paths = worldPaths(m);
    assert.equal(paths.length, n);
    assert.equal(mapPlaces(m).length, n);
    assert.deepEqual(new Set(paths.map((p) => p.id)), new Set(divisionRows(key).map((r) => r[0])));
    assert.ok(paths.every((p) => p.d && Number.isFinite(p.x + p.y)));
    const doc = assertFigureSchema({figureVersion: 1, page, marks: [m]});
    if (key === "056:language") {
      for (const p of paths) assert.equal(landings(p.d).length, p.id === "BE-BI" ? 1 : 2);
      const svg = await renderSVG(compileFigure(doc));
      assert.ok(svg.includes("SIG-GR") && svg.includes("CC BY 4.0") && svg.includes("data.public.lu"));
      const marked = readMapData(m, "지역\t기호\n브뤼셀\t가\n독일어권\t나");
      assert.deepEqual(marked.errors, []);
      assert.deepEqual(
        rowsOf(marked.map)
          .map((r) => r.id)
          .sort(),
        ["BE-BI", "BE-DE"],
      );
    }
  }
  assert.throws(() => worldMap({...blank, divisions: {country: "840", scheme: "language"}}), /주·도/);
});
test("mainland view keeps remote states searchable and different projection caches separate", () => {
  assert.equal(worldPaths(usa).length, 49);
  assert.ok(divisionBounds("250")![0][1] > 40);
  assert.ok(divisionBounds("528")![0][1] > 50);
  assert.equal(worldPaths(usa, ["US-AK"]).length, 0);
  for (const id of ["US-AK", "US-HI"]) {
    const m = frameCountries(usa, [id]);
    const [p] = worldPaths(m, [id]);
    assert.ok(p.x > 0 && p.y > 0 && p.x < m.width && p.y < m.height);
    assert.deepEqual(resetWorld(m), usa);
  }
  const peninsulas = (m: WorldMapMark) => landings(worldPaths(m, ["US-MI"])[0].d);
  assert.equal(peninsulas(usa).length, 1);
  assert.ok(peninsulas({...usa, lakes: {names: greatLakes}}).length >= 2);
  assert.equal(peninsulas({...usa, lakes: {names: ["위니펙호"]}}).length, 1);
  assert.equal(peninsulas(usa).length, 1);
  for (const [name, id] of [
    ["Washington", "US-WA"],
    ["Washington DC", "US-DC"],
    ["텍사스주", "US-TX"],
    ["CA", "US-CA"],
    ["us-mi", "US-MI"],
  ]) {
    assert.deepEqual(
      searchPlaces(mapPlaces(usa), name, true).map((p) => p.id),
      [id],
    );
  }
  assert.throws(() => worldMap({...usa, divisions: {country: "840", regions: [{id: "CA-ON"}]}}), /Unknown map region/);
});
test("spreadsheet edits, labels, single-scale legends and resizes preserve both administrative levels", async () => {
  const start = {...usa, countries: [{id: "124", fill: "#151515"}]};
  const tsv = "주\t값\t기호\n캘리포니아주\t14\t(가)\nTexas\t42\t(나)\nUS-MI\t29\t(다)";
  const applied = readMapData(start, tsv);
  assert.deepEqual(applied.errors, []);
  assert.ok(applied.map.type === "worldMap");
  const m = applied.map;
  assert.deepEqual(m.countries, start.countries);
  assert.deepEqual(regionKey(m), ["divisions", "regions"]);
  assert.deepEqual(
    rowsOf(m).map((p) => p.id),
    ["US-CA", "US-TX", "US-MI"],
  );
  assert.deepEqual(readMapData(usa, mapDataText(m)).entries, applied.entries);
  const edited = changeLabels(m, ["US-TX"], () => ({dx: 24, label: "B"}));
  const patterned = patchRows(edited, ["US-CA"], (r) => ({...r, pattern: {kind: "hatch", spacing: 5, size: 1}}));
  assert.ok(patterned.type === "worldMap");
  const copy = scaleMap(patterned, 1.5);
  assert.equal(copy.divisions!.strokeWidth, 0.825);
  assert.equal(rowsOf(copy)[0].pattern!.spacing, 7.5);
  assert.equal(mapItems(copy, worldPaths(copy)).find((p) => p.id === "US-TX")?.dx, 36);
  assert.ok(legendForMap(copy, page).entries.some((e) => e.pattern?.kind === "hatch"));
  const frozen = clearMapClasses({...patterned, countries: [{id: "124", value: 21}]});
  assert.ok(frozen.type === "worldMap" && !frozen.classes && frozen.countries?.[0].fill);
  assert.ok(rowsOf(frozen).every((r) => r.value === undefined && r.fill));
  const svg = await renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, page, marks: [frozen]})));
  assert.ok(svg.includes(">B<") && !/NaN|undefined/.test(svg));
});
test("selective boundaries share an edge and disappear only where adjacent fills agree", () => {
  function boundary(mode: "all" | "contrast" | "none", fill: string) {
    const m = {
      ...usa,
      divisions: {
        country: "840",
        boundaries: mode,
        isolate: true,
        stroke: "#9900aa",
        regions: [
          {id: "US-CA", fill: "#aaa"},
          {id: "US-NV", fill},
        ],
      },
    };
    const p = worldMap(m).marks!.find(
      (p) => p.type === "path" && (p.encode?.update?.stroke as {value?: string})?.value === "#9900aa",
    );
    return (p?.encode?.update?.path as {value?: string})?.value?.length ?? 0;
  }
  const equal = boundary("contrast", "#aaa"),
    different = boundary("contrast", "#bbb");
  assert.ok(equal > 0 && different > equal && boundary("all", "#aaa") > different);
  assert.equal(boundary("none", "#aaa"), 0);
});
