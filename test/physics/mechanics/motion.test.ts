import {soundLayout} from "../../../src/physics/waves/sound.js";
import test from "node:test";
import assert from "node:assert/strict";
import type {MotionTrackMark} from "../../../src/physics/mechanics/motion-types.js";
import {motionLayout} from "../../../src/physics/mechanics/motion-geometry.js";
import {
  addMotionPart,
  canAttach,
  intervalEdge,
  motionPart,
  motionRoot,
  placeBody,
  removeMotionPart,
  sweepArrow,
} from "../../../src/physics/mechanics/motion-edit.js";
import {motionSheet} from "../../../src/physics/mechanics/motion-sheet.js";
import {compileFigure, renderSVG} from "../../../src/index.js";
import {coilPath} from "../../../src/physics/mechanics/motion-body.js";

const track: MotionTrackMark = {
  type: "motionTrack",
  x: 10,
  y: 140,
  length: 450,
  size: 40,
  bodies: [
    {id: "A", at: 70, label: {text: "*m*", dx: -1}, arrow: {length: 56, label: {text: "*v*", dy: -18}}},
    {id: "B", at: {body: "A", side: "right"}, width: 24},
    {id: "C", at: {body: "B", side: "top"}, width: 24, height: 15},
    {id: "D", at: 280},
  ],
  springs: [{from: {body: "B", edge: "right"}, to: {body: "D", edge: "left"}, radius: 15}],
  guides: [{from: {body: "A", edge: "bottom"}, to: {body: "B", edge: "bottom"}, kind: "dimension", label: "*L*"}],
};
const doc = (m: MotionTrackMark) => ({figureVersion: 1 as const, marks: [m]});
test("stacked loads and contact pairs retain their common edge when translated or resized", () => {
  const m = structuredClone(track);
  m.bodies[0].at = 127;
  m.bodies[0].width = 100;
  const {
    positions: [a, b, c],
    springs,
    guides,
  } = motionLayout(m);
  assert.deepEqual(motionRoot(m, 2), {at: 127, i: 0});
  assert.equal(b.box.left, a.box.right);
  assert.equal(c.box.bottom, b.box.top);
  assert.equal(c.box.x, b.box.x);
  assert.equal(springs[0].a.x, b.box.right);
  assert.equal(guides[0].a.x, 127);
  assert.equal(canAttach(m, 0, "C"), false);
  assert.throws(() => placeBody(m, 0, {body: "C", side: "top"}), /Invalid/);
  const free = placeBody(m, 2);
  assert.deepEqual(motionLayout(free).positions[2].box, c.box);
  assert.equal(free.bodies[2].lift, 24);
  const minus = motionLayout(removeMotionPart(m, "bodies:B"));
  assert.deepEqual(minus.positions[1].box, c.box);
  assert.deepEqual(minus.springs[0].a, springs[0].a);
  assert.deepEqual(minus.guides[0].b, guides[0].b);
  assert.equal(motionPart(m, "arrows:A")?.i, 0);
  assert.equal(motionPart(m, "arrows:B"), undefined);
  assert.equal(motionPart(m, "walls:0"), undefined);
});
test("motion geometry rejects duplicate bodies, cycles, unknown references and empty intervals", () => {
  const invalid = structuredClone(track);
  invalid.bodies[0].at = {body: "C", side: "left"};
  assert.throws(() => motionLayout(invalid), /Circular/);
  assert.throws(() => motionRoot(invalid, 2), /Circular/);
  assert.throws(() => motionLayout({...track, bodies: [...track.bodies, track.bodies[0]]}), /Duplicate/);
  assert.throws(() => motionLayout({...track, bodies: track.bodies.slice(0, 3)}), /Unknown/);
  assert.throws(() => motionLayout({...track, intervals: [{from: 20, to: 20, thickness: 2}]}), /from/);
  assert.equal(intervalEdge(3, 9, true, 26), 8);
  assert.equal(intervalEdge(3, 9, false, -5), 4);
  assert.equal(sweepArrow(10, 10, 1, -32), -10);
  assert.equal(sweepArrow(-10, 10, 1, 32), 10);
  assert.equal(coilPath({x: 3, y: 3}, {x: 3, y: 3}, 12, 4), "");
});
test("motion sheet edits preserve bound rows and the layout of labels", () => {
  const sheet = motionSheet(track, ["marks", 0]);
  assert.throws(() => sheet.write({row: 1, col: 1}, [["25"]]), /접촉/);
  assert.throws(() => sheet.write({row: 0, col: 8}, [["0"]]), /화살표/);
  const m = sheet.write({row: 0, col: 6}, [["X", "p", "-24", "*p*"]])[0][1] as MotionTrackMark;
  assert.equal(m.bodies[0].label?.dx, -1);
  assert.equal(m.bodies[0].arrow?.label?.dy, -18);
  assert.equal(m.bodies[0].arrow?.length, -24);
  assert.deepEqual(m.bodies[1].at, track.bodies[1].at);
  assert.equal(motionSheet(m, []).write({row: 0, col: 8}, [[""]]).length, 1);
  assert.equal(track.bodies[0].arrow?.length, 56);
});
test("every add button creates a renderable and removable selection", async () => {
  for (const kind of ["arrows", "bodies", "copy", "ticks", "walls", "intervals", "guides", "springs"] as const) {
    const {key, next} = addMotionPart(track, kind, 3);
    assert.ok(motionPart(next, key));
    const svg = await renderSVG(compileFigure(doc(next)));
    assert.doesNotMatch(svg, /NaN|Infinity|<image|data-gizmo/);
    assert.deepEqual(removeMotionPart(next, key).bodies, track.bodies);
  }
});

test("sound equipment shares the track's contact, guide and wheel geometry while the horn can be offset", async () => {
  const {next: experiment} = addMotionPart(addMotionPart(track, "speaker").next, "soundMeter");
  const [speaker, receiver] = experiment.bodies.slice(-2);
  speaker.at = 80;
  receiver.at = 350;
  speaker.sound = {mount: "wheels", facing: "both", aperture: 27, offset: -4, waves: {count: 3, pitch: 13, spread: 32}};
  receiver.sound = {mount: "suspended", facing: "left"};
  experiment.guides = [
    {
      kind: "dimension",
      baseline: 24,
      from: {body: speaker.id, edge: "baseRight"},
      to: {body: receiver.id, edge: "baseLeft"},
    },
  ];
  const {resolve, guides} = motionLayout(experiment);
  const b = resolve(speaker.id),
    other = resolve(receiver.id);
  const s = soundLayout(speaker, b),
    m = soundLayout(receiver, other);
  assert.equal(s.x, b.x - 4);
  assert.equal(s.arcs.length, 6);
  assert.equal(s.arcs[0].mid.x - s.arcs[1].mid.x, 13);
  assert.equal(s.arcs[5].mid.x - s.arcs[4].mid.x, 13);
  assert.equal(s.mouths[0].x + s.mouths[1].x, s.x * 2);
  assert.equal(m.base, 0);
  assert.ok(Math.abs(m.y + m.aperture / 2 - other.bottom) < 1e-7);
  assert.deepEqual(guides[0].a, {x: b.right, y: b.bottom});
  assert.deepEqual(guides[0].b, {x: other.left, y: other.bottom});
  const svg = await renderSVG(compileFigure({figureVersion: 1, marks: [experiment]}));
  assert.match(svg, /linearGradient/);
  assert.doesNotMatch(svg, /NaN|Infinity/);
});
