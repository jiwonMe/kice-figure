import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {handles, position, moved} from "./math/points.mjs";

const primitive = (type, props) => ({
  type,
  encode: {update: Object.fromEntries(Object.entries(props).map(([k, value]) => [k, {value}]))},
});
const line = (x, y, x2, y2) => primitive("rule", {x, y, x2, y2, stroke: "#222222", strokeWidth: 1.5});
const sheet = () => ({
  figureVersion: 1,
  page: {width: 640, height: 420},
  background: "white",
  marks: [
    line(60, 270, 186, 315),
    {...primitive("group", {x: 30, y: 20}), marks: [line(160, 215, 480, 55)]},
    primitive("rect", {x: 340, y: 80, width: 160, height: 170, stroke: "#222222", fill: "transparent"}),
    primitive("symbol", {x: 470, y: 294, shape: "circle", size: 16900, stroke: "#222222", fill: "transparent"}),
    line(339, 346, 575, 346),
  ],
});

async function setup({page, wait}, doc = sheet()) {
  await page
    .getByLabel("JSON 파일 열기")
    .setInputFiles({name: "자석.figure.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(doc))});
  await page.locator('.drawing [data-layer="1"]').first().waitFor({state: "attached"});
  await wait(300);
  const {x, y, width} = await page.locator(".drawing>svg").boundingBox();
  const z = width / doc.page.width;
  const at = (u, v, dx = 0, dy = 0) => [x + u * z + dx, y + v * z + dy];
  const cue = (kind) => page.locator(kind ? '[data-point-snap="' + kind + '"]' : "[data-point-snap]");
  const move = async (...args) => page.mouse.move(...at(...args), {steps: 6});
  const drag = async (target) => {
    await page.mouse.move(...(await position(target)));
    await page.mouse.down();
  };
  const drop = async () => {
    await page.mouse.up();
    await wait(330);
    await cue().waitFor({state: "hidden"});
  };
  return {move, at, z, cue, drag, drop};
}
function coords(m, ...keys) {
  return keys.map((key) => m.encode.update[key].value);
}
const close = (a, b, eps = 0.015) => assert(Math.hypot(...a.map((x, i) => x - b[i])) < eps, JSON.stringify({a, b}));
export default {
  async snapMap(ctx) {
    const {page, wait, h, get, shot} = ctx;
    const block = (x, y, w, h) => ({
      mode: "straight",
      clip: "none",
      fill: "#aaa",
      stroke: "#111",
      vertices: [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ].map(([u, v]) => ({lon: (u - 360) / 2, lat: (180 - v) / 2})),
    });
    const doc = {
      figureVersion: 1,
      page: {width: 790, height: 430},
      background: "white",
      marks: [
        {
          type: "worldMap",
          x: 30,
          y: 20,
          width: 720,
          height: 360,
          projection: "equirectangular",
          equator: 180,
          scale: 2,
          centralMeridian: 0,
          zones: [block(45, 125, 64, 80), block(153, 110, 61, 154)],
        },
        line(124, 246, 310, 246),
      ],
    };
    const {move, at, cue, drag, drop} = await setup(ctx, doc);
    const lineHit = h("영역 1 경계", ".part-hit");
    if (!(await lineHit.count())) await page.mouse.click(...at(107, 170));
    await lineHit.waitFor();
    await page.mouse.click(...at(100, 145));
    const end = h("영역 1 꼭짓점 3");
    await end.waitFor();
    // Include the second zone's top left in the rectangle. It isn't an
    // editable vertex of this path and must not join the selection.
    await page.mouse.move(...at(54, 110));
    await page.keyboard.down("Control");
    await page.mouse.down();
    await move(199, 176);
    await page.mouse.up();
    await page.keyboard.up("Control");
    await wait(230);
    const selected = page.locator('svg.gizmo [aria-pressed="true"]');
    assert.deepEqual(await selected.evaluateAll((items) => items.map((el) => el.getAttribute("aria-label"))), [
      "영역 1 꼭짓점 1",
      "영역 1 꼭짓점 2",
    ]);
    await end.click();
    // A pointerup at the origin must not commit an earlier preview.
    const initial = await position(end);
    await drag(end);
    await move(153, 265);
    await wait(95);
    await page.mouse.move(...initial);
    await drop();
    assert.deepEqual((await get()).zones[0], doc.marks[0].zones[0]);
    await drag(end);
    await move(161, 256);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await wait(280);
    assert.deepEqual((await get()).zones[0], doc.marks[0].zones[0]);
    await drag(end);
    // x=153 on the second zone meets a separate ruler at y=226 in map space.
    await move(183, 246, 3, 3);
    await cue("intersection").waitFor();
    await wait(210);
    await moved(end, at(183, 246), 0, 0, 0.18);
    await shot("snap-map");
    await page.keyboard.down("Control");
    await cue().waitFor({state: "hidden"});
    await wait(240);
    await moved(end, at(183, 246), 3, 3, 0.25);
    await page.keyboard.up("Control");
    await cue("intersection").waitFor();
    await drop();
    const after = await get();
    assert.deepEqual(after.zones[0].vertices[2], {lon: -103.5, lat: -23});
    assert.deepEqual(after.zones[1], doc.marks[0].zones[1]);
    await page.keyboard.press("Control+z");
    await wait(290);
    assert.deepEqual((await get()).zones[0], doc.marks[0].zones[0]);
  },
  async snapArrow(ctx) {
    const {page, wait, h, get, shot} = ctx;
    const doc = sheet();
    doc.marks[0] = {
      type: "drawingGuide",
      x: 63,
      y: 40,
      strokeWidth: 1.2,
      guides: [{kind: "arrow", from: {x: 0, y: 0}, to: {x: 125, y: 220}}],
    };
    const {move, at, drag, drop, cue} = await setup(ctx, doc);
    const end = h("보조선 1 끝점");
    if (!(await end.count())) await page.mouse.click(...at(125.5, 150));
    await end.waitFor();
    await drag(end);
    await move(340, 160, 3, 3);
    await cue("intersection").waitFor();
    await wait(250);
    await shot("snap-arrow");
    await drop();
    const m = await get();
    assert.deepEqual(m.guides[0].to, {x: 277, y: 120});
    assert.deepEqual(m.guides[0].from, {x: 0, y: 0});
  },
  async snapPlate(ctx) {
    const {page, wait, h, get, shot} = ctx;
    const bitmap = {
      type: "bitmapPlate",
      width: 400,
      height: 300,
      x: 67,
      y: 34,
      url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      notes: [
        {kind: "ellipse", a: {x: 0.25, y: 0.1}, b: {x: 0.75, y: 0.9}},
        {kind: "line", a: {x: 0.12, y: 0.5}, b: {x: 0.9, y: 0.5}, dash: [7, 8]},
        {kind: "point", x: 0.25, y: 0.25, size: 5},
      ],
    };
    const doc = {figureVersion: 1, page: {width: 640, height: 420}, marks: [bitmap, line(550, 90, 571, 370)]};
    const {move, at, drag, drop, cue} = await setup(ctx, doc);
    const target = h("점 · 점 위치");
    if (!(await target.count())) await page.mouse.click(...at(167, 109));
    await target.waitFor();
    await drag(target);
    await move(367, 184, 4, -2);
    await cue("intersection").waitFor();
    await wait(265);
    await shot("snap-plate");
    await drop();
    assert.deepEqual((await get()).notes[2], {kind: "point", x: 0.75, y: 0.5, size: 5});
  },
  async snapRule(ctx) {
    const {page, wait, h, get, shot} = ctx;
    const {move, at, cue, drag, drop} = await setup(ctx);
    const end = h("선 끝점");
    await page.mouse.click(...at(123, 292.5));
    await end.waitFor();
    await page.getByRole("button", {name: "선·도형·교점에 맞추기", exact: true}).waitFor();
    await drag(end);
    await move(340, 160, 4, 3);
    await cue("intersection").waitFor();
    await wait(280);
    await moved(end, at(340, 160), 0, 0, 0.14);
    await shot("snap-rule");
    await page.keyboard.down("Control");
    await cue().waitFor({state: "hidden"});
    await wait(300);
    await moved(end, at(340, 160), 4, 3, 0.2);
    await page.keyboard.up("Control");
    await cue("intersection").waitFor();
    await drop();
    assert.deepEqual(coords(await get(), "x2", "y2"), [340, 160]);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(310);
    close(coords(await get(), "x2", "y2"), [186, 315]);
    await drag(end);
    await move(505, 240, 0, 0);
    await move(509, 346, 2, -4);
    await cue("intersection").waitFor();
    await shot("snap-disk");
    await drop();
    assert.deepEqual(coords(await get(), "x2", "y2"), [509, 346]);
  },
  async snapEscape(ctx) {
    const {page, wait, h, get} = ctx;
    const {move, at, cue, drag, drop} = await setup(ctx);
    const end = h("선 끝점");
    await page.mouse.click(...at(123, 292.5));
    await end.waitFor();
    const coordsNow = async () => coords(await get(), "x2", "y2");
    await drag(end);
    await move(509, 346, 4, -3);
    await drop();
    assert.deepEqual(await coordsNow(), [509, 346]);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(250);
    for (const delay of [310, 0]) {
      await drag(end);
      await move(340, 160, 3, -2);
      await cue("intersection").waitFor();
      if (delay) await wait(delay);
      await page.keyboard.press("Escape");
      await cue().waitFor({state: "hidden"});
      await page.mouse.up();
      await wait(280);
      assert.deepEqual(await coordsNow(), [186, 315]);
    }
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await wait(260);
    assert.deepEqual(await coordsNow(), [509, 346]);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(245);
    assert.deepEqual(await coordsNow(), [186, 315]);
  },
  async snapNewLine(ctx) {
    const {page, wait, shot, last} = ctx;
    const {move, at, cue, drop} = await setup(ctx);
    await page.keyboard.press("l");
    await move(340, 160, -4, 2);
    await cue("intersection").waitFor();
    await page.mouse.down();
    await move(509, 346, 4, -3);
    await cue("intersection").waitFor();
    await shot("snap-draw");
    await drop();
    const m = await last();
    assert.equal(m.type, "rule");
    assert.deepEqual(coords(m, "x", "y", "x2", "y2"), [340, 160, 509, 346]);
    await page.keyboard.press("l");
    await page.mouse.move(...at(128, 120));
    await page.mouse.down();
    await page.keyboard.down("Shift");
    await move(340, 120, -3, 6);
    await cue("shape").waitFor();
    await shot("snap-shift-draw");
    await drop();
    await page.keyboard.up("Shift");
    await wait(230);
    const [x, y, u, v] = coords(await last(), "x", "y", "x2", "y2");
    close([x, y, u, v], [128, 120, 340, 120], 0.04);
  },
  async snapPen(ctx) {
    const {page, wait, shot, last} = ctx;
    const {move, at, cue, drag, drop} = await setup(ctx);
    await page.keyboard.press("p");
    await move(340, 160, 4, 1);
    await cue("intersection").waitFor();
    await page.mouse.click(...at(340, 160, 4, 1));
    await page.mouse.click(...at(181, 60));
    await move(509, 346, -4, 3);
    await cue("intersection").waitFor();
    await shot("snap-pen");
    await page.mouse.click(...at(509, 346, -4, 3));
    await page.keyboard.press("Enter");
    await wait(360);
    const mark = await last();
    const knots = mark.shapes[0].knots;
    close([mark.x, mark.y, mark.x + knots[2].x, mark.y + knots[2].y], [340, 160, 509, 346]);
    const knot = page.locator('[data-gizmo="curveKnot"] .handle-target').nth(1);
    await drag(knot);
    await move(640, 102, -3, 0);
    await cue("border").waitFor();
    await shot("snap-pen-border");
    await drop();
    const placed = await last();
    close([placed.x + placed.shapes[0].knots[1].x], [640]);
  },
  async snapSharedMath(ctx) {
    const {page, wait, shot, h, json} = ctx;
    const {
      marks: [math],
    } = JSON.parse(readFileSync("examples/math/start/mathCrossing.figure.json", "utf8"));
    // External lines cross at the top-left of a translated construction.
    const doc = {
      figureVersion: 1,
      page: {width: 990, height: 710},
      background: "white",
      marks: [{...math, x: 84, y: 76}, line(144, 210, 426, 210), line(249, 130, 249, 339), line(113, 611, 234, 575)],
    };
    const {move, at, cue, drag, drop} = await setup(ctx, doc);
    const paper = page.locator(".mc-direct");
    if (!(await paper.count())) await page.mouse.click(...at(491.5, 337));
    const point = handles(paper);
    await point("P").waitFor();
    await drag(point("P"));
    await move(249, 210, 3, 4);
    await cue("intersection").waitFor();
    await wait(280);
    await moved(point("P"), at(249, 210), 0, 0, 0.18);
    await shot("snap-math-external");
    await drop();
    await moved(point("P"), at(249, 210), 0, 0, 0.18);
    const [xA, yA] = await position(point("A"));
    await page.mouse.click(...at(173.5, 593));
    await h("선 끝점").waitFor();
    await drag(h("선 끝점"));
    await page.mouse.move(xA - 4, yA + 3, {steps: 6});
    await cue("intersection").waitFor();
    await wait(260);
    await shot("snap-rule-math");
    await drop();
    const m = (await json()).marks.at(-1);
    close(at(...coords(m, "x2", "y2")), [xA, yA], 0.14);
  },
};
