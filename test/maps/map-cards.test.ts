import test from "node:test";
import assert from "node:assert/strict";
import {cardEdge, cardDock, moveDock} from "../../src/diagrams/card-dock.js";
import {placeCardBadge, cardLayout} from "../../src/diagrams/card-layout.js";
import {compileFigureInput} from "../../src/compile.js";
import {renderSVG} from "../../src/index.js";
import {textAlignmentMode, type TextSources} from "../../src/print/text-source.js";
import {linkCards, patchCards, cardViewport} from "../../src/maps/card-edit.js";
import {mapItems, labelIssues, changeLabels, arrangeLabels, labelBox} from "../../src/maps/map-labels.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {worldMap, type WorldMapMark} from "../../src/maps/world-map.js";
import {koreaLayout, type KoreaMapMark} from "../../src/maps/korea-map.js";
import {scaleMap} from "../../src/maps/map-size.js";

const region: KoreaMapMark = {
  type: "koreaMap",
  x: 0,
  y: 50,
  width: 360,
  height: 310,
  level: "province",
  fontSize: 13,
  regions: [{id: "11", label: "수도", fill: "#999999", radius: 3}],
};
const plate: WorldMapMark = {
  type: "worldMap",
  x: 140,
  y: 150,
  width: 460,
  height: 235,
  centralMeridian: 30,
  scale: 1.35,
  equator: 140,
  fontSize: 14,
  pins: [
    {lon: 102, lat: 48, label: "동쪽"},
    {lon: 0, lat: 48, label: "서쪽"},
    {lon: 30, lat: -20, label: "남쪽"},
  ],
};

test("selection orders the numbers but geographic order places the cards", () => {
  const selected = ["pin:2", "pin:0", "pin:1"];
  const m = linkCards(plate, mapItems(plate, []), selected);
  assert.ok(m.type === "worldMap");
  const items = mapItems(m, []);
  assert.deepEqual(
    items.map((q) => q.row.card?.badge),
    ["2", "3", "1"],
  );
  const [east, west, south] = items.map(labelBox);
  assert.ok(west.x + west.width < east.x && south.y > east.y + east.height);
  assert.equal(labelIssues(m, items).size, 0);
  assert.deepEqual(arrangeLabels(m, items), m);
  const changed = patchCards(m, items, selected, (_, i) => ({badge: String(i + 6), connector: "wedge", tailWidth: 12}));
  const bigger = scaleMap(changed, 2);
  assert.ok(bigger.type === "worldMap");
  const p = bigger.pins![2];
  assert.equal(p.card!.badge, "6");
  assert.equal(p.card!.tailWidth, 24);
  assert.equal(p.card!.width, 2 * south.width);
  assert.deepEqual([p.lon, p.lat], [30, -20]);
  assert.equal(plate.pins![0].card, undefined);
});

test("the card grip anchors one edge, Alt grows both and Shift docks the badge", () => {
  const m = linkCards(plate, mapItems(plate, []), ["pin:0"]);
  const [q] = mapItems(m, []);
  const box = labelBox(q),
    a = {x: 0, y: 0},
    b = {x: 28, y: 0};
  const hit = {part: "cardWidth" as const, id: q.id};
  const n = dragMap(m, hit, a, b, [q.id]);
  const [p] = mapItems(n, []);
  assert.equal(labelBox(p).x, box.x);
  assert.equal(labelBox(p).width, box.width + 28);
  const [alt] = mapItems(dragMap(m, hit, a, b, [q.id], false, true), []);
  assert.ok(Math.abs(labelBox(alt).x - (box.x - 28)) < 1e-9);
  assert.equal(alt.dx, q.dx);
  const docked = dragMap(m, {...hit, part: "cardBadge"}, a, {x: 300, y: -20}, [], true);
  const [r] = mapItems(docked, []);
  assert.equal(r.row.card!.badgeX, box.width);
  assert.equal(r.row.card!.badgeY, 0);
});

test("outside the neatline the map stays clipped, answer text and badge remain separately editable", async () => {
  const m = changeLabels(plate, ["pin:0"], () => ({
    card: {width: 142, connector: "dashed", badge: "4"},
    dy: -155,
    leader: true,
    label: "[[A]]의 행적\n두 번째 줄",
  }));
  assert.ok(m.type === "worldMap");
  const items = mapItems(m, []);
  assert.ok(cardViewport(m, items).h > plate.height);
  assert.equal(labelIssues(m, items).has("pin:0"), false);
  const group = worldMap(m);
  assert.equal(group.clip, false);
  const erased = changeLabels(m, ["pin:0"], () => ({label: ""}));
  assert.ok(erased.type === "worldMap" && !worldMap(erased).clip);
  assert.deepEqual(labelIssues(erased, mapItems(erased, [])).get("pin:0"), ["빈 설명 카드"]);
  assert.equal(group.marks?.[0]?.type, "group");
  assert.ok(group.marks?.[0]?.type === "group" && group.marks[0].clip);
  const labels: TextSources = new Map();
  const spec = compileFigureInput({figureVersion: 1, page: {width: 760, height: 460}, marks: [m]}, undefined, labels);
  const sources = [...labels.values()];
  assert.ok(sources.some((q) => q.join("/") === "marks/0/pins/0/card/badge"));
  assert.ok(
    sources.filter((q) => q.join("/") === "marks/0/pins/0/label" && textAlignmentMode(q) === "block").length >= 3,
  );
  const svg = await renderSVG(spec);
  assert.match(svg, /두 번째 줄/);
  assert.match(svg, /stroke-dasharray/);
  assert.doesNotMatch(svg, /NaN|Infinity|\[\[|<image/);
});

test("regional cards keep the original observation and retain a geographic anchor after unlink", async () => {
  const paths = koreaLayout(region).paths;
  const linked = linkCards(region, mapItems(region, paths), ["11"]);
  const m = patchCards(linked, mapItems(linked, paths), ["11"], () => ({connector: "wedge", tailWidth: 10}));
  assert.ok(m.type === "koreaMap");
  assert.equal(m.regions?.[0].fill, "#999999");
  const labels: TextSources = new Map();
  const svg = await renderSVG(
    compileFigureInput({figureVersion: 1, page: {width: 500, height: 420}, marks: [m]}, undefined, labels),
  );
  assert.match(svg, /수도/);
  assert.ok([...labels.values()].some((q) => q.join("/") === "marks/0/regions/0/label"));
  const free = changeLabels(m, ["11"], () => ({card: undefined}));
  assert.ok(free.type === "koreaMap");
  assert.equal(free.regions![0].card, undefined);
  assert.equal(free.regions![0].radius, 3);
  assert.equal(free.regions![0].label, "수도");
  assert.equal(free.regions![0].leader, true);
});

test("the pointer intersects round corners and an inset number reserves only its own line", () => {
  assert.equal(cardEdge(0, 0, 80, 40, 10), 1);
  assert.equal(cardEdge(80, 0, 80, 40, 10), 0.5);
  const t = cardEdge(80, 40, 80, 40, 10);
  assert.ok(t > 0 && t < 0.5);
  assert.ok(Math.abs(Math.hypot(80 * t - 30, 40 * t - 10) - 10) < 1e-8);
  const c = {width: 180, badge: "9", badgeRadius: 10};
  const p = cardLayout({...c, ...placeCardBadge(c, 16, true)}, "첫째 줄\n둘째 줄", 16);
  assert.ok(p.rows[0].x > p.badge!.x + p.badge!.r);
  assert.equal(p.rows[1].x, -90 + p.px);
});

test("an attachment follows its side across reflow and never crosses the text", () => {
  const c = {width: 160, corner: 10, attachment: {side: "left" as const, at: 0.5}};
  const box = {...c, height: 80, fs: 18};
  const p = {x: -150, y: 140};
  assert.equal(cardDock(c, box, p)?.side, "left");
  assert.deepEqual(moveDock(c, box, p, 121, 40, true), {side: "bottom", at: 0.75});
  const extended = {...c, attachment: {side: "bottom" as const, at: 0.75}};
  assert.equal(cardDock(extended, box, p)?.x, 40);
  assert.equal(cardDock(extended, {...box, width: 240}, p)?.x, 60);
  assert.equal(cardDock(extended, box, {x: 0, y: -180})?.side, "top");
  assert.equal(cardDock(c, box, {x: 0, y: 0}), undefined);
  const wedge = cardDock({...extended, connector: "wedge", tailWidth: 20}, box, p);
  assert.equal(wedge?.base, 20);
  assert.ok(wedge && Math.abs(wedge.tailAt - 5 / 6) < 1e-8);
  const m = linkCards(plate, mapItems(plate, []), ["pin:0"]);
  const hit = {id: "pin:0", part: "cardDock" as const};
  const grip = dragMap(m, hit, {x: 0, y: 0}, {x: 25, y: 0}, [], true);
  const [q] = mapItems(grip, []);
  assert.equal(q.row.card?.attachment?.side, "bottom");
  const auto = dragMap(grip, hit, {x: 0, y: 0}, {x: -10, y: 0}, [], false, true);
  assert.equal(mapItems(auto, [])[0].row.card?.attachment, undefined);
});
test("title spacing changes at twice the offset of the heading grip and scales with the leader surround", () => {
  const id = "pin:0";
  const m = changeLabels(plate, [id], () => ({
    label: "10대\n첫 번째 설명",
    dx: 70,
    dy: 36,
    leader: true,
    card: {width: 135, titleSize: 17, titleGap: 8, leaderHalo: 1.3},
  }));
  const at = {x: 0, y: 0};
  const knob = {id, part: "cardTitleGap" as const};
  const next = dragMap(m, knob, at, {x: 20, y: 3.35}, [id], true);
  assert.equal(next.pins![0].card!.titleGap, 15);
  assert.equal(next.pins![0].dy, 36);
  assert.equal(next.pins![0].card!.width, 135);
  const bigger = scaleMap(next, 2).pins![0].card!;
  assert.deepEqual([bigger.titleGap, bigger.titleSize, bigger.leaderHalo], [30, 34, 2.6]);
  const reset = dragMap(m, knob, at, {x: 20, y: 50}, [id], false, true);
  assert.equal(reset.pins![0].card!.titleGap, undefined);
});
