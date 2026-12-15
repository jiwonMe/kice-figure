import {test} from "node:test";
import assert from "node:assert/strict";
import {compileFigureAsync, renderSVG} from "../../src/index.js";
import {assertFigureSchema} from "../../src/validate.js";
import {cropElement, elementDraft, placeElement} from "../../src/workspace/layer-element.js";
import {placeInFrame} from "../../src/workspace/layer-resize.js";
import {canUngroup, editLayers} from "../../src/workspace/layer-selection.js";
import {dial, ramp, lensPair, markets, swingPair, starterTools} from "../../src/authoring/custom/examples.js";
import {linkedObject, isLinked, retune, detach} from "../../src/authoring/custom/object.js";

const page = {width: 660, height: 353};
const center = {x: 330, y: 176.5};
test("shared values stay on ordinary groups and never enter the compiled artwork", async () => {
  for (const spec of starterTools) {
    const {mark} = linkedObject(spec, center, page);
    assert(canUngroup(mark));
    const doc = assertFigureSchema(JSON.parse(JSON.stringify({figureVersion: 1, page, marks: [mark]})));
    const compiled = await compileFigureAsync(doc);
    assert(!JSON.stringify(compiled).includes("$state"));
    const svg = await renderSVG(compiled);
    assert(!/<image |\b(?:NaN|Infinity)\b/.test(svg));
    assert(isLinked(doc.marks![0]));
    assert.deepEqual(doc.marks![0].parameters, mark.parameters);
    const ungrouped = editLayers(doc, ["0"], new Set(), "ungroup")!;
    assert.equal(ungrouped.doc.marks!.length, mark.marks.length);
    assert.deepEqual(detach(mark).marks, mark.marks);
  }
});
test("copying, resizing, saving and reusing an object retains its coordinate system and independent state", () => {
  const {mark} = linkedObject(dial, center, page);
  const doc = assertFigureSchema({figureVersion: 1, page, marks: [mark]});
  const copy = editLayers(doc, ["0"], new Set(), "duplicate", 25)!.doc.marks![1];
  assert(isLinked(copy));
  const scaled = placeInFrame(copy, {x: 12, y: 8, w: 300, h: 300}, {x: 10, y: 12, w: 150, h: 150}, {x: 0, y: 0});
  assert.equal(scaled.parameters.scale, mark.parameters.scale / 2);
  const moved = retune(scaled, {n: 12}).mark;
  assert.equal(mark.parameters.spec.state.n, 8);
  const last = retune(moved, {target: 11}).mark;
  assert.equal(retune(last, {n: 5}).mark.parameters.spec.state.target, 5);
  assert.throws(() => retune(mark, {target: 9}), /바늘/);
  assert.deepEqual(moved.encode, scaled.encode);
  const [disk] = moved.marks;
  assert(disk.type === "radialDiagram");
  assert(Math.abs(disk.radius - mark.parameters.scale * 72) < 0.00001);
  assert.equal(disk.bands[0].slices.length, 12);
  const saved = cropElement(elementDraft(doc, ["0"], new Set()), {x: 190, y: 36.5, w: 280, h: 280});
  const placed = placeElement({...doc, marks: []}, saved, {x: 208, y: 200}).doc.marks![0];
  assert(isLinked(placed));
  const changed = retune(placed, {show: false}).mark;
  assert.equal(changed.marks.length, 2);
  assert.deepEqual(changed.encode, placed.encode);
  assert(!isLinked(elementDraft(doc, ["0"], new Set(["0.1"])).marks![0]));
});
test("group properties preserve manual labels, moves and stacking order and refuse conflicting edits", () => {
  const {mark} = linkedObject(dial, center, page);
  const [disk, needle, hub] = mark.marks;
  assert(disk.type === "radialDiagram" && needle.type === "drawingGuide" && hub.type === "symbol");
  disk.x += 9;
  disk.bands[0].slices[0].label!.text = "가";
  mark.marks = [hub, disk, needle];
  const q = retune(mark, {n: 12, show: false}).mark;
  const [top, back] = q.marks;
  assert(back.type === "radialDiagram");
  assert.deepEqual(top, hub);
  assert.equal(back.x, disk.x);
  assert.equal(back.bands[0].slices[0].label!.text, "가");
  assert.equal(back.bands[0].slices.length, 12);
  assert.throws(() => retune(q, {first: 3}), /직접 수정/);
  disk.locked = true;
  assert.throws(() => retune(mark, {n: 5}), /잠긴/);
  assert.throws(() => retune(mark, {n: 17}), /칸 수/);
});
test("a single inspector edit updates both aligned charts and both lenses at the current print scale", () => {
  const {mark} = linkedObject(ramp, center, page);
  const [a, , b] = retune(mark, {t: 5}).mark.marks;
  assert(
    a.type === "signalPlot" && b.type === "signalPlot" && a.series[0].kind === "curve" && b.series[0].kind === "curve",
  );
  assert.equal(a.series[0].knots[1].x, 5);
  assert.equal(b.series[0].knots[1].x, 3);
  assert.equal(a.xAxis.unit, b.xAxis.unit);
  for (const v of [1, 5])
    for (const f of [6, 12])
      for (const t of [1, 6]) {
        const [first, , second] = retune(mark, {v, f, t}).mark.marks;
        assert(first.type === "signalPlot" && second.type === "signalPlot");
        assert.equal(first.xAxis.unit, a.xAxis.unit);
        assert.equal(first.yAxis.unit, a.yAxis.unit);
        assert.equal(second.yAxis.unit, a.yAxis.unit);
        assert.equal(first.y, a.y);
        assert.deepEqual(
          first.yAxis.ticks?.map((row) => row.at),
          [v, f],
        );
      }
  const lens = linkedObject(lensPair, center, page).mark;
  for (const profile of ["convex", "concave"])
    for (const distance of [15, 20, 38, 40]) {
      const [u, , v] = retune(lens, {profile, distance}).mark.marks;
      assert(u.type === "opticalBench" && v.type === "opticalBench");
      assert.equal(u.parts[0].profile, profile);
      assert.deepEqual(u.parts, v.parts);
      assert.equal(u.y, v.y);
      assert.equal(u.construction!.showImage, false);
      assert.equal(v.construction!.showRays, true);
    }
  const market = linkedObject(markets, center, page).mark;
  assert.equal(retune(market, {amount: 3.5}).mark.marks.length, 4);
});
test("the pivot of each pendulum and the neighbouring drawing stay fixed at every available angle", () => {
  const {mark} = linkedObject(swingPair, center, page);
  const [left, , right] = mark.marks;
  assert(left.type === "pendulum" && right.type === "pendulum");
  for (let first = 15; first <= 65; first++) {
    const q = retune(mark, {first}).mark;
    const [a, , b] = q.marks;
    assert(a.type === "pendulum" && b.type === "pendulum");
    assert.deepEqual(q.encode, mark.encode);
    assert.equal(a.x, left.x);
    assert.equal(a.y, left.y);
    assert.equal(a.length, left.length);
    assert.equal(a.length, b.length);
    assert.equal(a.positions[0].angle, -first);
    assert.equal(a.positions[2].angle, first);
    assert.deepEqual(b, right);
  }
});
