import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {apparatusLayout} from "../../src/apparatus/apparatus-geometry.js";
import type {ApparatusSceneMark} from "../../src/apparatus/apparatus-types.js";
import {
  addApparatusPart,
  apparatusPresets,
  mountUnit,
  removeApparatusPart,
  splitCable,
  validSupports,
} from "../../src/apparatus/apparatus-edit.js";
import {cubicSegment} from "../../src/graphics/cubic.js";

const m: ApparatusSceneMark = {
  type: "apparatusScene",
  x: 10,
  y: 30,
  units: [
    {id: "desk", kind: "bench", x: 150, y: 140, width: 260, height: 10, depth: {x: -40, y: -50}},
    {id: "cart", kind: "cart", x: -30, y: 0, width: 50, height: 25, support: "desk", depth: {x: 14, y: -10}},
    {id: "speaker", kind: "speaker", x: 0, y: 0, width: 27, height: 32, support: "cart", depth: {x: -12, y: -7}},
    {id: "mic", kind: "microphone", x: 86, y: 0, width: 62, height: 45, support: "desk", angle: 149},
  ],
  cables: [
    {
      id: "wire",
      from: {unit: "speaker", pin: "jack"},
      to: {unit: "mic", pin: "jack"},
      out: {x: 18, y: -40},
      in: {x: -13, y: 22},
    },
  ],
  guides: [{from: {between: ["speaker", "mic"]}, to: "cart", dash: [5, 2]}],
  angles: [{vertex: "cart", from: "desk", to: "mic", radius: 22}],
};
const eq = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-7);

test("table projection, nested mounts and anchors move together regardless of list order", () => {
  const original = apparatusLayout(m);
  assert.deepEqual(original.frame("desk").pins.seat, {x: 130, y: 105});
  assert.deepEqual(original.frame("cart").base, {x: 100, y: 105});
  assert.deepEqual(original.frame("speaker").base, {x: 107, y: 75});
  assert.deepEqual(
    validSupports(m, 1).map((u) => u.id),
    ["desk", "mic"],
  );
  assert.throws(() => mountUnit(m, 1, "speaker"), /Invalid support/);
  assert.throws(
    () => apparatusLayout({...m, units: m.units.map((u) => (u.id === "desk" ? {...u, support: "speaker"} : u))}),
    /Circular/,
  );
  const shifted = splitCable(m, 0, 0).next;
  shifted.units[0].x += 35;
  shifted.units.reverse();
  const after = apparatusLayout(shifted);
  const [a, b] = original.cables[0].knots;
  eq(after.cables[0].knots[1].x, cubicSegment(a, b).at(0.5).x + 35);
  eq(after.guides[0].a.x, original.guides[0].a.x + 35);
  eq(after.angles[0].p.x, original.angles[0].p.x + 35);
});
test("mount switching preserves placement, explicit centring seats the unit, removal leaves no dangling axes", () => {
  const free = mountUnit(m, 2, "");
  assert.deepEqual(apparatusLayout(free).frame("speaker").pins, apparatusLayout(m).frame("speaker").pins);
  const centered = mountUnit(free, 2, "desk", true);
  assert.deepEqual(apparatusLayout(centered).frame("speaker").base, {x: 130, y: 105});
  const removed = removeApparatusPart(m, "units:cart");
  assert.equal(removed.units[1].support, undefined);
  const a = apparatusLayout(m),
    b = apparatusLayout(removed);
  assert.deepEqual(b.guides[0].b, a.guides[0].b);
  assert.deepEqual(b.angles[0].p, a.angles[0].p);
  const noMic = removeApparatusPart(removed, "units:mic");
  assert.deepEqual(apparatusLayout(noMic).cables[0].d, a.cables[0].d);
  assert.deepEqual(apparatusLayout(noMic).guides[0].a, a.guides[0].a);
  assert.equal(m.units.length, 4);
});
test("a wire can be subdivided without moving the route and stays attached when a microphone tilts", () => {
  const original = apparatusLayout(m).cables[0];
  const {next, key} = splitCable(m, 0, 0, 0.42);
  const [a, b, c] = apparatusLayout(next).cables[0].knots;
  const seg = cubicSegment(original.knots[0], original.knots[1]);
  for (let j = 0; j <= 20; j++) {
    const t = j / 20;
    const q = t <= 0.42 ? cubicSegment(a, b).at(t / 0.42) : cubicSegment(b, c).at((t - 0.42) / 0.58);
    eq(q.x, seg.at(t).x);
    eq(q.y, seg.at(t).y);
  }
  next.units[3].angle = 65;
  const layout = apparatusLayout(next),
    end = layout.cables[0].knots.at(-1)!;
  eq(end.x, layout.frame("mic").pins.jack.x);
  assert.notEqual(end.y, c.y);
  assert.equal(removeApparatusPart(next, key).cables![0].knots, undefined);
  assert.equal(removeApparatusPart(next, "knots:0:0"), next);
});
test("every instrument preset and mounted addition produces native printable geometry", async () => {
  let scene = m;
  for (const kind of Object.keys(apparatusPresets) as (keyof typeof apparatusPresets)[]) {
    scene = addApparatusPart(scene, kind, "desk").next;
    assert.equal(scene.units.at(-1)?.support, "desk");
  }
  const spec = {figureVersion: 1 as const, marks: [scene]};
  assertFigureSchema(spec);
  assert.throws(() => assertFigureSchema({...spec, marks: [{...scene, units: [{...scene.units[1], width: 0}]}]}));
  assert.doesNotMatch(await renderSVG(compileFigure(spec)), /<image|data-gizmo|NaN/);
});
