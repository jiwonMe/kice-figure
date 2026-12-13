import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG, type SetDiagramMark} from "../../src/index.js";
import {regionAnchor, setTitlePosition} from "../../src/diagrams/set-diagram.js";
import {addRegion, addSet, removeVennPart, replaceSets, vennSheet} from "../../src/diagrams/venn-edit.js";

const m: SetDiagramMark = {
  type: "setDiagram",
  sets: [
    {name: "A", x: 80, y: 100, rx: 70, ry: 50},
    {name: "B", x: 170, y: 100, rx: 70, ry: 50},
  ],
  regions: [
    {members: ["A", "B"], angles: [], notes: [{text: "공통", circle: 20}]},
    {members: ["A"], label: "a"},
  ],
  titles: {},
};

test("set captions track the perimeter and disappearing intersections retain their notes", async () => {
  const r = m.regions[0],
    a = regionAnchor(m.sets, r)!;
  assert.ok(Math.abs(a.x - 125) < 1e-5 && Math.abs(a.y - 100) < 1e-5);
  assert.deepEqual(setTitlePosition({...m.sets[0], titleAngle: 90}), {x: 150, y: 100});
  const apart = structuredClone(m);
  apart.sets[1].x += 70;
  assert.equal(regionAnchor(apart.sets, r), undefined);
  const render = (s: SetDiagramMark) =>
    renderSVG(compileFigure(assertFigureSchema({figureVersion: 1, width: 500, height: 230, marks: [s]})));
  assert.doesNotMatch(await render(apart), /공통/);
  apart.sets[1].x -= 60;
  assert.match(await render({...apart, x: 24, y: 10}), /공통/);
  assert.ok(Math.abs(regionAnchor(apart.sets, r)!.x - a.x - 5) < 1e-5);
});
test("a paste swaps names in a single operation and rejects invalid radii and collisions", () => {
  const sheet = vennSheet(m, ["marks", 0]);
  const [[_, v]] = sheet.write({row: 0, col: 0}, [["B"], ["A"]]);
  const n = v as SetDiagramMark;
  assert.deepEqual(
    n.regions.map((r) => r.members),
    [["B", "A"], ["B"]],
  );
  assert.equal(m.regions[1].members[0], "A");
  assert.throws(() => sheet.write({row: 0, col: 0}, [["B"]]), /이름/);
  assert.throws(() => sheet.write({row: 0, col: 3}, [["0"]]), /D1/);
  assert.throws(() => replaceSets(m, m.sets.slice(0, 1)), /이름/);
  const added = addSet(m);
  assert.equal(added.next.sets[2].name, "C");
  const more = addRegion(added.next, 2);
  assert.deepEqual(removeVennPart(more.next, added.key), m);
  assert.deepEqual(removeVennPart(m, "set:1").regions, [m.regions[1]]);
});
