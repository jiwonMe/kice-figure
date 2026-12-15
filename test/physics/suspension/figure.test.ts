import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG, type FigureMark, type FigureSpec} from "../../../src/index.js";
import {placeInFrame} from "../../../src/workspace/layer-resize.js";
import {makeLab, type SuspensionLabMark} from "../../../src/physics/suspension/types.js";
import {makeCar} from "../../../src/physics/suspension/vehicle.js";
import {paperHeight} from "../../../src/physics/suspension/render.js";
import {simulate} from "../../../src/physics/suspension/model.js";
import {scene} from "../../../src/physics/suspension/scene.js";

const lab = makeLab(330, 176.5);
const doc = (...marks: FigureMark[]): FigureSpec => ({
  figureVersion: 1, page: {width: 660, height: 353}, marks,
});

test("suspension inputs and an independent reference vehicle round trip through the strict schema", () => {
  const m: SuspensionLabMark = {...lab, time: 0.754, dampingRatio: 0, road: "double", gapM: 0};
  const figure = JSON.parse(JSON.stringify(doc(m)));
  assert.deepEqual(assertFigureSchema(figure), doc(m));
  for (const patch of [
    {dampingRatio: -0.001}, {stiffness: 0}, {mass: 0}, {lengthM: 0}, {heightMm: 100}, {gapM: -0.1},
    {time: 8.001}, {speed: -1}, {view: "unknown"}, {road: "unknown"}, {output: "unknown"},
    {reference: {...m.reference, dampingRatio: 2}}, {damping: 2},
  ]) assert.throws(() => assertFigureSchema(doc({...m, ...patch} as SuspensionLabMark)));
});

test("uniform page placement sizes the ink, leaving all physical units and times unchanged", () => {
  const m = {...lab, time: 1, road: "double" as const, gapM: 3.5};
  const small = placeInFrame(m, {x: 30, y: 20.5, w: 600, h: 312}, {x: 10, y: 20, w: 300, h: 156}, {x: 0, y: 0});
  assert.deepEqual(small, {...m, x: 10, y: 20, width: 300, fontSize: 6, strokeWidth: 0.5});
  assert.notEqual(small.reference, m.reference);
  const {fontSize, strokeWidth, ...unstyled} = small;
  const resized = placeInFrame(unstyled, {x: 10, y: 20, w: 300, h: 156}, {x: 30, y: 20.5, w: 600, h: 312}, {x: 0, y: 0});
  assert.deepEqual(resized, m);
});

test("export contains a frozen, monochrome vehicle diagram and independently selectable graph types", async () => {
  const draw = (patch: Partial<SuspensionLabMark>) => renderSVG(compileFigure(doc({...lab, ...patch})));
  const svg = await draw({time: 0.754});
  assert.match(svg, /0\.754 s/);
  for (const label of ["차체", "용수철", "감쇠기", "노면", "차체 가속도", "상대 변위", "기준 설정"]) assert.ok(svg.includes(label));
  assert.doesNotMatch(svg, /NaN|Infinity|<image|<foreignObject|<script/);
  const curves = await draw({view: "frequency", output: "graphs", dampingRatio: 0, compare: false});
  assert.match(curves, /차체 전달률/);
  assert.match(curves, /상대 변위비/);
  assert.doesNotMatch(curves, /용수철|기준 설정|NaN|Infinity/);
  const scene = await draw({output: "scene"});
  assert.match(scene, /용수철/);
  assert.doesNotMatch(scene, /상대 변위|기준 설정/);
  assert.equal(paperHeight({...lab, output: "scene"}) + paperHeight({...lab, output: "graphs"}), paperHeight(lab));
});

test("front and rear followers, sprung body, spring and damper use the current frame", () => {
  const data = simulate(lab, lab);
  const initial = scene(lab, data, 0);
  const contact = scene(lab, data, 0.78);
  const rear = scene(lab, data, 0.78 + 2.76 * 3.6 / lab.speed);
  assert.ok(contact.parts[1].at.y < initial.parts[1].at.y);
  assert.equal(contact.parts[0].at.y, initial.parts[0].at.y);
  assert.equal(rear.parts[0].at.y, contact.parts[1].at.y);
  assert.notEqual(contact.parts[2].at.y, initial.parts[2].at.y);
  assert.notEqual(contact.parts[0].at.rotation, initial.parts[0].at.rotation);
  for (const label of ["용수철", "감쇠기", "차체", "노면"]) {
    const y = (s: ReturnType<typeof scene>) => s.labels.find(v => v.text === label)!.y;
    assert.notEqual(y(initial), y(contact));
  }
});

test("the generated car is converted to editable grouped cubic contours, including both wheels", async () => {
  const car = makeCar(330, 176.5);
  assert.deepEqual([...new Set(car.shapes.map(s => s.group))], ["차체", "뒷바퀴", "앞바퀴"]);
  assert.equal(new Set(car.shapes.map(s => s.id)).size, car.shapes.length);
  assert.ok(car.shapes.every(s => s.knots.length >= 2));
  assert.ok(car.shapes.some(s => s.knots.some(k => k.out)));
  const svg = await renderSVG(compileFigure(assertFigureSchema(doc(car))));
  assert.doesNotMatch(svg, /<image|NaN|Infinity/);
  assert.ok((svg.match(/<path/g)?.length ?? 0) >= car.shapes.length);
});
