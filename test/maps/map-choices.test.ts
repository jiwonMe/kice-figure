import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {choiceCamera, zoomChoice, cameraKey, frameChoice, fittedCamera} from "../../src/maps/choice-camera.js";
import {visibleCountries} from "../../src/maps/world-scope.js";
import {graticuleLayout} from "../../src/maps/graticule-layout.js";
import {mapProjection} from "../../src/maps/world-projection.js";
import {choiceDefaults, choiceGroups, mapChoices, choiceTemplate} from "../../src/maps/map-choices.js";
import {rowsOf, focusDivisions} from "../../src/maps/map-edit.js";
import {worldPaths, type WorldMapMark} from "../../src/maps/world-map.js";
import {koreaPaths, type KoreaMapMark} from "../../src/maps/korea-map.js";
import {canUngroup} from "../../src/workspace/layer-selection.js";

const page = {width: 660, height: 353};
const box = {x: 18, y: 16, width: 624, height: 321};
const world: WorldMapMark = {
  type: "worldMap",
  ...box,
  scale: 1.3,
  centralMeridian: 150,
  equator: 142,
  pins: [{lat: 52, lon: 0, label: "지점 정답"}],
  countries: [
    {id: "032", label: "정답 기호", value: 20},
    {id: "478", pattern: {kind: "hatch", spacing: 6}},
    {id: "246", value: 35},
    {id: "516", fill: "#aaa"},
  ],
  classes: {breaks: [30], colors: ["#aaa", "#555"], legend: {x: 11, y: 14}},
};

test("a comparison is an editable group with local clips, one symbol per panel and no answer text", async () => {
  const copy = structuredClone(world);
  const ids = ["032", "478", "246", "516"];
  const opts = {...choiceDefaults(ids.length), sequence: "korean" as const, columns: 2, title: "〈비교〉"};
  const {group, tiles} = mapChoices(
    world,
    ids.map((id) => [id]),
    box,
    opts,
  );
  assert.deepEqual(
    tiles.map((t) => t.symbol),
    ["(가)", "(나)", "(다)", "(라)"],
  );
  assert.deepEqual(
    tiles.map((t) => rowsOf(t.map)[0].id),
    ids,
  );
  assert.equal(rowsOf(tiles[2].map)[0].fill, "#555");
  assert.equal(tiles[2].map.x, tiles[0].map.x);
  assert.equal(tiles[1].map.y, tiles[0].map.y);
  for (const {map} of tiles) {
    assert.ok(map.type === "worldMap");
    assert.ok(!map.classes && !map.pins && !rowsOf(map)[0].label);
    assert.ok(worldPaths(map).some((p) => p.id === rowsOf(map)[0].id));
    assert.ok(map.y + map.height <= box.height + 0.01 && map.x + map.width < box.width);
  }
  assert.ok(canUngroup(group));
  const spec = compileFigure(assertFigureSchema({figureVersion: 1, page, marks: [group]}));
  const svg = await renderSVG(spec);
  assert.doesNotMatch(svg, /정답|NaN|Infinity/);
  assert.match(svg, /비교/);
  const clips = [...svg.matchAll(/<clipPath[^>]*><rect[^>]*width="([^"]+)" height="([^"]+)"/g)];
  assert.equal(clips.length, 4);
  assert.ok(clips.every(([, w, h]) => +w > 100 && +h > 80));
  assert.deepEqual(world, copy);
});
test("grouping uses resolved shades and native divisions survive a comparison", async () => {
  const sets = choiceGroups(world, ["516", "246", "478", "032"]);
  assert.deepEqual(sets, [["516", "032"], ["246"], ["478"]]);
  const countries = mapChoices(world, sets, box, {...choiceDefaults(3), uniform: true, context: false, title: ""});
  assert.equal(countries.paper, undefined);
  assert.deepEqual(
    countries.tiles.map((q) => rowsOf(q.map).map((r) => r.id)),
    sets,
  );
  assert.ok(countries.tiles.every(({map}) => rowsOf(map).every((r) => !r.pattern && r.fill === "#b3b3b3")));
  const belgium = focusDivisions(world, "056:language");
  const {group, tiles} = mapChoices(belgium, [["BE-NL"], ["BE-FR", "BE-DE"]], box, choiceDefaults(2));
  assert.ok(tiles.every(({map}) => map.type === "worldMap" && map.divisions?.scheme === "language" && !map.countries));
  const svg = await renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, page, marks: [group]})));
  assert.match(svg, /SIG-GR/);
});
test("Korean comparison panels can show their surroundings or only the requested outlines", () => {
  const m: KoreaMapMark = {...box, type: "koreaMap", level: "province", regions: [{id: "11", label: "서울"}]};
  for (const context of [true, false]) {
    const {tiles} = mapChoices(m, [["51"], ["43"], ["47"]], box, {...choiceDefaults(3), context});
    for (const {map} of tiles) {
      assert.ok(map.type === "koreaMap" && map.view);
      const paths = koreaPaths(map);
      assert.ok(paths.some((p) => p.id === map.regions![0].id));
      if (!context) assert.equal(paths.length, 1);
      else assert.ok(paths.length > 1);
    }
  }
});
test("the five-option template prints editable degree references, follows a drag and forgets author labels", async () => {
  const groups = ["484", "740", "450", "598", "887"].map((id) => [id]);
  const opts = choiceTemplate(5, "coordinates");
  const {tiles, group, paper} = mapChoices(world, groups, box, opts);
  assert.equal(paper, undefined);
  assert.equal(tiles[3].map.x, tiles[0].map.x);
  assert.deepEqual(
    tiles.map((t) => t.symbol),
    ["①", "②", "③", "④", "⑤"],
  );
  for (const {map: m} of tiles) {
    assert.ok(m.type === "worldMap");
    const items = graticuleLayout(m);
    assert.equal(items.length, 2);
    for (const {g, label, tickPath, linePath, text} of items) {
      assert.equal(g.mode, "ticks");
      assert.ok(tickPath && !linePath);
      assert.match(text, /°/);
      assert.ok(
        label.x > label.w / 2 &&
          label.y > label.h / 2 &&
          label.x + label.w / 2 < m.width &&
          label.y + label.h / 2 < m.height,
        JSON.stringify(label),
      );
    }
  }
  const svg = await renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, page, marks: [group]})));
  assert.match(svg, /°/);
  assert.doesNotMatch(svg, /정답|NaN|Infinity/);
  const me = tiles[0].map;
  assert.ok(me.type === "worldMap");
  const shifted = choiceCamera({x: 0.08, y: -0.1, zoom: 1.32});
  const moved = mapChoices(world, [...groups].reverse(), box, {...opts, cameras: {"484": shifted}});
  const after = moved.tiles[4].map;
  assert.ok(after.type === "worldMap");
  assert.ok(Math.abs(after.scale - me.scale * 1.32) < 1e-6);
  const [x, y] = mapProjection(after)(mapProjection(me).invert!([me.width / 2, me.height / 2])!)!;
  assert.ok(Math.abs(x / me.width - 0.58) < 1e-6 && Math.abs(y / me.height - 0.4) < 1e-6);
  assert.equal(after.graticules?.[0].edge, "end");
  assert.deepEqual(tiles[2].map, moved.tiles[2].map);
});
test("preview cameras zoom at the pointer and turn into ordinary map geometry", () => {
  assert.equal(cameraKey(["BE-FR", "BE-DE"]), cameraKey(["BE-DE", "BE-FR"]));
  assert.deepEqual(zoomChoice(fittedCamera, 2, 0.125, -0.25), {x: -0.125, y: 0.25, zoom: 2});
  assert.deepEqual(choiceCamera({zoom: 9, x: 2, y: -4}), {x: 0.45, y: -0.45, zoom: 3.5});
  const d = frameChoice(
    {...world, centralMeridian: 179.99, scale: 60, equator: 170},
    {x: -0.2, y: 0.2, zoom: 1.1},
    "line",
  );
  assert.ok(d.type === "worldMap" && d.centralMeridian < 0);
  const lines = graticuleLayout(d);
  assert.equal(lines.length, 2);
  assert.ok(lines.every((q) => !q.tickPath && q.linePath && q.g.mode === "line"));
  const [a, b] = [choiceTemplate(2, "number"), choiceTemplate(2, "list")];
  assert.deepEqual(b, choiceDefaults(2));
  assert.equal(a.coordinates, undefined);
  const korea: KoreaMapMark = {...box, type: "koreaMap", level: "province"};
  const testGroups = [["11"], ["43"]];
  const m = mapChoices(korea, testGroups, box, {...a, cameras: {"11": {x: 0.2, y: -0.18, zoom: 2}}}).tiles[0].map;
  const raw = mapChoices(korea, testGroups, box, a).tiles[0].map;
  assert.ok(m.type === "koreaMap" && raw.type === "koreaMap" && m.view && raw.view);
  assert.equal(m.view.km * 2, raw.view.km);
  assert.notEqual(m.view.east, raw.view.east);
  assert.equal("cameras" in m, false);
});
test("each world province tile isolates its own parent while keeping all printable stroke settings", async () => {
  const prov: WorldMapMark = {
    ...world,
    divisions: {country: "world", dash: [1, 2], strokeWidth: 0.5},
    borders: true,
    borderStyle: {stroke: "#345678", opacity: 0.6},
    frameStyle: {strokeWidth: 1.4},
    coastStyle: {strokeWidth: 0.56},
    borderOverrides: [{ids: ["484", "840"], strokeWidth: 1.3}],
  };
  const opts = choiceTemplate(2, "coordinates");
  const groups = [["US-CA"], ["CN-SC"]];
  const {tiles, group} = mapChoices(prov, groups, box, {...opts, context: false});
  for (const [i, {map: m}] of tiles.entries()) {
    assert.ok(m.type === "worldMap");
    assert.deepEqual(visibleCountries(m), i ? ["156"] : ["840"]);
    assert.deepEqual(m.divisions?.dash, [1, 2]);
    assert.deepEqual(m.borderStyle, prov.borderStyle);
    assert.deepEqual(m.frameStyle, prov.frameStyle);
    assert.deepEqual(m.coastStyle, prov.coastStyle);
    assert.deepEqual(m.borderOverrides, prov.borderOverrides);
    assert.equal(m.countries, undefined);
  }
  const around = mapChoices(prov, groups, box, opts).tiles[0].map;
  assert.ok(around.type === "worldMap");
  assert.equal(visibleCountries(around), undefined);
  const svg = await renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, page, marks: [group]})));
  assert.doesNotMatch(svg, /NaN|Infinity/);
});
