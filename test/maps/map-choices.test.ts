import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {choiceDefaults, choiceGroups, mapChoices} from "../../src/maps/map-choices.js";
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
