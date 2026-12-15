import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import {focusDivisions, withWorldDivisions} from "../../src/maps/map-edit.js";
import {divisionParent} from "../../src/maps/division-index.js";
import {divisionPairs, divisionBorderPaths, worldMap, type WorldMapMark} from "../../src/maps/world-map.js";
import {changeBoundary, clearBoundary, lineInk, selectedEdges, type LinePick} from "../../src/maps/boundaries/edit.js";
import {edgeIds} from "../../src/maps/boundaries/network.js";
import {borderHitIndex} from "../../src/maps/boundaries/hit.js";
import {scaleMap} from "../../src/maps/map-size.js";

const base: WorldMapMark = {
  type: "worldMap",
  x: 0,
  y: 0,
  width: 470,
  height: 312,
  scale: 1,
  equator: 156,
  centralMeridian: 125,
};
const korea = focusDivisions(base, "410");
const pick: LinePick = {layer: "divisions", edges: ["KR-11/KR-41"]};
const fig = (m: WorldMapMark) => ({figureVersion: 1, page: {width: 470, height: 312}, marks: [m]});
const svg = (m: WorldMapMark) => renderSVG(compileFigureInput(fig(m)));
const colored = changeBoundary(
  korea,
  {layer: "divisions", edges: []},
  {stroke: "#8a7879", strokeWidth: 0.41, dash: [3, 2]},
);
const edit = changeBoundary(colored, pick, {
  stroke: "#3d4578",
  strokeWidth: 1.25,
  cap: "round",
  dash: [2, 1],
  dashOffset: 0.31,
  casing: {stroke: "#f6772d", width: 0.17, solid: true},
});

test("first-order neighbours are actual shared arcs, never point contacts or international seams", () => {
  const m = focusDivisions(base, "world"),
    pairs = divisionPairs(m);
  assert.equal(pairs.length, 8724);
  const names = new Set(pairs.map((q) => q.id));
  assert.equal(names.size, pairs.length);
  // Rebuild the independent short list whenever a geometry pack changes.
  const projected = new Set(divisionBorderPaths(m).map((e) => e.id));
  assert.equal(projected.size, names.size);
  for (const key of names) assert.ok(projected.has(key), key);
  assert.ok(names.has("KR-11/KR-41") && names.has("US-CA/US-NV"));
  assert.ok(!names.has("US-AZ/US-CO") && !names.has("KR-41/KR-49"));
  for (const pair of pairs) {
    const [a, b] = pair.ids;
    assert.equal(divisionParent(a), divisionParent(b));
    assert.deepEqual(edgeIds(pair.id), pair.ids);
  }
  const usa = divisionPairs(focusDivisions(base, "840"));
  assert.equal(usa.length, 108);
  assert.equal(selectedEdges(usa, ["US-CA"], "outline").length, 3);
  assert.deepEqual(selectedEdges(usa, ["US-AZ", "US-CA"]), ["US-AZ/US-CA"]);
  assert.throws(() => edgeIds("410/KR-41"));
});

test("a province line inherits its layer and fully replaces its base mesh in print", async () => {
  assertFigureSchema(fig(edit));
  assert.equal(korea.divisions?.borderOverrides, undefined);
  assert.equal(edit.borderOverrides, undefined);
  const edges = divisionBorderPaths(korea);
  assert.equal(edges.length, 26);
  assert.equal(divisionBorderPaths(edit), edges);
  const edge = edges.find((q) => q.id === pick.edges[0])!;
  const printed = await svg(edit);
  assert.ok(printed.includes(edge.d));
  assert.ok(printed.includes("#3d4578") && printed.includes("#f6772d") && printed.includes("#8a7879"));
  const hidden = changeBoundary(edit, pick, {hidden: true});
  const hideSvg = await svg(hidden);
  assert.ok(!hideSvg.includes(edge.d));
  assert.doesNotMatch(hideSvg, /#3d4578|#f6772d/);
  const reset = clearBoundary(hidden, pick);
  assert.equal(reset.divisions?.borderOverrides, undefined);
  assert.deepEqual(reset, colored);
  // The renderer allocates fresh clip IDs for successive SVGs.
  const normalise = (value: string) => value.replace(/clip\d+/g, "clip");
  assert.ok(normalise(await svg(reset)) === normalise(await svg(colored)));
  const doubled = scaleMap(edit, 2);
  const stroke = lineInk(doubled, pick);
  assert.equal(stroke.casing?.width, 0.34);
  assert.equal(stroke.strokeWidth, 2.5);
  assert.equal(stroke.dashOffset, 0.62);
  assert.deepEqual(stroke.dash, [4, 2]);
  const local = changeBoundary(edit, {...pick, edges: [...pick.edges, "KR-41/KR-42"]}, {opacity: 0.6});
  assert.equal(local.divisions?.borderOverrides?.length, 2);
  const rest = clearBoundary(local, pick);
  assert.equal(rest.divisions!.borderOverrides!.length, 1);
  assert.deepEqual(lineInk(rest, {...pick, edges: ["KR-41/KR-42"]}).dash, [3, 2]);
  const defaultOnly = clearBoundary(edit, {layer: "divisions", edges: []});
  assert.equal(defaultOnly.divisions?.stroke, undefined);
  assert.equal(lineInk(defaultOnly, pick).stroke, "#3d4578");
});

test("region filters and contrast mode preserve deliberate exceptions without turning on modern national borders", async () => {
  const asia = withWorldDivisions({...edit, borders: false}, ["410", "392", "156"]);
  assert.equal(divisionPairs(asia).length, 180);
  assert.throws(
    () => worldMap({...asia, divisions: {...asia.divisions!, borderOverrides: [{ids: ["US-CA", "US-AK"]}]}}),
    /맞닿은/,
  );
  const hidden = withWorldDivisions(asia, ["392"]);
  assert.doesNotMatch(await svg(hidden), /#3d4578/);
  const restored = withWorldDivisions(hidden, ["410", "392"]);
  assert.equal(restored.borders, false);
  assert.equal(restored.divisions!.borderOverrides!.length, 1);
  const contrast: WorldMapMark = {
    ...restored,
    divisions: {
      ...restored.divisions!,
      stroke: "#eb6913",
      boundaries: "contrast",
      regions: [
        {id: "KR-11", fill: "#b0c2c0"},
        {id: "KR-41", fill: "#b0c2c0"},
      ],
    },
  };
  assert.match(await svg(contrast), /#3d4578/);
  const sparse = {...contrast, divisions: {...contrast.divisions!, borderOverridesOnly: true}};
  const printed = await svg(sparse);
  assert.match(printed, /#3d4578/);
  assert.doesNotMatch(printed, /#eb6913/);
  assert.equal(clearBoundary(sparse, pick).divisions?.borderOverridesOnly, undefined);
  assert.doesNotMatch(await svg({...sparse, divisions: {...sparse.divisions, boundaries: "none"}}), /#eb6913|#3d4578/);
});

test("revealing one line from a blank province layer does not bring back every other line", async () => {
  const empty: WorldMapMark = {...colored, divisions: {...colored.divisions!, boundaries: "none"}};
  const next = changeBoundary(empty, pick, {stroke: "#c02251"});
  assert.equal(next.divisions?.borderOverridesOnly, true);
  const printed = await svg(next);
  assert.match(printed, /#c02251/);
  assert.doesNotMatch(printed, /#8a7879/);
});

test("named macroregions support the same pen and reject invalid or repeated pairs", async () => {
  const m = focusDivisions(base, "392:regions");
  const pairs = divisionPairs(m);
  assert.equal(pairs.length, 5);
  const selected = changeBoundary(m, {layer: "divisions", edges: [pairs[0].id]}, {stroke: "#cf623c"});
  assert.match(await svg(selected), /#cf623c/);
  for (const ids of [
    ["JP-R1", "JP-R2"],
    ["KR-11", "KR-41"],
  ]) {
    assert.throws(
      () => worldMap({...m, divisions: {...m.divisions!, borderOverrides: [{ids: ids as [string, string]}]}}),
      /맞닿은/,
    );
  }
  const repeat: WorldMapMark = {
    ...korea,
    divisions: {...korea.divisions!, borderOverrides: [{ids: ["KR-11", "KR-41"]}, {ids: ["KR-41", "KR-11"]}]},
  };
  assert.throws(() => worldMap(repeat), /두 번/);
  const world = withWorldDivisions(korea, ["410", "840"]);
  assert.throws(
    () => worldMap({...world, divisions: {...world.divisions!, borderOverrides: [{ids: ["KR-11", "US-CA"]}]}}),
    /같은 국가/,
  );
  assert.throws(() =>
    assertFigureSchema(fig({...m, divisions: {...m.divisions!, borderOverrides: [{ids: ["410", "392"]}]}})),
  );
});
test("dense sheets pick the nearest shared line, never bridging separate islands or clipped pieces", () => {
  const lookup = borderHitIndex(
    [
      {id: "first", ids: ["a", "b"], d: "M5,2L25,2L25,10M5,30L25,30"},
      {id: "second", ids: ["c", "d"], d: "M10,4L22,4"},
      {id: "third", ids: ["e", "f"], d: "M0,50L50,0"},
    ],
    50,
    50,
  );
  assert.equal(lookup(12, 1.95, 4)?.id, "first");
  assert.equal(lookup(12, 3.6, 4)?.id, "second");
  assert.equal(lookup(25.1, 10.1, 0.2)?.id, "first");
  assert.equal(lookup(15, 20, 0.5), undefined);
  assert.equal(lookup(16, 33.9, 0.2)?.id, "third");
  assert.equal(lookup(18, 30, 1)?.id, "first");
  const edges = divisionBorderPaths(korea);
  const hit = borderHitIndex(edges, korea.width, korea.height);
  const target = edges.find((q) => q.id === "KR-11/KR-41")!;
  const [, a, b, c, d] = /M([\d.]+),([\d.]+)L([\d.]+),([\d.]+)/.exec(target.d)!;
  assert.equal(hit((+a + +c) / 2, (+b + +d) / 2, 0.01)?.id, target.id);
});
