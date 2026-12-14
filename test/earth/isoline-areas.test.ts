import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {
  addStudyArea,
  combineStudyLabels,
  duplicateStudyAreas,
  removeStudyArea,
  splitStudyLabels,
} from "../../src/earth/isoline/areas.js";
import {makeIsoline} from "../../src/earth/isoline/presets.js";
import {studyRing, studyLayout} from "../../src/graphics/study-area.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";
import {layerResize} from "../../src/workspace/layer-resize.js";
import {relatedPresets} from "../../src/assistant/native.js";
import type {IsolineMapMark as Field} from "../../src/earth/isoline/types.js";

const make = () => makeIsoline(330, 176, 1, "studyAreas");
const doc = (m: Field) => ({figureVersion: 1 as const, page: {width: 660, height: 353}, marks: [m]});
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-5, a + " ≉ " + b);
test("a rotated comparison ellipse keeps the end of a leader on its rim", () => {
  for (const angle of [0, 12, -40, 32, 90, 164]) {
    const q = studyRing({id: "A", rx: 70, ry: 31, x: 75, y: 89, angle}, 20);
    assert.equal(q.dock({x: 75, y: 89}), undefined);
    for (const p of [
      {x: 225, y: 45},
      {x: 82, y: -65},
      {x: -130, y: 230},
    ]) {
      const hit = q.dock(p)!;
      const {u, v} = q.param(hit);
      near(Math.hypot(u, v), 1);
      near((hit.x - q.x) * (p.y - q.y), (hit.y - q.y) * (p.x - q.x));
    }
    const datum = studyRing({...q.area, port: 90}, 20);
    assert.deepEqual(datum.dock({x: 155, y: 310}), datum.port(90));
  }
});
test("shared labels can split again or survive deletion of their owner", () => {
  const m = make();
  const fresh = addStudyArea(m, {x: 350, y: 195}, 32, 18).next;
  assert.equal(fresh.areas![2].id, "C");
  const q = combineStudyLabels(fresh, [0, 1, 2]).next.areas!;
  const g = studyLayout(q, 19);
  assert.equal(g.leaders.length, 3);
  assert.equal(g.labels.length, 1);
  assert.ok(g.leaders.every((v) => v.end === g.labels[0].joint));
  const r = removeStudyArea(q, 0);
  const h = studyLayout(r, 19);
  near(g.labels[0].x, h.labels[0].x);
  near(g.labels[0].y, h.labels[0].y);
  assert.equal(h.leaders.length, 2);
  assert.equal(h.labels[0].label.text, "A");
  assert.equal(r[1].share, "B");
  assert.deepEqual(
    studyLayout(splitStudyLabels(q, [2]), 19).labels.map((l) => l.label.text),
    ["A", "B", "C"],
  );
  assert.throws(() => studyLayout([{...q[0], share: "A"}], 19), /연결/);
  assert.throws(() => studyLayout([{...q[0], share: "Z"}], 19), /연결/);
  assert.throws(() => studyLayout([q[0], q[0]], 19), /중복/);
});
test("duplicating one or more ellipses keeps label groups separate and supports accurate resizing", async () => {
  const m = combineStudyLabels(make(), [0, 1]).next;
  const a = m.areas![0];
  a.label!.joint = {dx: 15, dy: 12};
  a.dash = [5, 3];
  a.port = 60;
  assert.equal(duplicateStudyAreas(m, [1]).next.areas![2].share, undefined);
  const q = duplicateStudyAreas(m, [0, 1]).next;
  assert.equal(q.areas![3].share, "C");
  assert.ok(drawingAnchors(q).some((a) => a.key === "area:A"));
  const plan = layerResize(doc(m), ["0"], new Map([["0", {x: m.x, y: m.y, w: m.width, h: m.height}]]))!;
  const r = plan.apply({x: 0, y: 0, w: m.width * 2, h: m.height * 2})[0][1] as Field;
  const t = r.areas![0];
  near(t.rx, a.rx * 2);
  near(t.ry, a.ry * 2);
  assert.deepEqual(t.label!.joint, {dx: 30, dy: 24});
  assert.deepEqual(t.dash, [10, 6]);
  assert.equal(t.port, 60);
  assert.equal(t.angle, a.angle);
  assert.doesNotMatch(await renderSVG(compileFigure(assertFigureSchema(doc(q)))), /NaN|undefined/);
  assert.equal(relatedPresets("점선 타원과 두 초점")[0], "mathEllipse");
  assert.ok(!relatedPresets("점선 타원과 두 초점").includes("studyAreas"));
  assert.equal(relatedPresets("한국 지리 지도에 점선 타원과 지시선으로 비교 구역 표시")[0], "studyAreas");
});
