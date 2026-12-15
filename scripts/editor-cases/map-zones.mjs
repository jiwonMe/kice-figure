import assert from "node:assert/strict";
import {studio, btn, choose, sheet, center, frame, move, begin, apply, pathPoint} from "./map-interactions.mjs";
const nodes = (st) => st.locator('[data-ms="zoneNode"]');
const knot = (st, i) => st.locator('[data-ms="zoneNode"][data-tip="' + i + '"] .handle-target');
const body = (st) => st.locator('[data-ms="zone"]');
const edge = (st) => st.locator('[data-ms="zoneEdge"]');
const box = [
  [0.25, 0.3],
  [0.53, 0.25],
  [0.61, 0.53],
  [0.42, 0.66],
  [0.24, 0.51],
];
async function mark(page, st, pts = box) {
  const pos = await frame(st);
  for (const p of pts) await page.mouse.click(...pos(...p));
}
const save = async (page, get, edit = false) => {
  await apply(page, edit ? "적용" : "지도 추가");
  return await get();
};
export default {
  async zoneBlank({page, get, wait, shot}) {
    const st = await begin(page, "영역 지도");
    const bar = st.locator(".ms-wash-bar");
    await choose(bar, "영역 빗금");
    await mark(page, st);
    await wait(180);
    await shot("zone-blank-drawing");
    await page.keyboard.press("Control+z");
    assert.match(await bar.innerText(), /4점/);
    await page.keyboard.press("Control+Shift+z");
    const pos = await frame(st);
    await page.mouse.move(...pos(...box[0]));
    await st.locator("[data-closing]").waitFor();
    await page.mouse.click(...pos(...box[0]));
    await nodes(st).first().waitFor();
    assert.equal(await nodes(st).count(), 5);
    assert.ok(await st.locator("[data-map-layer] g[clip-path] g[clip-path]").count());
    await shot("zone-blank-closed");
    await page.keyboard.press("Control+z");
    assert.equal(await body(st).count(), 0);
    await page.keyboard.press("Control+Shift+z");
    const dial = st.locator('[data-ms="zoneInk"]');
    await move(page, dial, 19, 7);
    await shot("zone-blank-moved");
    const m = await save(page, get);
    assert.equal(m.zones.length, 1);
    const z = m.zones[0];
    assert.equal(z.vertices.length, 5);
    assert.equal(z.pattern.kind, "hatch");
    assert.notEqual(z.pattern.spacing, 6);
    assert.notEqual(z.pattern.angle, 45);
    assert(!m.pins?.length);
  },
  async zoneKorea({page, get, wait, shot}) {
    const st = await begin(page);
    await page.keyboard.press("Shift+o");
    const bar = st.locator(".ms-wash-bar");
    await choose(bar, "영역 번짐");
    await mark(page, st);
    await page.keyboard.press("Enter");
    await nodes(st).first().waitFor();
    await knot(st, 0).click();
    await knot(st, 1).click({modifiers: ["Shift"]});
    await knot(st, 3).click({modifiers: ["Control"]});
    assert.equal(await nodes(st).and(st.locator('[aria-pressed="true"]')).count(), 3);
    const old = await Promise.all([0, 1, 2, 3].map((i) => center(knot(st, i))));
    await move(page, knot(st, 0), 14, 12);
    // An automatic snap can correct the requested motion by several pixels.
    // Every selected point must receive the same correction.
    const deltas = [];
    for (let i = 0; i < 4; i++) {
      const p = await center(knot(st, i));
      deltas.push([p[0] - old[i][0], p[1] - old[i][1]]);
    }
    assert(Math.hypot(deltas[0][0] - 14, deltas[0][1] - 12) < 8.2, JSON.stringify(deltas));
    for (let i = 1; i < 4; i++)
      for (let j = 0; j < 2; j++)
        assert.ok(Math.abs(deltas[i][j] - (i === 2 ? 0 : deltas[0][j])) < 0.2, JSON.stringify(deltas));
    await knot(st, 0).click({button: "right"});
    await page.getByRole("menuitem", {name: "모서리로", exact: true}).click();
    await wait(170);
    await shot("zone-sgis");
    await page.keyboard.press("Escape");
    await page.mouse.dblclick(...(await pathPoint(edge(st), 0.94)));
    await wait(250);
    assert.equal(await nodes(st).count(), 6);
    await page.keyboard.press("Backspace");
    assert.equal(await nodes(st).count(), 5);
    const m = await save(page, get);
    assert.equal(m.zones.length, 1);
    assert.deepEqual(
      m.zones[0].vertices.map((q) => !!q.corner),
      [true, true, false, true, false],
    );
    assert.equal(m.zones[0].feather, 9);
  },
  async zoneExam({page, wait, get, shot}) {
    await page.goto("http://figure.test/?figure=2024-JUN-segyesa-Q19-F01");
    await choose(page, "지도 편집");
    const st = studio(page);
    await sheet(st).waitFor();
    await st.locator(".ms-zone-row").nth(1).click();
    await wait(190);
    await shot("zone-africa");
    await st
      .locator(".ms-zone-row")
      .nth(2)
      .click({modifiers: ["Shift"]});
    await st
      .locator(".ms-zone-row")
      .nth(3)
      .click({modifiers: ["Control"]});
    assert.deepEqual(await st.locator('.ms-zone-row[aria-pressed="true"] span').allTextContents(), [
      "(가)의 지배 지역 2",
      "(가)의 지배 지역 3",
      "(가)의 지배 지역 4",
    ]);
    await choose(st, "영역 색 #333333");
    await page.keyboard.press("Control+d");
    assert.equal(await body(st).count(), 11);
    await page.keyboard.press("Delete");
    assert.equal(await body(st).count(), 8);
    await choose(st, "학생용");
    assert.equal(await nodes(st).count(), 0);
    await wait(180);
    await shot("zone-africa-print");
    const m = await save(page, get, true);
    assert.deepEqual(
      m.zones.slice(1, 4).map((z) => z.fill),
      Array(3).fill("#333333"),
    );
    assert(m.zones[4].pattern);
  },
  async zoneStroke({page, get, shot, wait}) {
    const st = await begin(page, "세계 지도");
    await choose(st, "자유 영역 그리기");
    const bar = st.locator(".ms-wash-bar");
    await choose(bar, "육지만 채우기");
    const pos = await frame(st);
    await page.mouse.move(...pos(...box[0]));
    await page.mouse.down();
    for (const p of box.slice(1)) await page.mouse.move(...pos(...p), {steps: 10});
    await page.mouse.up();
    await wait(180);
    assert.ok((await nodes(st).count()) >= 5);
    await page.mouse.click(...(await pathPoint(edge(st), 0.16)), {button: "right"});
    await page.getByRole("menuitem", {name: "여기에 꼭짓점 추가"}).click();
    await choose(bar, "같은 스타일로 그리기");
    await mark(page, st, [
      [0.69, 0.41],
      [0.81, 0.38],
      [0.89, 0.46],
    ]);
    await wait();
    await shot("zone-stroke");
    const m = await save(page, get);
    assert.equal(m.zones.length, 2);
    assert.equal(m.zones[1].clip, "none");
    assert.equal(m.zones[1].vertices.length, 3);
  },
  async zonePhone({page, get, wait, shot}) {
    const st = await begin(page, "영역 지도");
    await page.setViewportSize({width: 390, height: 844});
    await wait(380);
    await mark(page, st);
    await choose(st, "영역 완료");
    await nodes(st).first().waitFor();
    await wait();
    const bar = st.locator(".ms-wash-bar");
    const b = await bar.boundingBox();
    assert(b.x >= 0 && b.x + b.width <= 390.1);
    await shot("zone-phone");
    await apply(page);
    await page.setViewportSize({width: 1440, height: 900});
    await wait(200);
    const m = await get();
    assert.equal(m.zones[0].vertices.length, 5);
  },
};
