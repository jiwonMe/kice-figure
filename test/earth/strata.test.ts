import test from "node:test";
import assert from "node:assert/strict";
import {compileFigure, renderSVG} from "../../src/index.js";
import {horizonLayout, strataLayout, bedThickness} from "../../src/earth/strata-geometry.js";
import {
  draftStrata,
  makeStrata,
  splitBed,
  moveBoundaryPoint,
  splitContact,
  removeStrataPart,
  changeContact,
  addFragment,
  resizeSection,
  bedStyle,
  movedContact,
  strataSheet,
} from "../../src/earth/strata-edit.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";
import type {StrataMark} from "../../src/earth/strata-types.js";
const svg = async (m: StrataMark) =>
  renderSVG(compileFigure({figureVersion: 1, page: {width: 460, height: 300}, marks: [m]}));

test("blank section can be split twice, tilted, bowed and merged without gaps or independent edges", () => {
  const m = draftStrata(3, 7, 240, 180);
  const two = splitBed(m, 0, 77, 60)!.next;
  const three = splitBed(two, 1, 160, 133)!.next;
  const n = moveBoundaryPoint(three, 1, 0, 0, -19);
  const divided = splitContact(n, 1, 88)!;
  const edited = moveBoundaryPoint(divided.next, 1, 0, 43, 20);
  const {sections, contacts} = strataLayout(edited);
  assert.equal(contacts[1].controls[1].x, 131);
  assert.equal(contacts[1].at(240), 41);
  assert.equal(sections[0].bottom, sections[1].top);
  assert.equal(sections[1].top.at(131), contacts[1].controls[1].y);
  assert.equal(three.beds[0].bottom.endY, undefined);
  const merge = removeStrataPart(edited, "contact:1");
  assert.equal(merge.beds.length, 2);
  assert.equal(merge.beds[0].bottom.y, 133);
  assert.equal(removeStrataPart(edited, divided.key).beds[0].bottom.points?.length, 0);
  const anchors = drawingAnchors(edited);
  assert.ok(anchors.find((p) => p.key === "contact:1:1" && p.x === 131));
  const wide = resizeSection(edited, 480);
  assert.equal(wide.beds[0].bottom.points![0].x, 262);
});
test("drag constraints handle intersections between control points and preserve thin beds", () => {
  const m = draftStrata(3, 7, 180, 180, 20, 1.2, 3);
  const clamped = changeContact(m, 1, (h, t) => movedContact(h, t * 400));
  const width = strataLayout(clamped).sections[1].thickness;
  assert.ok(width.min >= 0 && width.max < 0.02);
  const a = horizonLayout({y: 0, points: [{x: 50, y: 50}]}, 100);
  const b = horizonLayout({y: 1, points: [{x: 50, y: 51}], smooth: false}, 100);
  assert.ok(bedThickness(a, b).min < 0);
  assert.throws(
    () =>
      strataLayout({
        ...m,
        beds: [
          {id: "one", bottom: a.profile},
          {id: "two", bottom: b.profile},
        ],
      }),
    /겹칩니다/,
  );
  assert.throws(() => horizonLayout({y: 1, amplitude: 1, wavelength: 0.1}, 100), /간격/);
  assert.throws(
    () =>
      horizonLayout(
        {
          y: 1,
          points: [
            {x: 45, y: 2},
            {x: 45, y: 3},
          ],
        },
        100,
      ),
    /경계점/,
  );
});
test("moving a point on a wavy contact changes the displayed elevation by exactly the drag delta", () => {
  const m = makeStrata(150, 140);
  const r = splitContact(m, 2, 54)!;
  const q = strataLayout(r.next).contacts[2].at(54);
  const next = moveBoundaryPoint(r.next, 2, 0, 3, 4);
  assert.ok(Math.abs(strataLayout(next).contacts[2].at(57) - q - 4) < 0.0001);
});
test("rock fragments keep a live reference to the sampled stratum through recoloring and removal", async () => {
  const m = makeStrata(163, 136);
  const {next, key} = addFragment(m, "B2", {x: 126, y: 165}, 30, 18, 18);
  const n = bedStyle(next, 1, "화강암");
  n.beds[1].pattern!.color = "#b1470a";
  const printed = await svg(n);
  assert.equal((printed.match(/#b1470a/g) ?? []).length, 2);
  assert.doesNotMatch(printed, /NaN|<image/);
  assert.equal(removeStrataPart(n, key).fragments!.length, 0);
  const reduced = removeStrataPart(n, "beds:B2");
  assert.equal(strataLayout(reduced).pieces[0].source.bed.id, "B1");
  assert.throws(() => strataLayout({...m, fragments: [{...next.fragments[0], source: "missing"}]}), /원래 지층/);
});
test("pasting names and elevations in one transaction checks all new contacts together", () => {
  const m = draftStrata(9, 7, 200, 180, 20, 1, 3);
  const sheet = strataSheet(m, ["mark"]);
  const changes = sheet.write({row: 0, col: 0}, [
    ["A", "135", "140"],
    ["B", "145", "150"],
  ]);
  assert.deepEqual(changes[0][0], ["mark"]);
  const next = changes[0][1] as StrataMark;
  assert.equal(next.beds[1].label?.text, "B");
  assert.equal(next.beds[1].bottom.endY, 150);
  assert.throws(() => sheet.write({row: 0, col: 1}, [["170"]]), /겹칩니다/);
  assert.equal(m.beds[0].bottom.y, 60);
});
