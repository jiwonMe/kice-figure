import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema} from "../../../src/index.js";
import type {WaveSource, WavefrontMark} from "../../../src/physics/waves/wave-types.js";
import {cutCircle, cutLine} from "../../../src/graphics/geometry-clip.js";
import {frontMeeting, frontPosition, projectFront, waveFront, waveLayout} from "../../../src/physics/waves/wave-geometry.js";
import {
  nearestWaveSite,
  waveSheet,
  addWaveInterface,
  addWaveAngle,
  removeWavePart,
  moveWaveSource,
  replaceWaveSources,
} from "../../../src/physics/waves/wave-edit.js";

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, a + " ≠ " + b);
const c: WaveSource = {kind: "circular", id: "S", x: 60, y: 80, count: 4, wavelength: 50};
const plane: WaveSource = {
  kind: "plane",
  id: "A",
  x: 50,
  y: 20,
  count: 8,
  wavelength: 30,
  angle: -60,
  alternate: false,
};
const field: WavefrontMark = {
  type: "wavefronts",
  x: 0,
  y: 0,
  width: 300,
  height: 200,
  sources: [c, {...c, id: "T", x: 140, first: "trough"}],
  points: [{id: "P", at: {source: "S", front: 1, meet: {source: "T", front: 1}}}],
  guides: [{from: "S", to: "P", kind: "arrow"}],
};
const layered: WavefrontMark = {
  ...field,
  sources: [
    {
      ...plane,
      refraction: {
        normal: -90,
        boundaries: [
          {at: 70, angle: -30},
          {at: 145, angle: -45},
        ],
      },
    },
  ],
  points: [{id: "J", at: {source: "A", front: 2, crossing: {edge: 1}}}],
  guides: [],
};

test("arcs crossing zero degrees remain continuous, concave masks and finite fronts retain only visible pieces", () => {
  const area = [
    {x: 0, y: 0},
    {x: 20, y: 0},
    {x: 20, y: 20},
    {x: 0, y: 20},
  ];
  const circle = cutCircle({x: 0, y: 10}, 6, [area]);
  assert.equal(circle.length, 1);
  close(circle[0].sweep, 180);
  close(circle[0].mid.x, 6);
  assert.equal(cutCircle({x: -20, y: 10}, 6, [area]).length, 0);
  close(cutCircle({x: 10, y: 10}, 5, [area])[0].sweep, 360);
  assert.equal(cutCircle({x: 10, y: 10}, 11, [area]).length, 4);
  const [s] = cutLine({x: 10, y: 4}, 0, [area], 9);
  close(s.length, 9);
  close(s.mid.y, 4);
  const notch = [...area.slice(0, 3), {x: 15, y: 20}, {x: 15, y: 9}, {x: 5, y: 9}, {x: 5, y: 20}, area[3]];
  assert.equal(cutLine({x: 10, y: 15}, 0, [notch]).length, 2);
});
test("wavefront intersections distinguish two circular solutions, tangencies, mixed and parallel fronts", () => {
  const layout = waveLayout(field);
  assert.deepEqual(layout.positions[0].p, {x: 100, y: 50});
  const [s, t] = layout.sources.map((s) => s.fronts[1].f);
  assert.equal(s.crest, false);
  assert.equal(t.crest, true);
  assert.deepEqual(frontMeeting(s, t, -1), {x: 100, y: 110});
  assert.deepEqual(frontMeeting(s, waveFront({...c, x: 160}, 1)), {x: 110, y: 80});
  assert.equal(frontMeeting(s, s), undefined);
  const a = waveFront({...plane, angle: 0, x: 60}, 0),
    b = waveFront({...plane, angle: 90}, 0);
  const p = frontMeeting(a, b)!;
  close(p.x, 60);
  close(p.y, 20);
  close(frontMeeting(a, s)!.y, 30);
  close(frontMeeting(s, a, -1)!.y, 130);
  assert.equal(frontMeeting(a, waveFront({...plane, angle: 0}, 0)), undefined);
  assert.throws(() => waveLayout({...field, sources: [c, {...c, id: "T", x: 220}]}), /do not intersect/);
  assert.throws(() => waveLayout({...field, sources: [c, c]}), /Duplicate/);
  assert.throws(() => waveLayout({...field, sources: [{...c, medium: "missing"}]}), /medium/);
  assert.throws(() => waveFront({...c, phase: -0.25}, 0), /positive/);
  assert.throws(() => assertFigureSchema({figureVersion: 1, marks: [{...field, sources: [{...c, count: 257}]}]}));
});
test("snapping and constrained edits preserve a locked joint until a numbered front is removed", () => {
  const layout = waveLayout(field);
  const at = nearestWaveSite(layout, {x: 100, y: 52}, 5);
  assert.deepEqual(layout.site(at), layout.positions[0].p);
  const p = nearestWaveSite(layout, {x: 10, y: 81}, 4);
  assert.ok("source" in p && !p.meet);
  const s = moveWaveSource(field, 1, (t) => ({...field.sources[1], x: 140 + t * 100}));
  assert.ok(s.x > 159.94 && s.x <= 160);
  const smaller = replaceWaveSources(field, [c, {...field.sources[1], count: 1}]);
  assert.deepEqual(smaller.points![0].at, layout.positions[0].p);
  const removed = removeWavePart(field, "sources:S");
  assert.deepEqual(waveLayout(removed).guides[0].a, {x: 60, y: 80});
  assert.deepEqual(removeWavePart(field, "points:P").guides![0].to, layout.positions[0].p);
  const sheet = waveSheet(field, ["marks", 0]);
  assert.throws(() => sheet.write({row: 0, col: 4}, [["2.5"]]), /정수/);
  const changes = sheet.write({row: 0, col: 3}, [["52", "1"]]);
  const next = changes[0][1] as WavefrontMark;
  assert.deepEqual(next.points![0].at, layout.positions[0].p);
  assert.ok("source" in field.points![0].at);
});
test("refraction connects the very same numbered wavefronts at every interface after angle, pitch and boundary edits", () => {
  const updated = structuredClone(layered);
  updated.sources[0].refraction!.boundaries[0] = {at: 82, angle: -45};
  updated.sources[0].wavelength = 25;
  for (const m of [layered, updated]) {
    const layout = waveLayout(m),
      s = m.sources[0];
    assertFigureSchema({figureVersion: 1, marks: [m]});
    for (const [edge, b] of s.refraction!.boundaries.entries())
      for (let front = 0; front < s.count; front++) {
        const p = layout.site({source: "A", front, crossing: {edge}});
        close(p.y, b.at);
        for (const layer of [edge, edge + 1]) {
          const f = layout.front({source: "A", front, layer});
          const q = frontPosition(f, projectFront(f, p));
          close(p.x, q.x);
          close(p.y, q.y);
        }
      }
    const angle = addWaveAngle(m, 0, 0, false).next;
    const d = waveLayout(angle).angles[0];
    assert.ok(d.a.y < d.p.y);
    close(d.b.y, d.p.y);
    assertFigureSchema({figureVersion: 1, marks: [angle]});
  }
  const earlier = removeWavePart(layered, "edge:0:A");
  assert.deepEqual(earlier.points![0].at, {source: "A", front: 2, crossing: {edge: 0}});
  const later = removeWavePart(layered, "edge:1:A");
  assert.deepEqual(later.points![0].at, waveLayout(layered).positions[0].p);
  const next = addWaveInterface(layered, 0);
  assert.equal(waveLayout(next.next).sources[0].layers.length, 4);
  const broken = structuredClone(layered);
  broken.sources[0].refraction!.boundaries[0].angle = -90;
  assert.throws(() => waveLayout(broken), /same order/);
  broken.sources[0].refraction!.boundaries[0] = {at: 170, angle: -30};
  assert.throws(() => waveLayout(broken), /ordered/);
});
