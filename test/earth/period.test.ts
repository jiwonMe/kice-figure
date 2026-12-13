import assert from "node:assert/strict";
import test from "node:test";
import {periodLayout} from "../../src/earth/period-geometry.js";
import {
  makePeriod,
  makeColumn,
  moveBoundary,
  splitPeriod,
  addPeriodRow,
  removePeriodPart,
  resizeDomain,
  periodSheet,
} from "../../src/earth/period-edit.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";

test("a single scale links coincident boundaries until one is detached", () => {
  const m = makePeriod(310, 210);
  const linked = moveBoundary(m, 0, 0, 67);
  assert.equal(linked.rows[0].periods[0].end, 67);
  assert.equal(linked.rows[1].periods[2].end, 67);
  const far = moveBoundary(linked, 0, 0, 120);
  assert.ok(far.rows[0].periods[0].end! < 73);
  assert.equal(periodLayout(far).rows[1].periods[3].to, 73);
  const detached = moveBoundary(m, 1, 2, 54, true);
  assert.equal(detached.rows[0].periods[0].end, 59);
  const snap = moveBoundary(detached, 1, 2, 59.07);
  assert.deepEqual(snap, m);
  const split = splitPeriod(m, 1, 1);
  assert.deepEqual(removePeriodPart(split.next, split.key), m);
  const {next, key} = addPeriodRow(m, 1);
  assert.deepEqual(removePeriodPart(next, key), m);
  assert.equal(periodLayout(next).rows[2].periods[2].to, 59);
});
test("merged headings cover consecutive rows and keep their label on delete", () => {
  const m = makePeriod(260, 160);
  m.rows[0].titleSpan = 2;
  delete m.rows[1].title;
  const {rows} = periodLayout(m);
  assert.equal(rows[0].title!.height, 108);
  assert.equal(rows[1].title, undefined);
  const n = removePeriodPart(m, "row:0");
  assert.deepEqual(n.rows[0].title, m.rows[0].title);
  assert.equal(n.rows[0].titleSpan, 1);
  m.rows[1].title = {text: "겹침"};
  assert.throws(() => periodLayout(m), /overlapping/);
});
test("vertical time scales preserve printed positions when the domain changes", () => {
  const m = makeColumn(240, 180),
    a = periodLayout(m);
  const next = resizeDomain(m, -50, 550),
    b = periodLayout(next);
  assert.equal(b.ticks[1].t.at, 82);
  assert.equal(a.ticks[1].start.y, b.ticks[1].start.y);
  assert.equal(a.rows[0].periods[2].rect.height, b.rows[0].periods[2].rect.height);
  assert.throws(() => resizeDomain(m, 3, 3));
  const sheet = periodSheet(m, 0, ["marks", 1]);
  assert.throws(() => sheet.write({row: 1, col: 1}, [["200"]]), /경계/);
  assert.throws(() => sheet.write({row: 1, col: 1}, [[""]]), /숫자/);
  const [[path, rows]] = sheet.write({row: 1, col: 0}, [["-1", "75", "층 A", "#aaa"]]);
  assert.deepEqual(path, ["marks", 1, "rows"]);
  assert.deepEqual((rows as typeof m.rows)[0].periods[1], {
    ...m.rows[0].periods[1],
    end: 75,
    fill: "#aaa",
    label: {...m.rows[0].periods[1].label, text: "층 A"},
  });
  assert.equal(m.rows[0].periods[1].end, 66);
});
test("upright writing, hatching and external leaders remain native and editable", async () => {
  const m = makePeriod(300, 240);
  m.rows[0].periods[0].upright = true;
  const {rows} = periodLayout(m);
  assert.equal(rows[0].periods[0].label!.text, "고\n생\n대");
  assert.equal(m.rows[0].periods[0].label!.text, "고생대");
  const svg = await renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, marks: [m, makeColumn(200, 180)]})));
  assert.match(svg, /clipPath/);
  assert.doesNotMatch(svg, /NaN|<image/);
  const row = m.rows[1];
  row.periods[0].end = row.periods[1].end;
  assert.throws(() => periodLayout(m), /increase/);
});
