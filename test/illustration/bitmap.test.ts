import {readFileSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG, type FigureSpec} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {TextSources} from "../../src/print/text-source.js";
import {bitmapPlate} from "../../src/illustration/bitmap.js";
import {
  bendNote,
  dragNote,
  fitPlate,
  insertNote,
  removePlatePart,
  replaceArt,
  resizePlate,
  shiftNote,
} from "../../src/illustration/bitmap-edit.js";
import {plateGeometry, onPage} from "../../src/illustration/bitmap-geometry.js";
import {plateTools, type BitmapPlateMark, type PlateNote} from "../../src/illustration/bitmap-types.js";
import {layerResize} from "../../src/workspace/layer-resize.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";
import {describe} from "../../src/assistant/engine.js";
import {applyResult} from "../../src/assistant/patch.js";
const page = {width: 600, height: 400};
const sample = JSON.parse(readFileSync("examples/illustrations/coast.figure.json", "utf8")) as FigureSpec;
const coast = sample.marks![0] as BitmapPlateMark;
const m = fitPlate(page, {width: 900, height: 600}, coast.url);
const note = insertNote(m, "leader", {x: 80, y: 90}, {x: 250, y: 65}, "A");
const layer = {...m, notes: [note]};
const doc: FigureSpec = {figureVersion: 1, page, marks: [layer]};
test("self-contained plate outputs one image and individually addressable vector typography", async () => {
  const labels: TextSources = new Map();
  const spec = compileFigureInput(sample, new Map(), labels);
  assert.ok([...labels.values()].some((p) => p.join("/") === "marks/0/notes/0/text"));
  assert.ok([...labels.values()].some((p) => p.join("/") === "marks/0/notes/3/text"));
  const svg = await renderSVG(spec);
  assert.equal(svg.match(/<image /g)?.length, 1);
  assert.ok(svg.includes(coast.url));
  assert.match(svg, /시 아치/);
  assert.match(svg, /시 스택/);
  assert.match(svg, /stroke-dasharray/);
  assert.doesNotMatch(svg.replace(coast.url, ""), /NaN|Infinity/);
  for (const url of [
    "https://example.com/no.png",
    "data:image/svg+xml;base64,PHN2Zy8+",
    "data:image/png;base64,bad?",
    "file:///tmp/test.png",
  ])
    assert.throws(() => assertFigureSchema({...doc, marks: [{...layer, url}]}));
  assert.throws(() => assertFigureSchema({...doc, marks: [{...layer, request: "private"}]}));
});
test("all tools share normalized positions, typed handles and print primitives", () => {
  const notes = plateTools.map((k) => insertNote(m, k, {x: 120, y: 180}, {x: 230, y: 205}, "(가)", true));
  const all = {...m, notes};
  assert.doesNotThrow(() => compileFigure({...doc, marks: [all]}));
  for (const item of notes) {
    const g = plateGeometry(all, item);
    assert.ok(g.ink.length || g.label);
    assert.ok(Math.abs(g.grips.a.x - 120) < 0.001);
    const moved = plateGeometry(all, shiftNote(all, item, 41, -19));
    assert.ok(Math.abs(moved.grips.a.x - 161) < 0.001);
    assert.ok(Math.abs(moved.grips.a.y - 161) < 0.001);
    assert.ok(!JSON.stringify(g).includes("NaN"));
  }
  const outline = notes.find((n) => n.kind === "ellipse")!;
  const b = plateGeometry(m, outline).bounds;
  assert.ok(Math.abs(b.width - b.height) < 0.001);
  assert.ok(drawingAnchors(all).some((p) => p.name === "가리키는 곳"));
  assert.ok(bitmapPlate({...all, notes: [{...note, hidden: true}]}).marks?.length === 1);
});
test("label edits reflow the leader and an elbow follows the label while the target stays fixed", () => {
  if (note.kind !== "leader") throw Error();
  const plain = plateGeometry(m, note);
  const longer = plateGeometry(m, {...note, text: "해안의 암석"});
  assert.notDeepEqual(plain.ink, longer.ink);
  assert.ok(longer.label!.width > plain.label!.width);
  const hidden = plateGeometry(m, {...note, b: note.a});
  assert.equal(hidden.ink.length, 0);
  const bent = bendNote(m, note, "elbow");
  const dragged = dragNote(m, bent, "b", 12, 18);
  if (dragged.kind !== "leader") throw Error();
  assert.equal(dragged.via!.y, dragged.b.y);
  assert.deepEqual(dragged.a, note.a);
  assert.match(plateGeometry(m, bendNote(m, bent, "curve")).ink[0].d, /Q/);
  const changed = dragNote(m, bent, "a", 20, 4, true);
  assert.ok(changed.kind === "leader" && changed.a.y === changed.b.y);
  const locked = {...note, locked: true};
  assert.equal(dragNote(m, locked, "a", 55, 2), locked);
  assert.deepEqual(removePlatePart({...m, notes: [locked, note]}, "note:1").notes, [locked]);
  assert.equal(removePlatePart(layer, "note:0").notes.length, 0);
});
test("resizing an illustration keeps type size while composite scaling also scales the ink", () => {
  const bigger = resizePlate(layer, {x: 2 * m.width, y: 2 * m.height});
  assert.equal(bigger.fontSize, m.fontSize);
  assert.equal(bigger.width, m.width * 2);
  assert.equal(plateGeometry(bigger, note).grips.a.x, 2 * plateGeometry(m, note).grips.a.x);
  const replacement = replaceArt(layer, {width: 600, height: 1200}, m.url);
  assert.equal(replacement.width / replacement.height, 0.5);
  assert.equal(replacement.x + replacement.width / 2, page.width / 2);
  assert.deepEqual(replacement.notes, layer.notes);
  const plan = layerResize(doc, ["0"], new Map([["0", {x: m.x, y: m.y, w: m.width, h: m.height}]]))!;
  assert.ok(plan.uniform);
  const result = plan.apply({x: 0, y: 0, w: m.width * 2, h: m.height * 2})[0][1] as BitmapPlateMark;
  assert.equal(result.fontSize, m.fontSize! * 2);
  if (result.notes[0].kind !== "leader") throw Error();
  assert.ok(Math.abs(onPage(result, result.notes[0].a).x - 2 * plateGeometry(m, note).grips.a.x) < 1e-6);
});
test("model context excludes raster bytes and patches edit text without replacing the source", () => {
  const text = describe(doc);
  assert.doesNotMatch(text, /base64|data:image/);
  assert.ok(text.length < 900);
  const patch = (path: string, value: string) =>
    applyResult(doc, {done: false, summary: "", patch: [{op: "replace", path, value}]});
  assert.throws(() => patch("/marks/0/url", "https://example.org"));
  const updated = patch("/marks/0/notes/0/text", "나").doc.marks![0] as BitmapPlateMark;
  assert.equal(updated.url, m.url);
  assert.ok(updated.notes[0].kind === "leader" && updated.notes[0].text === "나");
});
test("invalid annotation types and malformed points fail before rendering", () => {
  for (const item of [
    {...note, b: {x: 1}},
    {kind: "path", d: "bad"},
    {...note, tip: "url"},
    {...note, stroke: "url(http://example.org)"},
    {...note, dash: [-1, 2]},
  ])
    assert.throws(() => assertFigureSchema({...doc, marks: [{...layer, notes: [item]}]}));
  const ruler: PlateNote = {kind: "dimension", a: {x: 0, y: 0}, b: {x: 1, y: 0}, text: "㉠", offset: 10};
  const dragged = dragNote(m, ruler, "offset", 10, 13, true);
  assert.ok(dragged.kind === "dimension" && dragged.offset === 25);
});
