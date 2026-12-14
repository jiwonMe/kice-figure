import assert from "node:assert/strict";

const studio = (page) => page.locator(".map-studio");
const btn = (el, name) => el.getByRole("button", {name, exact: true});
const choose = (el, name) => btn(el, name).first().click();
const sheet = (st) => st.locator(".ms-sheet");
const site = (st, i) => st.locator('[data-ms="waypoint"][data-tip="' + i + '"]');
const center = async (q) => {
  const b = await q.boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
};
const frame = async (st) => {
  const b = await sheet(st).boundingBox();
  return (x, y) => [b.x + b.width * x, b.y + b.height * y];
};
const move = async (page, q, dx, dy, steps = 8) => {
  const [x, y] = await center(q);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, {steps});
  await page.mouse.up();
  await page.waitForTimeout(190);
};
async function begin(page, kind = "한국 지도") {
  await choose(page, kind);
  const st = studio(page);
  await sheet(st).waitFor();
  await page.waitForTimeout(300);
  return st;
}
async function apply(page, name = "지도 추가") {
  await choose(studio(page), name);
  await studio(page).waitFor({state: "hidden"});
  await page.waitForTimeout(360);
}
async function draw(page, st, points, shortcut = false) {
  if (shortcut) await page.keyboard.press("Shift+r");
  else await choose(st, "노선 그리기");
  const pos = await frame(st);
  for (const p of points) await page.mouse.click(...pos(...p));
  await page.keyboard.press("Enter");
  await st.locator(".ms-route-nodes").waitFor();
  await page.waitForTimeout(250);
}
const road = [
  [0.29, 0.28],
  [0.36, 0.42],
  [0.39, 0.62],
  [0.63, 0.71],
  [0.74, 0.53],
];
const pathPoint = (locator, f = 0.55) =>
  locator.evaluate((p, t) => {
    const q = p.getPointAtLength(t * p.getTotalLength()).matrixTransform(p.getScreenCTM());
    return [q.x, q.y];
  }, f);
async function applied(page) {
  const st = await begin(page);
  await draw(page, st, road);
  await apply(page);
}
const pathEl = (page, i = 1) => btn(page, "노선 " + i + " 경로").locator(".part-hit");
const node = (page, j) => btn(page.locator("svg.gizmo"), "노선 1 경유점 " + j);

export default {
  async roadTwo({page, wait, get}) {
    const st = await begin(page, "세계 지도");
    await choose(st, "경로 그리기");
    const pos = await frame(st);
    for (const p of [
      [0.31, 0.53],
      [0.72, 0.46],
    ])
      await page.mouse.click(...pos(...p));
    await page.keyboard.press("Escape");
    await apply(page);
    const before = await get();
    assert.equal(before.routes[0].via, undefined);
    const line = pathEl(page);
    await page.mouse.dblclick(...(await pathPoint(line, 0.32)));
    await wait(420);
    const after = await get();
    assert.deepEqual(after.pins, before.pins);
    assert.equal(after.routes[0].via.length, 1);
    assert.equal(await studio(page).count(), 0);
  },
  async roadQuick({page, wait, get, shot}) {
    const st = await begin(page, "노선도"),
      bar = st.locator(".ms-road-bar");
    await choose(bar, "철도");
    let pos = await frame(st);
    const knots = st.locator(".ms-pen-site");
    await page.mouse.click(...pos(0.34, 0.4));
    await page.keyboard.down("Shift");
    await page.keyboard.down("Alt");
    await page.mouse.click(...pos(0.57, 0.425));
    await page.keyboard.up("Alt");
    await page.keyboard.up("Shift");
    await wait(120);
    assert.equal(await knots.count(), 2);
    const [a, b] = await Promise.all([center(knots.first()), center(knots.last())]);
    assert(Math.abs(a[1] - b[1]) < 0.2);
    await page.mouse.move(...pos(0.69, 0.65));
    assert.equal(await st.locator("[data-road-preview] path").count(), 2);
    await shot("road-zoom-before");
    await page.mouse.wheel(0, -105);
    await wait(640);
    const c = await center(knots.first());
    assert(Math.hypot(c[0] - a[0], c[1] - a[1]) > 4);
    for (let i = 0; i < 3; i++) await page.keyboard.press("Control+z");
    assert.equal(await knots.count(), 0);
    for (let i = 0; i < 2; i++) await page.keyboard.press("Control+Shift+z");
    await wait(140);
    assert.deepEqual(await center(knots.first()), c);
    await shot("road-zoom-after");
    pos = await frame(st);
    await page.mouse.dblclick(...pos(0.7, 0.74));
    await site(st, 1).waitFor();
    await apply(page);
    const m = await get();
    assert.equal(m.level, "city");
    assert.equal(m.routes[0].track, "rail");
    assert.equal(m.routes[0].via.length, 1);
    assert.equal(m.routes[0].via[0].corner, true);
    const line = pathEl(page);
    await page.mouse.click(...(await pathPoint(line, 0.38)));
    await choose(page, "노선 더 그리기");
    await bar.waitFor();
    pos = await frame(st);
    await page.mouse.click(...pos(0.36, 0.42));
    await page.mouse.click(...pos(0.44, 0.58));
    await page.mouse.click(...pos(0.51, 0.6), {button: "right"});
    await page.getByRole("menuitem", {name: "그리기 취소"}).click();
    await bar.waitFor({state: "hidden"});
    await apply(page, "적용");
    assert.deepEqual((await get()).routes, m.routes);
  },
  async roadPhone({page, shot, get, wait}) {
    const st = await begin(page, "노선도");
    await page.setViewportSize({width: 390, height: 844});
    await wait(370);
    const bar = st.locator(".ms-road-bar");
    await choose(bar, "이중선");
    const pos = await frame(st);
    for (const p of road) await page.mouse.click(...pos(...p));
    await wait();
    const bounds = async () => {
      const b = await bar.boundingBox();
      assert(b && b.x >= 0 && b.x + b.width <= 390 && b.y >= 0 && b.y + b.height <= 844);
      assert(await bar.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    };
    await bounds();
    await shot("road-phone-pen");
    await choose(bar, "노선 완료");
    await site(st, 2).click();
    await bounds();
    await shot("road-phone-select");
    await apply(page);
    await page.setViewportSize({width: 1390, height: 935});
    await wait(180);
    assert.equal((await get()).routes[0].via.length, 3);
  },
  async roadPage({page, wait, get, shot}) {
    await applied(page);
    const m = await get();
    const line = pathEl(page);
    await line.waitFor();
    assert.equal(await node(page, 1).count(), 0);
    await page.mouse.click(...(await pathPoint(line, 0.4)));
    await node(page, 1).waitFor();
    await node(page, 1).click();
    await node(page, 3).click({modifiers: ["Control"]});
    await wait();
    await shot("road-page-two");
    assert.equal(await node(page, 1).getAttribute("aria-pressed"), "true");
    assert.equal(await node(page, 3).getAttribute("aria-pressed"), "true");
    await move(page, node(page, 1), 11, -14);
    await wait(250);
    const next = await get();
    assert.notDeepEqual(next.routes[0].via[0], m.routes[0].via[0]);
    assert.notDeepEqual(next.routes[0].via[2], m.routes[0].via[2]);
    assert.deepEqual(next.routes[0].via[1], m.routes[0].via[1]);
    assert.deepEqual(next.pins, m.pins);
    await node(page, 3).click({button: "right"});
    await page.getByRole("menuitem", {name: "모서리로", exact: true}).click();
    await wait(330);
    assert.deepEqual(
      (await get()).routes[0].via.map((p) => !!p.corner),
      [true, false, true],
    );
    await page.keyboard.press("Backspace");
    await wait(390);
    assert.equal((await get()).routes[0].via.length, 1);
    await page.keyboard.press("Control+z");
    await wait(360);
    assert.equal((await get()).routes[0].via.length, 3);
    await node(page, 1).click();
    await wait(230);
    await move(page, btn(page, "노선 1 굵기").locator(".handle-target"), 3, 18);
    const resized = await get();
    assert.notEqual(resized.routes[0].strokeWidth, m.routes[0].strokeWidth);
    await shot("road-page-one");
  },
  async roadInsert({page, wait, get, shot}) {
    await applied(page);
    const line = pathEl(page);
    await line.waitFor();
    await page.mouse.dblclick(...(await pathPoint(line, 0.39)));
    await wait(490);
    assert.equal(await studio(page).count(), 0);
    assert.equal((await get()).routes[0].via.length, 4);
    await node(page, 2).dblclick();
    await wait(360);
    assert.equal((await get()).routes[0].via[1].corner, true);
    await page.mouse.click(...(await pathPoint(line, 0.79)), {button: "right"});
    await page.getByRole("menuitem", {name: "여기에 경유점 추가", exact: true}).click();
    await wait(350);
    assert.equal((await get()).routes[0].via.length, 5);
    await shot("road-insert");
  },
  async roadExam({page, wait, get, shot}) {
    await page.goto("http://figure.test/?figure=2026-JUN-hangukji-Q14-F01");
    await choose(page, "지도 편집");
    await wait(420);
    const st = studio(page);
    await choose(st, "노선 2 편집");
    await site(st, 3).waitFor();
    await site(st, 3).click();
    await wait();
    await shot("road-exam");
    await site(st, 3).click({button: "right"});
    await page.getByRole("menuitem", {name: "모서리로", exact: true}).click();
    await wait(280);
    await move(page, site(st, 0), 18, -21);
    await choose(st, "학생용");
    await wait(220);
    assert.equal(await st.locator(".ms-via").count(), 0);
    await shot("road-exam-clean");
    await apply(page, "적용");
    const m = await get();
    assert.equal(m.routes[1].via[2].corner, true);
    assert.equal(m.pins.length, 3);
    assert(m.pins[1].lon > 128.74 && m.pins[1].lat > 35.86);
    assert.deepEqual(
      m.routes.map((r) => [r.from, r.to]),
      [
        [0, 1],
        [1, 2],
        [1, 2],
      ],
    );
  },
  async roadBlank({page, shot, get, wait}) {
    const st = await begin(page);
    await choose(st, "노선 그리기");
    await choose(st.locator(".ms-road-bar"), "이중선");
    const pos = await frame(st);
    for (const p of road) await page.mouse.click(...pos(...p));
    await page.keyboard.press("Control+z");
    assert.equal(await st.locator(".ms-pen-site").count(), 4);
    await page.keyboard.press("Control+Shift+z");
    assert.equal(await st.locator(".ms-pen-site").count(), 5);
    await shot("road-click-pen");
    await page.keyboard.press("Enter");
    await site(st, 2).waitFor();
    await wait();
    assert.equal(await st.locator(".ms-via").count(), 5);
    await move(page, st.locator('[data-ms="routeWidth"] .handle-target'), -25, 18);
    await move(page, st.locator('[data-ms="trackGap"] .handle-target'), 16, 11);
    await site(st, 1).click();
    await site(st, 3).click({modifiers: ["Shift"]});
    assert.equal(await st.locator('.ms-via[aria-pressed="true"]').count(), 2);
    const from = await center(site(st, 3));
    await move(page, site(st, 1), 18, -21);
    const to = await center(site(st, 3));
    assert(Math.abs(to[0] - from[0] - 18) < 1 && Math.abs(to[1] - from[1] + 21) < 1);
    await choose(st.locator(".ms-road-bar"), "경유점 모서리");
    assert.equal(await st.locator('.ms-via[aria-pressed="true"] path.road-site').count(), 2);
    await shot("road-selection");
    await apply(page);
    const m = await get(),
      r = m.routes[0];
    assert.equal(m.pins.length, 2);
    assert(m.pins.every((p) => p.symbol === "none" && p.label === "" && p.routeAnchor));
    assert.equal(r.via.length, 3);
    assert.equal(r.track, "double");
    assert.notEqual(r.strokeWidth, 4.2);
    assert.notEqual(r.innerRatio ?? 0.56, 0.56);
    assert.deepEqual(
      r.via.map((p) => !!p.corner),
      [true, false, true],
    );
    await shot("road-on-page");
  },
  async roadBranch({page, get, shot, wait}) {
    const st = await begin(page);
    await draw(page, st, road, true);
    await site(st, 2).click({button: "right"});
    const menu = page.getByRole("menu");
    await menu.getByText("분기점으로 나누기", {exact: true}).waitFor();
    await shot("road-menu");
    await menu.getByText("분기점으로 나누기", {exact: true}).click();
    await wait();
    await choose(st, "노선 그리기");
    const pos = await frame(st);
    await page.mouse.click(...pos(0.25, 0.7));
    await page.mouse.dblclick(...pos(0.18, 0.84));
    await site(st, 0).waitFor();
    await wait();
    const stem = site(st, 0);
    await move(page, stem, 16, 2);
    await shot("road-branch");
    await apply(page);
    const m = await get();
    assert.equal(m.routes.length, 3);
    assert.deepEqual(
      m.routes.map((r) => [r.from, r.to]),
      [
        [0, 2],
        [2, 1],
        [2, 3],
      ],
    );
    assert.equal(m.pins.length, 4);
    assert.equal(m.routes[2].via.length, 1);
  },
  async roadStroke({page, shot, get, wait}) {
    const st = await begin(page, "세계 지도");
    const pos = await frame(st);
    await choose(st, "노선 그리기");
    await choose(st.locator(".ms-road-bar"), "철도");
    await st.getByLabel("새 노선 모양", {exact: true}).selectOption("curve");
    await page.mouse.move(...pos(0.25, 0.52));
    await page.mouse.down();
    for (let i = 1; i <= 56; i++)
      await page.mouse.move(...pos(0.25 + (0.485 * i) / 56, 0.52 + Math.sin((Math.PI * 4 * i) / 56) * 0.15));
    await page.mouse.up();
    await site(st, 1).waitFor();
    const n = await st.locator(".ms-via").count();
    assert(n > 6 && n < 45);
    await shot("road-rail");
    await page.keyboard.press("Control+a");
    await wait();
    assert.equal(await st.locator('.ms-via[aria-pressed="true"]').count(), n - 2);
    await page.keyboard.press("Backspace");
    await wait();
    assert.equal(await st.locator(".ms-via").count(), 2);
    await page.keyboard.press("Control+z");
    await wait();
    assert.equal(await st.locator(".ms-via").count(), n);
    await st.getByLabel("경로 1 화살표", {exact: true}).selectOption("end");
    await choose(st.locator(".ms-road-bar"), "노선 방향 바꾸기");
    await move(page, st.locator('[data-ms="trackGap"] .handle-target'), 17, 24);
    await apply(page);
    const m = await get(),
      r = m.routes[0];
    assert.equal(r.from, 1);
    assert.equal(r.to, 0);
    assert.equal(r.arrow, "end");
    assert.equal(r.track, "rail");
    assert.equal(r.via.length, n - 2);
    assert(r.tieSpacing > 0);
  },
};
