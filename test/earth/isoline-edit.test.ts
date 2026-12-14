import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure} from "../../src/index.js";
import {makeIsoline} from "../../src/earth/isoline/presets.js";
import {fieldLine, fieldLayout, hachurePath} from "../../src/earth/isoline/layout.js";
import type {IsolineMapMark as Field} from "../../src/earth/isoline/types.js";
import {
  addContourSite,
  addContourValue,
  duplicateContours,
  insertContourPoint,
  isoKnot,
  isoLine,
  isoValue,
  isoSite,
  isolinePart,
  nextValue,
  removeIsolinePart,
  siteLocation,
} from "../../src/earth/isoline/edit.js";
import {bindContourSite, contourActions} from "../../src/earth/isoline/actions.js";
import {lineSheet, knotSheet} from "../../src/earth/isoline/sheets.js";
const near = (a: number, b: number, tol = 0.012) => assert.ok(Math.abs(a - b) < tol, a + " / " + b);
const doc = (m: Field) => ({figureVersion: 1 as const, page: {width: 660, height: 353}, marks: [m]});
const make = () => makeIsoline(330, 176);
test("explicit splits preserve every curved segment, including last to first", () => {
  for (const [name, i, t] of [
    ["isolineMap", 1, 0.4],
    ["terrainMap", 2, 0.98],
    ["pressureMap", 1, 0.008],
  ] as const) {
    const m = makeIsoline(330, 176, 1, name);
    const a = fieldLine(m, m.lines[i]);
    const {next, key} = insertContourPoint(m, i, t);
    const b = fieldLine(next, next.lines[i]);
    assert.equal(b.knots.length, a.knots.length + 1);
    const part = isolinePart(next, key);
    assert(part?.kind === "isoNode");
    near(part.q.knots[part.j].x, a.ruler.at(t).x);
    near(part.q.knots[part.j].y, a.ruler.at(t).y);
    near(a.ruler.length, b.ruler.length, 0.05);
    for (let k = 0; k <= 100; k++) {
      const p = a.ruler.at(k * 0.01),
        q = b.ruler.at(k * 0.01);
      near(p.x, q.x, 0.09);
      near(p.y, q.y, 0.09);
    }
    assert.equal(insertContourPoint(m, i, 0).next, m);
    assert.equal(removeIsolinePart(next, key)!.lines[i].knots.length, a.knots.length);
  }
});
test("snap, slide, release and reattach keep stations at their printed location", () => {
  const m = make(),
    g = fieldLayout(m),
    a = g.sites[0];
  const l = g.lines[1],
    target = g.lines[2].ruler.at(0.4);
  const nearSite = siteLocation(g, target, 5);
  assert("line" in nearSite && nearSite.line === "L3");
  assert.deepEqual(siteLocation(g, {x: 2, y: 3}, 1), {x: 2, y: 3});
  const linked = siteLocation(g, target, 0, a.s.position);
  assert("line" in linked && linked.line === l.q.id);
  const added = addContourSite(m, nearSite);
  assert.equal(added.next.stations![2].id, "C");
  const off = bindContourSite(m, 0),
    r = fieldLayout(off).sites[0];
  near(r.x, a.x);
  near(r.y, a.y);
  assert("x" in r.s.position);
  const again = bindContourSite(off, 0, "*");
  assert.equal((again.stations![0].position as {line: string}).line, "L2");
  const free = removeIsolinePart(m, isoLine(1))!;
  const released = fieldLayout(free).sites[0];
  assert("x" in released.s.position);
  near(released.x, a.x);
  near(released.y, a.y);
  assert.deepEqual(free.stations![1], m.stations![1]);
  assert.equal(removeIsolinePart(m, isoSite(0))!.stations!.length, 1);
});
test("duplicate in place or step by an interval without sharing line or station IDs", () => {
  assert.equal(nextValue("−2.0℃", 0.5), "−1.5℃");
  assert.equal(nextValue("5460m", 60), "5520m");
  assert.equal(nextValue("8", -12), "−4");
  const m = make();
  for (const step of [true, false]) {
    const {next, keys} = duplicateContours(m, [2, 0, 2], step);
    assert.equal(next.lines.length, m.lines.length + 2);
    assert.deepEqual(keys, ["iso:5", "iso:6"]);
    assert.equal(new Set(next.lines.map((q) => q.id)).size, next.lines.length);
    assert.equal(next.lines[5].value, step ? "18" : "16");
    assert.deepEqual(next.stations, m.stations);
    assert.equal(next.lines[5].knots[2].x, m.lines[2].knots[2].x);
    compileFigure(assertFigureSchema(doc(next)));
  }
  const t = makeIsoline(330, 176, 1, "terrainMap");
  const cmds = contourActions(t, [isoLine(0), isoLine(2)]);
  const {next} = cmds.find((x) => x.icon === "hatch")!.run();
  for (const k of [0, 2]) assert(hachurePath(fieldLine(next, next.lines[k])));
  assert(!next.lines[1].hachures);
  assert.equal(removeIsolinePart(m, isoKnot(0, 3))?.lines[0].knots.length, m.lines[0].knots.length - 1);
});
test("label and coordinate sheets accept a rectangular paste atomically", () => {
  const q = make();
  delete q.lines[2].value;
  const n = addContourValue(q, 2, 0.75);
  assert.equal(n.next.lines[2].value, "16");
  const b = addContourValue(n.next, 2, 0.45);
  assert.deepEqual(b.next.lines[2].labels, [0.75, 0.45]);
  const m = removeIsolinePart(b.next, isoValue(2, 1))!;
  const base = ["marks", 0],
    at = {row: 0, col: 0};
  const s = lineSheet(m, base);
  const lines = s.write(at, [
    ["−5", "0, 100%", "1.25"],
    ["8", "50", ""],
  ])[0][1] as Field["lines"];
  assert.deepEqual(lines[0].labels, [0, 1]);
  assert.deepEqual(lines[1].labels, [0.5]);
  assert.throws(
    () =>
      s.write(at, [
        ["2", "47"],
        ["3", "101"],
      ]),
    /B2/,
  );
  assert.equal(m.lines[0].value, "12");
  const data = knotSheet(m, 1, base);
  assert.throws(() => data.write(at, [["3", "-"]]), /B1/);
  assert.throws(() => data.write(at, [["", "2"]]), /A1/);
  const pts = data.write(at, [
    ["5", "8"],
    ["33", "19"],
  ])[0][1] as Field["lines"][0]["knots"];
  assert.deepEqual(pts[1], {x: 33, y: 19});
});
