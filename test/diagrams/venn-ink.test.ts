import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG, type SetDiagramMark} from "../../src/index.js";
import {regionAnchor} from "../../src/diagrams/set-diagram.js";
import {paintRegion, removeVennPart, arrangeSets} from "../../src/diagrams/venn-edit.js";
import {encloseSets, membersAt, universeSpan} from "../../src/diagrams/venn-universe.js";

const figure = (mark: SetDiagramMark) => ({figureVersion: 1 as const, page: {width: 530, height: 225}, marks: [mark]});
const m: SetDiagramMark = {
  type: "setDiagram",
  sets: [
    {x: 100, y: 105, rx: 60, ry: 60, name: "A"},
    {x: 168, y: 105, rx: 60, ry: 60, name: "B"},
  ],
  regions: [],
};
const b = {...m, universe: encloseSets(m)};

test("the membership brush keeps outside symbols and descriptions while erasing hatching", async () => {
  assert.equal(membersAt(m, {x: 20, y: 36}), undefined);
  assert.equal(membersAt(b, {x: 15, y: 20}), undefined);
  assert.deepEqual(membersAt(b, {x: 245, y: 33}), []);
  assert.deepEqual(membersAt(b, {x: 122, y: 114}), ["A", "B"]);
  assert.deepEqual(membersAt(b, {x: 62, y: 93}), ["A"]);
  const outside = paintRegion(b, [], "right")!.next;
  const label = paintRegion(outside, [], "label")!.next;
  const anchor = regionAnchor(label.sets, label.regions[0], label.universe)!;
  assert.deepEqual(membersAt(label, anchor), []);
  assert.equal(label.regions[0].label, "㉠");
  assert.equal(removeVennPart(label, "universe"), label);
  assert.throws(() => assertFigureSchema(figure({...m, regions: [{members: [], label: "X"}]})));
  const visible = {...label, legend: {x: 275, y: 35, width: 244, hideTitle: true, membershipLabels: true}};
  const svg = await renderSVG(compileFigure(assertFigureSchema(figure(visible))));
  assert.match(svg, /어느 집합에도 속하지 않음/);
  assert.doesNotMatch(svg, /〈범 례〉/);
  const erased = paintRegion(label, [], "erase")!.next;
  assert.deepEqual(erased.regions[0], {members: [], angles: [], label: "㉠"});
  assert.deepEqual(outside.regions[0].angles, [45]);
  assert.deepEqual(paintRegion(outside, [], "erase")!.next, b);
  assert.deepEqual(removeVennPart(b, "universe"), m);
});

test("round corners, direction and the circle interiors bound complement hatching", () => {
  const frame = {x: 1, y: 2, width: 200, height: 60, cornerRadius: 15};
  assert.deepEqual(universeSpan(frame, {x: 0, y: 25}, {x: 1, y: 0}), [1, 201]);
  assert.deepEqual(universeSpan(frame, {x: 0, y: 2}, {x: 1, y: 0}), [16, 186]);
  assert.deepEqual(universeSpan(frame, {x: 0, y: 5}, {x: 1, y: 0}), [7, 195]);
  assert.deepEqual(universeSpan(frame, {x: 32, y: 0}, {x: 0, y: -1}), [-62, -2]);
  assert.equal(universeSpan(frame, {x: 0, y: -10}, {x: 1, y: 0}), undefined);
  const mark = {...b, hatchStep: 12, regions: [{members: [], angles: [0]}]};
  const root = compileFigure(figure(mark));
  const group = root.marks![0] as any;
  const path = group.marks.find((q: any) => q.type === "path").encode.update.path.value as string;
  const segments = Array.from(path.matchAll(/M([\d.-]+),([\d.-]+)L([\d.-]+),([\d.-]+)/g));
  assert(segments.length > 10);
  for (const [, x1, y1, x2, y2] of segments) {
    assert.equal(y1, y2);
    for (const r of [0.01, 0.5, 0.99]) assert.deepEqual(membersAt(b, {x: +x1 * (1 - r) + +x2 * r, y: +y1}), []);
  }
});

test("arranging sets keeps exact region membership, symbol order and relative frame", () => {
  const one = paintRegion(b, ["A", "B"], "label")!.next;
  const both = paintRegion(one, ["B", "A"], "cross")!.next;
  const next = paintRegion(both, ["B"], "label")!.next;
  const layout = arrangeSets(next);
  assert.equal(layout.regions.length, 2);
  assert.equal(layout.regions[1].label, "㉡");
  assert.deepEqual(layout.regions[0].angles, [45, -45]);
  assert.equal(layout.sets[0].y, layout.sets[1].y);
  assertFigureSchema(figure(layout));
});
