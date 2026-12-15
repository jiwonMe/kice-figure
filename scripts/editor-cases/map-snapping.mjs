import assert from "node:assert/strict";
import {studio, choose, sheet as paper, center, frame, apply} from "./map-interactions.mjs";
import {position, moved} from "./math/points.mjs";
import {line, setup} from "./point-snapping.mjs";

function mapSheet() {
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
  return {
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
}
const site = (u, v) => ({lon: (u - 360) / 2, lat: (180 - v) / 2});
const mapWithPins = () => {
  const doc = mapSheet(),
    map = doc.marks[0];
  map.zones = map.zones.slice(1);
  map.pins = [
    [83, 86],
    [71, 226],
    [270, 226],
    [49, 280],
    [244, 301],
  ].map(([x, y]) => ({...site(x, y), label: "", radius: 4}));
  map.routes = [
    {from: 1, to: 2, mode: "straight"},
    {from: 3, to: 4, mode: "straight", via: [site(115, 313)]},
  ];
  doc.marks[1] = line(54, 397, 150, 397);
  return doc;
};
const magnet = "선·도형·교점에 맞추기";
async function studioWithPins(ctx, doc = mapWithPins()) {
  const {page, wait} = ctx;
  const {at} = await setup(ctx, doc);
  if (!(await page.getByRole("button", {name: "지도 편집", exact: true}).count()))
    await page.mouse.click(...at(300, 179));
  await choose(page, "지도 편집");
  const st = studio(page);
  await paper(st).waitFor();
  await wait(370);
  const pos = await frame(st);
  const to = (x, y, du = 0, dv = 0) => {
    const [a, b] = pos(x / 720, y / 360);
    return [a + du, b + dv];
  };
  const move = async (...args) => page.mouse.move(...to(...args), {steps: 6});
  const drag = async (el, ...target) => {
    await page.mouse.move(...(await center(el)));
    await page.mouse.down();
    await move(...target);
    await wait(145);
  };
  const cue = st.locator('[data-map-snap="intersection"]');
  const toggle = st.getByRole("button", {name: magnet, exact: true});
  return {st, to, move, drag, cue, toggle};
}
export default {
  async snapMapPin(ctx) {
    const {page, wait, h, get, shot} = ctx;
    const doc = mapWithPins();
    const {move, at, drag, cue, drop} = await setup(ctx, doc);
    const grip = h("지점 1 위치");
    if (!(await grip.count())) await page.mouse.click(...at(300, 179));
    await grip.waitFor();
    await drag(grip);
    await move(183, 246, 3, 2);
    await cue("intersection").waitFor();
    await wait(140);
    await shot("snap-map-pin");
    await page.keyboard.down("Meta");
    await cue().waitFor({state: "hidden"});
    await page.keyboard.up("Meta");
    await cue("intersection").waitFor();
    await drop();
    const result = await get();
    assert.deepEqual(result.pins[0], {...doc.marks[0].pins[0], ...site(153, 226)});
    assert.deepEqual(result.routes, doc.marks[0].routes);
    await page.keyboard.press("Control+z");
    await wait(260);
    assert.deepEqual((await get()).pins, doc.marks[0].pins);
  },
  async snapMapStudio(ctx) {
    const {page, wait, get, shot} = ctx;
    const {st, drag, cue, toggle} = await studioWithPins(ctx);
    assert.equal(await toggle.getAttribute("aria-pressed"), "true");
    const pin = st.locator('circle[data-ms="point"][data-key="pin:0"]');
    await drag(pin, 153, 226, 3, 2);
    await cue.waitFor();
    await shot("snap-map-studio");
    await page.keyboard.down("Control");
    await cue.waitFor({state: "hidden"});
    await page.keyboard.up("Control");
    await cue.waitFor();
    await page.mouse.up();
    await wait(220);
    await choose(st, "노선 2 편집");
    const via = st.locator('[data-ms="waypoint"][data-key="1"][data-tip="1"] .handle-target');
    await drag(via, 214, 226, -3, 3);
    await cue.waitFor();
    await shot("snap-map-waypoint");
    await page.mouse.up();
    await wait(200);
    await toggle.click();
    await apply(page, "적용");
    const result = await get();
    assert.deepEqual(result.routes[1].via[0], site(214, 226));
    assert.equal(result.pins.length, 5);
    assert.equal(result.pins[0].lon, site(153, 226).lon);
    assert.equal(result.pins[0].lat, site(153, 226).lat);
    const switchOnPage = page.locator(".canvas-properties .point-snap-switch");
    assert.equal(await switchOnPage.getAttribute("aria-pressed"), "false");
    await choose(page, "지도 편집");
    await paper(st).waitFor();
    assert.equal(await toggle.getAttribute("aria-pressed"), "false");
    await toggle.click();
    await apply(page, "적용");
    assert.equal(await switchOnPage.getAttribute("aria-pressed"), "true");
  },
  async snapMapInset(ctx) {
    const {page, get, wait, shot} = ctx;
    const doc = mapWithPins();
    const map = doc.marks[0];
    Object.assign(map.pins[0], site(132, 212));
    // The central crossing is at (153,226) on the main map but at (552,103)
    // on the enlargement, over a completely different part of the globe.
    map.enlargements = [{x: 450, y: 29, width: 204, height: 148, zoom: 3, ...site(153, 226), links: "none"}];
    const {st, drag, cue} = await studioWithPins(ctx, doc);
    const pin = st.locator('[data-detail="0"] circle[data-ms="point"][data-key="pin:0"]');
    await drag(pin, 552, 103, 3, -2);
    await cue.waitFor();
    await shot("snap-map-inset");
    await page.mouse.up();
    await wait(180);
    await apply(page, "적용");
    const result = await get();
    assert.deepEqual(result.pins[0], {...map.pins[0], ...site(153, 226)});
    assert.deepEqual(result.enlargements, map.enlargements);
  },
  async snapMapStroke(ctx) {
    const {page, get, wait, shot} = ctx;
    const {st, move, cue, to} = await studioWithPins(ctx);
    await choose(st, "노선 그리기");
    await page.mouse.move(...to(83, 86, 1, -1));
    await page.mouse.down();
    await move(110, 180);
    await move(153, 226, 3, 3);
    await cue.waitFor();
    await page.keyboard.down("Meta");
    await cue.waitFor({state: "hidden"});
    await page.keyboard.up("Meta");
    await cue.waitFor();
    await shot("snap-map-stroke");
    await page.mouse.up();
    await st.locator(".ms-route-nodes").waitFor();
    await wait(110);
    await apply(page, "적용");
    const result = await get();
    const stroke = result.routes.at(-1);
    assert.equal(stroke.from, 0);
    const end = result.pins[stroke.to];
    assert.equal(end.lon, site(153, 226).lon);
    assert.equal(end.lat, site(153, 226).lat);
  },
  async snapMapPens(ctx) {
    const {page, get, wait, shot} = ctx;
    const {st, move, cue, to, toggle} = await studioWithPins(ctx);
    await choose(st, "지점 찍기");
    await move(153, 226, 3, -3);
    await cue.waitFor();
    await page.keyboard.down("Control");
    await cue.waitFor({state: "hidden"});
    await page.keyboard.up("Control");
    await cue.waitFor();
    await page.mouse.click(...to(153, 226, 3, -3));
    await wait(140);
    await choose(st, "노선 그리기");
    // The newly placed pin is already selected as the start. Remove it to
    // exercise reusing two other existing pins by proximity.
    assert.equal(await st.locator(".ms-pen-site").count(), 1);
    await page.keyboard.press("Backspace");
    await page.mouse.click(...to(83, 86, 2, 2));
    await move(214, 226, -3, 3);
    await cue.waitFor();
    await shot("snap-map-pen");
    await page.mouse.click(...to(214, 226, -3, 3));
    await page.mouse.click(...to(270, 226, -2, 1));
    await page.keyboard.press("Enter");
    await st.locator(".ms-route-nodes").waitFor();
    await choose(st, "자유 영역 그리기");
    await toggle.click();
    await move(214, 226, 3, 3);
    await wait(140);
    assert.equal(await st.locator("[data-map-snap]").count(), 0);
    await toggle.click();
    await move(214, 226, 3, 3);
    await cue.waitFor();
    await page.keyboard.press("Escape");
    await apply(page, "적용");
    const m = await get();
    assert.equal(m.pins.length, 6);
    assert.equal(m.pins[5].lon, site(153, 226).lon);
    assert.equal(m.pins[5].lat, site(153, 226).lat);
    assert.equal(m.routes[2].from, 0);
    assert.equal(m.routes[2].to, 2);
    assert.deepEqual(m.routes[2].via[0], site(214, 226));
  },
  async snapMap(ctx) {
    const {page, wait, h, get, shot} = ctx;
    const doc = mapSheet();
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
};
