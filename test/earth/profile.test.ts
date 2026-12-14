import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {applyResult, parseResult} from "../../src/assistant/patch.js";
import {makeProfile} from "../../src/earth/profile/presets.js";
import {
  profileGeometry,
  checkProfile,
  levelY,
  elevationAt,
  crossing,
  linear,
} from "../../src/earth/profile/geometry.js";
import {profileLabels} from "../../src/earth/profile/layout.js";
import {profileTrack, flowGeometry} from "../../src/earth/profile/flow.js";
import {moveSites, moveLevels, addLevel, moveControl} from "../../src/earth/profile/edit.js";
import {splitSlope, removeSites, plantSite} from "../../src/earth/profile/topology.js";
import {editWind, automaticWind, clearWind, addWind} from "../../src/earth/profile/wind-edit.js";
import type {TerrainProfileMark as Profile} from "../../src/earth/profile/types.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";
import {layerResize} from "../../src/workspace/layer-resize.js";
import {sectionY} from "../../src/graphics/cubic.js";

const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, a + " ≠ " + b);
const doc = (m: Profile) => ({figureVersion: 1 as const, page: {width: 550, height: 330}, marks: [m]});
const hill = () => makeProfile(268, 150);
const levels = () => makeProfile(268, 150, 1, "profileLevels");
const sample = () =>
  JSON.parse(
    readFileSync(
      new URL(
        "../examples/reference/2025-CSAT-earth2-Q19-F01.figure.json",
        import.meta.resolve("kice-figure/schema/figure-v1.schema.json"),
      ),
      "utf8",
    ),
  ).marks[0] as Profile;
const render = (m: Profile) => renderSVG(compileFigure(assertFigureSchema(doc(m))));
const arrows = (m: Profile) => flowGeometry(m, profileGeometry(m));

test("a labelled site owns its altitude, attached guide, callout and anchoring point", async () => {
  const m = addLevel(hill(), "B");
  const raised = moveSites(m, ["B"], 15, -22);
  const g = profileGeometry(raised);
  near(g.levels[0].value, 1850);
  near(g.levels[0].x, g.knots[1].x);
  near(levelY(raised, 1850), g.knots[1].y);
  near(elevationAt(raised, g.knots[1].y), 1850);
  assert.equal(profileLabels(raised).find((c) => c.path[2] === "measure")?.label.text, "1850 m");
  assert.equal(raised.points[1].measure?.label?.text, "{고도} m");
  assert.ok(drawingAnchors(raised).some((p) => p.key === "site:B"));
  const next = moveLevels(raised, [0], 1730);
  near(next.points[1].elevation, 1730);
  const detached = removeSites(next, ["B"]);
  assert.deepEqual(detached.levels, [{elevation: 1730, label: {text: "{고도}"}}]);
  assert.equal(removeSites(detached, ["C"]), detached);
  assert.doesNotMatch(await render(next), /NaN|Infinity|\{고도\}|data-gizmo|<image/);
});
test("a drag snaps to independent levels and constrains a multi-selection as one rigid set", () => {
  const m = addLevel(addLevel(hill(), "B"), 1500);
  const g = profileGeometry(m);
  const snapped = moveSites(m, ["B"], 3, 8, {snap: 4});
  near(snapped.points[1].elevation, 1500);
  const locked = moveSites(m, ["B"], 3, 8, {shift: true});
  near(locked.points[1].at, 0.5);
  const next = moveSites(m, ["A", "B"], 600, -120);
  checkProfile(next);
  near(next.points[1].elevation, 2000);
  near(next.points[0].elevation, 400);
  assert.ok(next.points[1].at < next.points[2].at);
  near(next.points[1].at - next.points[0].at, 0.42);
  assert.deepEqual(profileGeometry(m).knots, g.knots, "input stays unchanged");
});
test("guides terminate at first/last intersections including plateaus and follow the chosen site", () => {
  let m = levels();
  m.points[2].elevation = m.points[3].elevation = 1;
  m.levels = [
    {site: "B"},
    {elevation: 1, reach: "first"},
    {elevation: 1, reach: "last"},
    {elevation: 1, reach: "edge"},
  ];
  const {levels: lines, knots, slopes} = profileGeometry(m);
  near(lines[0].x, knots[2].x);
  near(lines[1].x, sectionX(0));
  near(lines[2].x, knots[3].x);
  near(lines[3].x, m.width);
  near(crossing(slopes[2], lines[1].y)!.x, knots[2].x);
  near(crossing(slopes[2], lines[1].y, true)!.x, knots[3].x);
  function sectionX(i: number) {
    return crossing(slopes[i], levelY(m, 1))!.x;
  }
});
test("inserting a knot on either side of a ridge keeps the printed cubic and crossing arrows intact", () => {
  const m = sample();
  const g = profileGeometry(m),
    winds = arrows(m);
  assert.equal(winds.length, 9);
  assert.equal(winds.filter((f) => f.last !== f.i).length, 2);
  for (const [i, s] of g.slopes.entries()) {
    for (const t of [0.082, 0.47, 0.95]) {
      const edited = splitSlope(m, i, t);
      const next = profileGeometry(edited);
      assert.equal(next.knots.length, g.knots.length + 1);
      for (let j = 0; j <= 25; j++) {
        const q = s.segment.at(j / 25);
        near(sectionY(next.knots, q.x), q.y, 1e-5);
      }
      const wind = arrows(edited);
      assert.equal(wind.length, winds.length);
      for (const [j, a] of wind.entries()) {
        for (const key of ["tip", "tail"] as const) {
          near(a[key].x, winds[j][key].x, 0.08);
          near(a[key].y, winds[j][key].y, 0.08);
        }
      }
      checkProfile(removeSites(edited, [edited.points[i + 1].id]));
    }
  }
  for (const ids of [["C"], ["A", "E"], ["D"], ["B", "D", "E"], ["B", "C", "A"]]) checkProfile(removeSites(m, ids));
});
test("a blank ridge accepts clicked points and handles, including a tight or horizontal slope", async () => {
  const blank = makeProfile(240, 177, 1, "flatProfile");
  const m = plantSite(blank, {x: 196, y: 34});
  assert.equal(m.points.length, 3);
  assert.equal(m.points[1].label?.text, "C");
  assert.equal(plantSite(m, {x: 196, y: 57}), m);
  const flat = moveControl(m, 0, "outgoing", {x: 75, y: 73}, true);
  near(flat.points[0].outgoing!.rise, 0);
  const steep = moveControl(m, 1, "incoming", {x: -54, y: 189});
  assert.deepEqual(steep.points[1].incoming, {run: 1, rise: 1});
  assert.match(await render(steep), /<path/);
  const segment = hill();
  segment.points[0].outgoing = linear;
  segment.points[1].incoming = linear;
  const {knots, slopes} = profileGeometry(segment);
  near(slopes[0].segment.at(0.5).x, (knots[0].x + knots[1].x) / 2);
});
test("wind endpoints track the surface, reverse independently from the gap and cross a peak", () => {
  const m = hill(),
    g = profileGeometry(m),
    track = profileTrack(g);
  const [a, b] = arrows(m);
  const raised = editWind(m, a, "gap", {x: a.mid.x + a.mid.normal.x * 16, y: a.mid.y + a.mid.normal.y * 16});
  near(arrows(raised)[0].gap, a.gap + 16);
  near(arrows(raised)[1].gap, b.gap);
  const extended = editWind(clearWind(m, 1, 0), a, "end", track.at(track.along(1, 0.5)));
  const e = arrows(extended)[0];
  assert.equal(e.last, 1);
  near(e.end, 0.5, 1e-3);
  const reversed = arrows({...extended, wind: {direction: "left"}})[0];
  assert.deepEqual(reversed.tail, e.tip);
  const shifted = editWind(extended, e, "start", track.at(track.along(1, 0.14)));
  assert.equal(arrows(shifted)[0].i, 1);
  assert.equal(arrows(clearWind(shifted, 1, 0)).length, 0);
  assert.equal(arrows(automaticWind(shifted)).length, 2);
  const added = addWind({...m, wind: undefined}, 1);
  assert.equal(arrows(added).length, 1);
  assert.equal(arrows(added)[0].i, 1);
});
test("print resizing scales paper units but leaves elevations, slopes and span fractions unchanged", () => {
  const m = sample();
  m.groundDash = [4, 3];
  const plan = layerResize(doc(m), ["0"], new Map([["0", {x: m.x, y: m.y, w: m.width, h: m.height}]]))!;
  const next = plan.apply({x: 0, y: 0, w: m.width * 2, h: m.height * 2})[0][1] as Profile;
  near(next.ceiling, m.ceiling);
  near(next.points[2].elevation, m.points[2].elevation);
  assert.deepEqual(next.points[2].incoming, m.points[2].incoming);
  assert.deepEqual(next.groundDash, [8, 6]);
  for (const [i, a] of arrows(next).entries()) {
    const b = arrows(m)[i];
    near(a.gap, 2 * b.gap);
    near(a.start, b.start);
    near(a.tip.x, 2 * b.tip.x, 0.05);
  }
});
test("malformed point order, height ranges, dangling guides and backwards wind spans fail before SVG rendering", () => {
  const m = hill();
  for (const update of [
    {ceiling: 0},
    {datum: 100},
    {points: [m.points[1], m.points[0]]},
    {levels: [{site: "Z"}]},
    {points: [m.points[0], {...m.points[1], id: "A"}]},
    {points: [m.points[0], {...m.points[1], arrows: [{start: 0.84, end: 0.65}]}, m.points[2]]},
  ]) {
    assert.throws(() => compileFigure(assertFigureSchema(doc({...m, ...update}))));
  }
});
test("the assistant can make and edit an altitude without redrawing the ridge or substituting a bitmap", async () => {
  const task = "산을 넘는 바람과 단열 변화 지형 단면도를 그리고 높이를 표시";
  const presets = relatedPresets(task);
  assert.ok(presets.includes("terrainProfile"));
  const create = () => hill();
  const scope = {selected: ["0"]};
  const made = applyResult(
    {figureVersion: 1, marks: []},
    parseResult('{"preset":"terrainProfile"}'),
    {},
    new Map(),
    create,
  ).doc;
  const guide = operationGuide({doc: made, scope, task, presets, create});
  assert.match(guide, /datum/);
  const adjusted = applyResult(
    made,
    parseResult('{"patch":[{"op":"replace","path":"/marks/0/points/1/elevation","value":1350}]}'),
    scope,
    new Map(),
    create,
  ).doc;
  const n = adjusted.marks![0] as Profile;
  near(n.points[1].elevation, 1350);
  assert.equal(profileLabels(n).find((p) => p.path[2] === "measure")!.label.text, "1350 m");
  assert.doesNotMatch(await render(n), /<image/);
});
