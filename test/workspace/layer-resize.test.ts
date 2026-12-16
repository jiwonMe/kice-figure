import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure} from "../../src/index.js";
import {at, node, type Change} from "../../src/workspace/figure-path.js";
import {makePendulum} from "../../src/physics/mechanics/pendulum-edit.js";
import {dragResize, layerResize, sizeAt, fitInside} from "../../src/workspace/layer-resize.js";
import {makeGlass} from "../../src/apparatus/glass-edit.js";
import {shapeOutline} from "../../src/drawing/free-drawing.js";

const rect = (x = 5, y = 10) => ({
  type: "rect",
  encode: {
    update: {
      x: {value: x},
      y: {value: y},
      width: {value: 40},
      height: {value: 20},
      strokeWidth: {value: 1.4},
      strokeDash: {value: [4, 2]},
    },
  },
});
const group = (marks: unknown[], x = 0, y = 0) => ({
  type: "group",
  encode: {update: {x: {value: x}, y: {value: y}}},
  marks,
});
const doc = (...marks: unknown[]) => assertFigureSchema({figureVersion: 1, page: {width: 680, height: 480}, marks});
function commit(input: unknown, changes: Change[]) {
  const copy = structuredClone(input);
  for (const [path, value] of changes) at(copy, path.slice(0, -1))[path.at(-1)!] = value;
  const schema = assertFigureSchema(copy);
  compileFigure(schema);
  return schema;
}
const frame = {x: 105, y: 60, w: 40, h: 20};
const boxes = new Map([
  ["0", frame],
  ["0.0", frame],
  ["1", {...frame, x: 205}],
]);
test("resizing at a corner handles proportional, from-centre and fractional distances", () => {
  const d = doc(group([rect()], 100, 50), rect(205, 60));
  const plan = layerResize(d, ["0", "1"], boxes)!;
  assert.equal(plan.uniform, false);
  assert.deepEqual(dragResize(plan, 1, 1, 10.2, 5), {x: 105, y: 60, w: 150, h: 25});
  assert.deepEqual(dragResize(plan, 1, 1, 10.2, 5, false, true, true), {x: 94.8, y: 55, w: 160.4, h: 30});
  assert.deepEqual(dragResize(plan, -1, -1, -70, -6, true), {x: 35, y: 50, w: 210, h: 30});
  const next = commit(d, plan.apply(dragResize(plan, 1, 0, 140, 0)));
  assert.equal(node(next, "0").encode.update.x.value, 95);
  assert.equal(node(next, "0.0").encode.update.x.value, 10);
  assert.equal(node(next, "0.0").encode.update.width.value, 80);
  assert.equal(node(next, "0.0").encode.update.height.value, 20);
  assert.equal(node(next, "1").encode.update.x.value, 305);
  assert.equal(node(d, "0.0").encode.update.width.value, 40);
  assert.deepEqual(plan.apply(plan.frame), []);
});
test("scaling children across parents uses the same page pivot and does not alter siblings", () => {
  const d = doc(group([rect(), rect(0, 0)], 100, 50), rect(205, 60));
  const plan = layerResize(d, ["0.0", "1"], boxes)!;
  const next = commit(d, plan.apply(dragResize(plan, -1, -1, -140, -20)));
  assert.deepEqual(node(next, "0.1"), node(d, "0.1"));
  assert.deepEqual(node(next, "0").encode, node(d, "0").encode);
  const enc = node(next, "0.0").encode.update;
  assert.deepEqual([enc.x.value, enc.y.value], [-135, -10]);
  assert.equal(node(next, "1").encode.update.x.value, 165);
  assert.deepEqual(enc.strokeDash.value, [8, 4]);
});
test("ellipse tangents follow independent axes but normalized paint positions stay put", () => {
  const shape = shapeOutline("ellipse", 105, 60, 40, 20);
  const stops = [{offset: 0.52, color: "#ccc"}];
  Object.assign(shape.shapes[0], {endFill: "#112233", colorStops: stops});
  const d = doc(shape),
    plan = layerResize(d, ["0"], boxes)!;
  const q = node(commit(d, plan.apply({...frame, w: 80, h: 10})), "0");
  assert.equal(q.x, 145);
  assert.equal(q.y, 60);
  const before = shape.shapes[0].knots[1],
    after = q.shapes[0].knots[1];
  assert.equal(after.x, before.x * 2);
  assert.equal(after.y, before.y / 2);
  assert.equal(after.out.y, before.out!.y / 2);
  assert.deepEqual(q.shapes[0].colorStops, stops);
});
test("scientific coordinates and data stay in their own units while the printed distances double", () => {
  const wave = {kind: "wave", id: "w", start: -1, end: 2, period: 3, crest: 0, offset: 1, amplitude: 2};
  const knot = {x: 0.5, y: 2, in: {x: -0.1, y: 0.3}, dot: 3.2, label: {text: "P", dx: -4, dy: 2}};
  const plot = {
    type: "signalPlot",
    x: 105,
    y: 60,
    xAxis: {unit: 40, min: -1, max: 4},
    yAxis: {unit: 20, max: 4},
    series: [wave, {id: "c", kind: "curve", knots: [{x: 0, y: 1}, knot]}],
  };
  const path = {
    type: "trajectory",
    x: 105,
    y: 60,
    arcs: [{id: "a", start: {x: -10, y: 0}, end: {x: 0, y: 10}, rise: 14, sway: -3}],
    points: [{arc: "a", at: 0.23, radius: 5, vector: {angle: 60, length: 22}}],
  };
  const chart = {
    type: "columnChart",
    x: 205,
    y: 60,
    width: 80,
    height: 20,
    max: 10,
    baseline: 1,
    series: [{id: "A"}],
    groups: [{at: 0.75, values: [{value: 7}]}],
  };
  const d = doc(group([plot, path]), chart);
  const plan = layerResize(d, ["0", "1"], boxes)!;
  assert.equal(plan.uniform, true);
  assert.deepEqual(plan.apply({...plan.frame, h: 35}), []);
  const next = commit(d, plan.apply(dragResize(plan, 1, 1, 140, 2)));
  const p = node(next, "0.0"),
    t = node(next, "0.1"),
    c = node(next, "1");
  assert.equal(p.xAxis.unit, 80);
  assert.equal(p.xAxis.max, 4);
  assert.deepEqual(p.series[0], wave);
  assert.deepEqual(p.series[1].knots[1], {...knot, dot: 6.4, label: {text: "P", dx: -8, dy: 4}});
  assert.equal(t.arcs[0].rise, 28);
  assert.equal(t.arcs[0].sway, -6);
  assert.equal(t.points[0].at, 0.23);
  assert.equal(t.points[0].vector.angle, 60);
  assert.equal(t.points[0].vector.length, 44);
  assert.equal(c.baseline, 1);
  assert.deepEqual(c.groups, chart.groups);
  assert.equal(c.width, 160);
});
test("glass dimensions change without changing the fraction filled or the sediment fraction", () => {
  const mark = makeGlass(198, 145);
  mark.vessels[0].burette = {height: 82, width: 18, lift: 20, level: 0.91};
  const d = doc(mark),
    plan = layerResize(d, ["0"], boxes)!;
  const q = node(commit(d, plan.apply({...frame, w: 120, h: 60})), "0");
  assert.equal(q.vessels[0].level, 0.62);
  assert.equal(q.vessels[1].bed.level, 0.38);
  assert.equal(q.vessels[1].measure.offset, 75);
  assert.equal(q.vessels[0].burette.height, 246);
  assert.equal(q.vessels[0].burette.level, 0.91);
  assert.equal(q.vessels[0].width, 333);
});

test("moving the frame numerically changes only the original position fields", () => {
  const d = doc({type: "drawingGuide", x: 5, y: 3, guides: [{from: {x: 0, y: 0}, to: {x: 11.123456789, y: 8}}]});
  const changes = layerResize(d, ["0"], boxes)!.apply({...frame, x: 0, y: 5});
  assert.deepEqual(changes, [
    [["marks", 0, "x"], -100],
    [["marks", 0, "y"], -52],
  ]);
});

test("locked, bound and missing layers decline the entire resize", () => {
  for (const m of [
    {...rect(), locked: true},
    group([{...rect(), locked: true}]),
    {...rect(), from: {data: "table"}},
    {type: "rect", encode: {update: {...rect().encode.update, width: {field: "w"}}}},
  ]) {
    assert.equal(layerResize({marks: [m, rect()]}, ["0", "1"], boxes), undefined);
  }
  assert.equal(layerResize(doc(rect(), rect()), ["0", "1"], new Map([["1", frame]])), undefined);
  assert.equal(layerResize(doc(group([rect()])), ["0", "0.0"], boxes), undefined);
  assert.equal(layerResize(doc(group([rect()])), ["0.0", "0"], boxes), undefined);
  assert.equal(layerResize(doc(rect()), ["0", "0"], boxes), undefined);
});

test("transform origin keeps each of the nine reference points fixed and page-fit respects the aspect ratio", () => {
  for (let index = 0; index < 9; index++) {
    const u = (index % 3) / 2,
      v = Math.floor(index / 3) / 2;
    const q = sizeAt(frame, 140, 70, index);
    assert.equal(q.x + q.w * u, frame.x + frame.w * u);
    assert.equal(q.y + q.h * v, frame.y + frame.h * v);
  }
  const target = fitInside(frame, {width: 180, height: 250});
  assert.deepEqual(target, {x: 11.25, y: 85.625, w: 157.5, h: 78.75});
  const tiny = fitInside(frame, {width: 10, height: 12});
  assert(tiny.w > 0 && tiny.h > 0 && tiny.x > 0 && tiny.y > 0);
});
test("scale a pendulum, including its independent rope, height reference and dots, without changing swing angles", () => {
  const m = makePendulum(125, 163);
  m.positions[1].ropeDash = [6, 3];
  m.positions[1].ropeWidth = 1.4;
  m.heights![0].to = 108;
  m.vertical = {square: 12};
  const original = doc(m);
  const plan = layerResize(original, ["0"], boxes)!;
  assert(plan.single && plan.uniform);
  const result = commit(original, plan.apply(sizeAt(frame, 80, 40, 4)));
  const updated = node(result, "0");
  assert.equal(updated.length, 392);
  assert.equal(updated.positions[0].angle, -39);
  assert.equal(updated.positions[1].dot, 7.2);
  assert.equal(updated.positions[1].ropeWidth, 2.8);
  assert.deepEqual(updated.positions[1].ropeDash, [12, 6]);
  assert.equal(updated.heights[0].to, 216);
  assert.equal(updated.vertical.square, 24);
});
