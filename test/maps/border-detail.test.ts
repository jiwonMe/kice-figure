import assert from "node:assert/strict";
import test from "node:test";
import {compileFigureInput} from "../../src/compile.js";
import {renderSVG} from "../../src/index.js";
import {fitWorld, withWorldDivisions} from "../../src/maps/map-edit.js";
import {setBorders} from "../../src/maps/world-borders.js";
import {borderPaths, countryPairs, worldMap, type WorldMapMark} from "../../src/maps/world-map.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {
  changeBoundary,
  clearBoundary,
  dashPreset,
  dragBoundary,
  lineInk,
  selectedEdges,
  type LinePick,
} from "../../src/maps/boundaries/edit.js";
import {pairId} from "../../src/maps/boundaries/network.js";
import {boundaryMarks, worldInk} from "../../src/maps/boundaries/lines.js";

const m: WorldMapMark = fitWorld(
  {type: "worldMap", width: 500, height: 320, x: 0, y: 0, centralMeridian: 0, equator: 160, scale: 1.5},
  "유럽",
);
const pick: LinePick = {layer: "borders", edges: ["250/276"]};
const render = (q: WorldMapMark) =>
  renderSVG(compileFigureInput({figureVersion: 1, page: {width: 500, height: 320}, marks: [q]}));
const onlyPair = {
  ...m,
  include: ["276", "250"],
  borders: true,
  fillOnly: true,
  borderStyle: {stroke: "#602088", strokeWidth: 0.8, dash: []},
};

test("selectable international boundaries follow shared arcs, the atlas scope and the current camera", () => {
  const all = countryPairs(m);
  assert(all.length > 300);
  assert.deepEqual(
    all.filter((p) => p.ids.includes("410")).map((q) => q.id),
    ["408/410"],
  );
  assert.deepEqual(
    countryPairs(onlyPair).map((q) => q.id),
    pick.edges,
  );
  assert.deepEqual(selectedEdges(all, ["276", "250"]), pick.edges);
  assert(!selectedEdges(all, ["276", "250"], "outline").includes("250/276"));
  assert(selectedEdges(all, ["276", "250"], "each").includes("250/276"));
  assert.equal(pairId("276", "250"), "250/276");
  assert.deepEqual(selectedEdges(all, ["392", "410"]), []);
  const lines = borderPaths(onlyPair);
  assert.equal(lines.length, 1);
  assert(lines[0].d.startsWith("M"));
  assert(!borderPaths(fitWorld(onlyPair, "동아시아")).length);
  assert.doesNotThrow(() => worldMap(setBorders(m, ["250", "276"], "between")));
  assert.throws(() => worldMap({...m, borderOverrides: [{ids: ["250", "999"]}]}), /두 국가/);
  assert.throws(() => worldMap({...m, borderOverrides: [{ids: ["250", "276"]}, {ids: ["276", "250"]}]}), /두 번/);
});

test("replace the base stroke under an individually dashed border and give the coast a separate style", async () => {
  const q = changeBoundary({...onlyPair, countries: [{id: "250", fill: "#bdbdbd"}]}, pick, {
    stroke: "#fa7581",
    strokeWidth: 1.25,
    cap: "round",
    join: "bevel",
    dash: [3, 2, 0.08, 2],
    dashOffset: 1.2,
    opacity: 0.6,
    casing: {stroke: "#dffaf9", width: 0.35, solid: true},
  });
  const a = changeBoundary(q, {layer: "coast", edges: []}, {stroke: "#19ba73", strokeWidth: 0.35, dash: [1, 0.8]});
  const svg = await render(a);
  assert.match(svg, /#19ba73/);
  assert.match(svg, /stroke="#fa7581"/);
  assert.match(svg, /stroke="#dffaf9"/);
  assert.doesNotMatch(svg, /#602088/);
  assert.match(svg, /stroke-width="1.95"/);
  assert.match(svg, /stroke-dasharray="3[ ,]2[ ,]0.08[ ,]2"/);
  assert.match(svg, /stroke-dashoffset="1.2"/);
  assert.match(svg, /stroke-linecap="round"/);
  assert.match(svg, /stroke-linejoin="bevel"/);
  assert.match(svg, /stroke-opacity="0.6"/);
  const hidden = changeBoundary(a, pick, {hidden: true});
  assert.doesNotMatch(await render(hidden), /#fa7581|#602088|#dffaf9/);
  const reset = clearBoundary(hidden, pick);
  assert.match(await render(reset), /#602088/);
  assert.equal(reset.borderOverrides, undefined);
  const b = scaleMap(a, 2);
  assert.equal(b.borderOverrides![0].dashOffset, 2.4);
  assert.deepEqual(b.borderOverrides![0].dash, [6, 4, 0.16, 4]);
  assert.deepEqual(b.coastStyle!.dash, [2, 1.6]);
  assert.equal(b.coastStyle!.strokeWidth, 0.7);
  assert.equal(b.borderOverrides![0].casing!.width, 0.7);
  assert.equal(b.borderOverrides![0].opacity, 0.6);
  assert.equal(q.borderOverrides!.length, 1);
});
test("each picked edge remains independent of neighbouring edges, with presets, inheritance and printable live widths", async () => {
  const picked = {...pick, edges: [...pick.edges, "040/276"]};
  const x = changeBoundary(m, picked, {strokeWidth: 1.25, stroke: "#dc5d14"});
  const q = changeBoundary(x, pick, {strokeWidth: 2});
  assert.equal(q.borderOverrides?.length, 2);
  assert.equal(lineInk(q, picked).strokeWidth, 1.25);
  const ink = lineInk(q, pick);
  assert.equal(ink.strokeWidth, 2);
  const dots = dashPreset("dot", ink);
  assert.equal(dots.cap, "round");
  assert.equal(dots.dash?.length, 2);
  assert.equal(dashPreset("dashTwoDots", ink).dash?.length, 6);
  assert.equal(dragBoundary("width", ink, 0.26, true).strokeWidth, 2.25);
  assert.equal(dragBoundary("phase", ink, -5, true).dashOffset, -5);
  assert.deepEqual(dragBoundary("gap", ink, 2, false).dash, [2, 3.5]);
  assert.equal(boundaryMarks("M0,0L5,2", {...ink, strokeWidth: 0}).length, 0);
  assert.equal(boundaryMarks("M0,0L5,2", {...ink, opacity: 0}).length, 0);
  assert.equal(boundaryMarks("M0,0L5,2", {...ink, ...dashPreset("double", ink)}).length, 2);
  const only = {...q, borderOverridesOnly: true, borderStyle: {stroke: "#5588cc"}};
  assert.doesNotMatch(await render(only), /#5588cc/);
  assert.match(await render({...only, borderOverridesOnly: false}), /#5588cc/);
  assert.equal(clearBoundary(q, pick).borderOverrides?.[0].ids[0], "040");
});
test("province, national and external lines stay independent on an isolated multi-country map", async () => {
  const a = withWorldDivisions(onlyPair, ["250", "276"]);
  const b = changeBoundary(
    a,
    {layer: "divisions", edges: []},
    {stroke: "#00ab67", opacity: 0.5, join: "round", cap: "round", dash: [1, 2], dashOffset: 1.5},
  );
  const c = changeBoundary({...b, divisions: {...b.divisions!, isolate: true}}, pick, {stroke: "#ee3333"});
  const svg = await render(c);
  assert.match(svg, /#00ab67/);
  assert.match(svg, /#ee3333/);
  assert.doesNotMatch(svg, /#602088|NaN|Infinity/);
  assert.equal(worldInk(scaleMap(c, 2), "divisions").dashOffset, 3);
  assert.equal(worldInk(c, "coast").strokeWidth, 0.65);
});
test("A styled map frame prints its full thickness inside the paper and scales with the figure", async () => {
  const selected: LinePick = {layer: "frame", edges: []};
  const styled = changeBoundary({...m, frame: false}, selected, {
    stroke: "#3a6689",
    strokeWidth: 3,
    dash: [4, 2],
    casing: {stroke: "#e0e0e0", width: 0.5},
  });
  assert.equal(styled.frame, true);
  const svg = await render(styled);
  assert.match(svg, /#3a6689/);
  assert.match(svg, /M2,2H498V318H2Z/);
  assert.match(svg, /stroke-width="3"/);
  const copy = scaleMap(styled, 2);
  assert.equal(copy.frameStyle?.strokeWidth, 6);
  assert.deepEqual(copy.frameStyle?.dash, [8, 4]);
  assert.equal(copy.frameStyle?.casing?.width, 1);
  assert.doesNotMatch(await render({...styled, frame: false}), /#3a6689/);
  assert.equal(clearBoundary(styled, selected).frameStyle, undefined);
  const globe = await render({
    ...styled,
    projection: "orthographic",
    centerLatitude: 0,
    centralMeridian: 0,
    equator: 160,
    scale: 2,
  });
  assert.match(globe, /#3a6689/);
  assert.doesNotMatch(globe, /M2,2H498V318H2Z/);
});
