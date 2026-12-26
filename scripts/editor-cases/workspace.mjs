import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {selectChoice} from "./select.mjs";
import {textPoint} from "./inline-geometry.mjs";

export default {
  async zoomRegion({page, insert, wait, json, shot}) {
    await insert("열량계");
    const initial = await json();
    const board = () => page.locator(".board").boundingBox();
    const before = await board();
    const x = before.x + before.width * 0.37,
      y = before.y + before.height * 0.32;
    await page.keyboard.down("z");
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 161, y + 152, {steps: 5});
    await page.locator(".zoom-region").waitFor();
    await shot("zoom-drag");
    await page.mouse.up();
    await page.keyboard.up("z");
    await wait(240);
    assert((await board()).width > before.width * 2);
    await shot("zoom-detail");
    await page.keyboard.press("Shift+z");
    await wait();
    assert.deepEqual(await board(), before);
    await page.keyboard.down("z");
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 98, y + 178, {steps: 3});
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await page.keyboard.up("z");
    await wait();
    assert.deepEqual(await board(), before);
    assert.equal(await page.locator(".zoom-region").count(), 0);
    await page.keyboard.down("z");
    await page.mouse.click(x, y);
    await page.keyboard.up("z");
    await wait();
    const zoomed = await board();
    assert(Math.abs(zoomed.width / before.width - 2) < 0.01);
    assert(Math.abs((x - before.x) * 2 - (x - zoomed.x)) < 2);
    await page.getByRole("button", {name: "이전 보기로 돌아가기", exact: true}).click();
    await wait();
    assert.deepEqual(await board(), before);
    await page.keyboard.down("Alt");
    await page.keyboard.down("z");
    await page.mouse.click(x, y);
    await page.keyboard.up("z");
    await page.keyboard.up("Alt");
    await wait(250);
    assert(Math.abs((await board()).width / before.width - 0.5) < 0.01);
    await page.keyboard.press("Shift+z");
    await wait();
    assert.deepEqual(await json(), initial);
  },
  async canvasPinch({page, insert, wait, json, h, shot}) {
    await insert("열량계");
    const doc = await json();
    const board = () => page.locator(".board").boundingBox();
    await page.setViewportSize({width: 390, height: 780});
    await wait(270);
    const first = await board();
    const button = (name) => page.getByRole("button", {name, exact: true});
    await button("선택 영역 확대").tap();
    await wait();
    const close = await board();
    assert(close.width > first.width * 1.7);
    await shot("zoom-mobile");
    await button("이전 보기로 돌아가기").tap();
    await wait(300);
    assert.deepEqual(await board(), first);
    const grip = await h("A 열량계 온도계 위치").boundingBox();
    const x = Math.round(grip.x + grip.width / 2),
      y = Math.round(grip.y + grip.height / 2);
    const dev = await page.context().newCDPSession(page);
    const send = (type, points) => dev.send("Input.dispatchTouchEvent", {type, touchPoints: points});
    const pair = (d) => [
      {x: x - d, y: y - d, id: 1},
      {x: x + 70 + d, y: y + 70 + d, id: 2},
    ];
    await send("touchStart", pair(0).slice(0, 1));
    await send("touchStart", pair(0));
    await send("touchMove", pair(12));
    await send("touchMove", pair(35));
    await wait(190);
    const during = await board();
    await send("touchEnd", []);
    await wait(340);
    const after = await board();
    assert(Math.abs(after.width / first.width - 2) < 0.02, JSON.stringify({first, during, after}));
    assert.deepEqual(during, after);
    assert(Math.abs((x + 35 - first.x) * 2 - (x + 35 - after.x)) < 2);
    await shot("zoom-pinch");
    await button("이전 보기로 돌아가기").tap();
    await wait(200);
    assert.deepEqual(await board(), first);
    await page.setViewportSize({width: 1390, height: 935});
    await wait();
    assert.deepEqual(await json(), doc);
  },
  async panelGrid({page, wait, insert, shot, json}) {
    const key = (k) => page.keyboard.press(k);
    const dialog = page.locator(".panel-layout");
    const button = (name) => dialog.getByRole("button", {name, exact: true});
    const confirm = button("배치하기");
    const ready = () => dialog.locator(".pl-apply:enabled").waitFor();
    await insert("상평형도");
    const original = await json();
    await key("/");
    await page.locator(".command-palette input").fill("5지선다");
    await key("Enter");
    await ready();
    await button("5지선다").click();
    await ready();
    await wait(230);
    await shot("panel-five");
    assert.equal(await dialog.locator(".pl-preview svg [data-layer]").count(), 15);
    await dialog.getByText("마지막 줄 가운데 정렬").click();
    await ready();
    await dialog.locator('input[aria-label="여백"]').fill("9999");
    await key("Enter");
    await dialog.getByRole("alert").waitFor();
    assert(await confirm.isDisabled());
    await button("초기화").click();
    await ready();
    await button("5지선다").click();
    await ready();
    await dialog.locator('input[aria-label="번호 크기"]').fill("16");
    await key("Control+Enter");
    await dialog.waitFor({state: "hidden"});
    const five = await json();
    assert.deepEqual(
      five.marks.map((m) => m.marks[1].encode.update.text.value),
      ["①", "②", "③", "④", "⑤"],
    );
    assert(five.marks.every((m) => m.marks[0].type === "signalPlot" && m.marks[1].encode.update.fontSize.value === 16));
    await key("Control+z");
    await wait(350);
    assert.deepEqual(await json(), original);
    await insert("물과 얼음의 밀도");
    const two = await json();
    await key("Control+a");
    await wait(240);
    await page.getByRole("button", {name: "비교·선택지 배치", exact: true}).click();
    await ready();
    await button("2번 칸").click();
    await shot("panel-swap");
    await button("1번 칸").click();
    await ready();
    await confirm.click();
    await dialog.waitFor({state: "hidden"});
    const swapped = await json();
    assert.equal(swapped.marks.length, 2);
    assert.deepEqual(
      swapped.marks.map((m) => m.name),
      two.marks.map((m) => m.name),
    );
    assert(swapped.marks[0].x > swapped.marks[1].x);
    await key("Control+z");
    await wait(300);
    assert.deepEqual(await json(), two);
  },
  async panelPhone({page, wait, shot, insert, json}) {
    await insert("상평형도");
    const original = await json();
    await page.setViewportSize({width: 360, height: 720});
    const button = (name) => page.getByRole("button", {name, exact: true});
    await button("빠른 검색").tap();
    await page.locator(".command-palette input").fill("5지선다");
    await page.locator(".command-palette [role=option]").first().tap();
    const dialog = page.locator(".panel-layout");
    await button("5지선다").tap();
    await dialog.locator(".pl-apply:enabled").waitFor();
    await wait(280);
    await shot("panel-phone");
    assert(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth && el.querySelector(".pl-page").clientWidth > 200),
    );
    await page.setViewportSize({width: 320, height: 450});
    await wait();
    await shot("panel-short");
    assert(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth && el.querySelector(".pl-page").clientWidth > 90),
    );
    await button("취소").tap();
    await dialog.waitFor({state: "hidden"});
    await page.setViewportSize({width: 1350, height: 850});
    await wait();
    assert.deepEqual(await json(), original);
  },
  async singleFrame({page, wait, insert, get, json, shot, drag, h}) {
    const key = async (k) => {
      await page.keyboard.press(k);
      await wait(200);
    };
    const button = (name) => page.getByRole("button", {name, exact: true});
    const press = async (name) => {
      await button(name).click();
      await wait();
    };
    const row = page.locator('.layer[data-layer-id="0"] .name');
    const frame = page.locator(".resize-frame");
    const size = async () => frame.locator(".frame-stroke").boundingBox();
    const corner = button("레이어 오른쪽 아래 크기").locator(".resize-target");
    const visible = async () => {
      await frame.waitFor();
      assert.equal(await page.locator(".gizmo .diagram-grip").count(), 0);
    };
    await insert("trajectory");
    const src = await get();
    await key("Control+c");
    await key("Control+Alt+t");
    await key("Control+v");
    await key("s");
    await visible();
    await shot("size-layer");
    const before = await size();
    await press("크기 기준 · 가운데");
    await press("50%");
    await visible();
    const after = await size();
    assert(Math.abs(after.width - before.width / 2) < 1, JSON.stringify({before, after}));
    assert(Math.abs(after.x + after.width / 2 - before.x - before.width / 2) < 1);
    const small = await get();
    assert.equal(small.arcs[0].rise, src.arcs[0].rise / 2);
    assert.deepEqual(
      small.points.map((p) => p.at),
      src.points.map((p) => p.at),
    );
    await key("Escape");
    assert.equal(await frame.count(), 0);
    await h("A 경로 높이").waitFor();
    await row.click({button: "right"});
    await page.getByRole("menuitem", {name: /레이어 크기 조절/}).click();
    await visible();
    await page.keyboard.down("Alt");
    await drag(corner, 70, 21);
    await page.keyboard.up("Alt");
    assert((await get()).arcs[0].rise > small.arcs[0].rise);
    await press("아트보드 안에 맞추기");
    const fit = await size(),
      board = await page.locator(".drawing>svg").boundingBox();
    assert(
      fit.x >= board.x &&
        fit.y >= board.y &&
        fit.x + fit.width <= board.x + board.width &&
        fit.y + fit.height <= board.y + board.height,
    );
    await shot("size-fitted");
    await press("완료");
    await key("Control+z");
    await key("Control+z");
    assert.deepEqual(await get(), small);
    await key("Alt+1");
    assert.deepEqual(await get(), src);
    await press("레이어 크기 조절");
    await visible();
    await key("Enter");
    assert.equal(await frame.count(), 0);
    await key("y");
    const start = await page.locator(".drawing>svg").boundingBox();
    await page.mouse.move(start.x + 230, start.y + 40);
    await page.mouse.down();
    await page.mouse.move(start.x + 295, start.y + 177, {steps: 6});
    await page.mouse.up();
    await wait();
    await press("최저점에 추 놓기");
    const p = (await json()).marks[1];
    await key("s");
    await visible();
    await press("150%");
    const next = (await json()).marks[1];
    assert(Math.abs(p.length * 1.5 - next.length) < 0.00001);
    assert.deepEqual(
      next.positions.map((x) => x.angle),
      p.positions.map((x) => x.angle),
    );
    await key("s");
    await h("A 실 길이").waitFor();
  },
  async rulerGuides({page, wait, json, shot, fresh}) {
    const key = async (k) => {
      await page.keyboard.press(k);
      await wait(170);
    };
    const btn = (name) => page.getByRole("button", {name, exact: true});
    const menu = async (pattern) => {
      await page.getByRole("menuitem", {name: pattern}).click();
      await wait(270);
    };
    const ruler = page.locator(".studio-rulers");
    const guide = (axis, at) => ruler.locator('[data-guide-axis="' + axis + '"][data-guide-value="' + at + '"]');
    const n = () => ruler.locator("button.manual-guide").count();
    const pos = async () => {
      const b = await page.locator(".drawing>svg").boundingBox();
      const z = Number(await page.locator(".gizmo").getAttribute("width")) / 660;
      return (x, y) => [b.x + z * x, b.y + z * y];
    };
    const drag = async (a, b, cancel = false) => {
      await page.mouse.move(...a);
      await page.mouse.down();
      await page.mouse.move(...b, {steps: 7});
      await wait();
      if (cancel) await key("Escape");
      await page.mouse.up();
      await wait(220);
    };
    const original = await json();
    await page.locator(".zoom").click();
    await menu(/눈금자와 안내선/);
    const top = await btn("위쪽 눈금자").boundingBox();
    const side = await btn("왼쪽 눈금자").boundingBox();
    assert((await btn("위쪽 눈금자").locator("svg").boundingBox()).width >= top.width - 1);
    assert((await btn("왼쪽 눈금자").locator("svg").boundingBox()).height >= side.height - 1);
    const p = await pos();
    await drag([side.x + 10, p(0, 230)[1]], p(90, 230));
    await drag([p(252, 0)[0], top.y + 10], p(252, 90));
    await drag([side.x + 10, p(0, 215)[1]], p(332, 215));
    assert.equal(await n(), 3);
    assert.equal(await guide("x", 330).count(), 1);
    await shot("manual-guides");
    await drag(p(90, 123), p(231, 123), true);
    assert.equal(await guide("x", 90).count(), 1);
    await page.mouse.dblclick(...p(90, 140));
    const field = page.getByLabel("세로 안내선 위치", {exact: true});
    await field.fill("500 / 4");
    await field.press("Enter");
    await wait();
    assert.equal(await guide("x", 125).count(), 1);
    await page.keyboard.down("Alt");
    await drag(p(125, 214), p(421, 214));
    await page.keyboard.up("Alt");
    assert.equal(await n(), 4);
    await page.mouse.click(...p(421, 183), {button: "right"});
    await menu(/안내선 삭제/);
    assert.equal(await n(), 3);
    assert.deepEqual(await json(), original);
    await key("r");
    await drag(p(123, 91), p(328, 195));
    const rect = (await json()).marks[0].encode.update;
    assert.deepEqual([rect.x.value, rect.y.value, rect.width.value], [125, 90, 205]);
    await btn("눈금자와 안내선 설정").click();
    await menu(/안내선 잠금$/);
    assert.equal(await ruler.getAttribute("data-locked"), "true");
    await key("Escape");
    await drag(p(246, 158), p(249, 274));
    const shifted = (await json()).marks[0].encode.update;
    assert.equal(shifted.x.value, 125);
    await shot("locked-guides");
    await key("Shift+u");
    assert.equal(await ruler.count(), 0);
    await key("Shift+u");
    await key("Equal");
    const q = await pos();
    const red = await guide("x", 125).boundingBox();
    assert(Math.abs(red.x + red.width / 2 - q(125, 0)[0]) < 1);
    await key("Control+Alt+t");
    assert.equal(await ruler.count(), 0);
    await key("Control+Alt+s");
    await page.getByRole("status").filter({hasText: "탭 2개"}).waitFor();
    await fresh();
    await btn("탭 목록").click();
    await menu(/^저장한 탭 열기/);
    assert.equal(await ruler.count(), 0);
    await key("Alt+1");
    assert.equal(await n(), 3);
    assert.equal(await ruler.getAttribute("data-locked"), "true");
    await btn("눈금자와 안내선 설정").click();
    await menu(/안내선 잠금 해제/);
    await btn("눈금자와 안내선 설정").click();
    await menu(/가로 안내선 추가/);
    const y = page.getByLabel("가로 안내선 위치", {exact: true});
    await y.fill("210.5");
    await y.press("Enter");
    await wait();
    assert.equal(await guide("y", 210.5).count(), 1);
    await btn("눈금자와 안내선 설정").click();
    await menu(/안내선 모두 삭제/);
    assert.equal(await n(), 0);
  },
  async layerSize({page, wait, json, drag, shot, insert}) {
    const b = await page.locator(".drawing>svg").boundingBox();
    const z = Number(await page.locator(".gizmo").getAttribute("width")) / 660;
    const near = (a, b) => assert(Math.abs(a - b) < 0.001, a + " ≠ " + b);
    const key = async (k) => {
      await page.keyboard.press(k);
      await wait(185);
    };
    const frame = () => page.locator(".resize-frame");
    const grip = (name) =>
      frame()
        .getByRole("button", {name: new RegExp(name + " 크기$")})
        .locator(".resize-target");
    const fields = () => page.locator(".selection-size");
    const input = (name) => fields().getByLabel(name, {exact: true});
    const down = (k) => page.keyboard.down(k);
    const release = (k) => page.keyboard.up(k);
    const button = () => fields().getByRole("button", {name: "가로세로 비율 고정"});
    const size = async () =>
      Promise.all(["위치 X", "위치 Y", "너비", "높이"].map(async (n) => Math.round(+(await input(n).inputValue()))));
    const rect = async (x, y, w, h) => {
      await key("r");
      await page.mouse.move(b.x + x * z, b.y + y * z);
      await page.mouse.down();
      await page.mouse.move(b.x + (x + w) * z, b.y + (y + h) * z, {steps: 5});
      await page.mouse.up();
      await wait(240);
    };
    await rect(80, 60, 80, 40);
    await rect(220, 110, 60, 30);
    await key("Control+a");
    assert.deepEqual(await size(), [80, 60, 200, 80]);
    assert.equal(await frame().locator("[data-resize-selection]").count(), 8);
    await shot("resize-batch");
    const initial = await json();
    await down("Alt");
    await drag(grip("영역 오른쪽"), 40 * z, 0);
    await release("Alt");
    const larger = await json();
    assert.deepEqual(await size(), [40, 60, 280, 80]);
    near(larger.marks[0].encode.update.x.value, 40);
    near(larger.marks[1].encode.update.width.value, 84);
    await key("Control+z");
    assert.deepEqual(await json(), initial);
    await down("Shift");
    await drag(grip("오른쪽 아래"), 50 * z, 3);
    await release("Shift");
    assert.deepEqual(await size(), [80, 60, 250, 100]);
    const bigger = await json();
    await button().click();
    assert.equal(await frame().locator("[data-resize-selection]").count(), 4);
    const corner = await grip("오른쪽 아래").boundingBox();
    await page.mouse.move(corner.x + 8, corner.y + 8);
    await page.mouse.down();
    await page.mouse.move(corner.x + 90, corner.y + 21, {steps: 4});
    await wait();
    await shot("resize-preview");
    assert.match(await frame().locator("text:visible").textContent(), /%/);
    await key("Escape");
    await page.mouse.up();
    assert.deepEqual(await json(), bigger);
    await key("Control+g");
    await shot("resize-group");
    await input("너비").fill("100*2");
    await input("너비").press("Enter");
    await wait(360);
    assert.deepEqual(await size(), [80, 60, 200, 80]);
    await key("Control+c");
    await key("Control+Alt+t");
    await key("Control+v");
    assert.equal(await frame().count(), 1);
    await down("Alt");
    await down("Shift");
    await drag(grip("왼쪽 위"), -50 * z, -10 * z);
    await release("Shift");
    await release("Alt");
    const pasted = (await json()).marks[0];
    assert.equal(pasted.type, "group");
    near(pasted.marks[0].encode.update.width.value, 120);
    await key("Alt+1");
    assert.deepEqual(await size(), [80, 60, 200, 80]);
    await insert("trajectory");
    await key("Control+a");
    assert(await button().isDisabled());
    assert.equal(await frame().locator("[data-resize-selection]").count(), 4);
    const old = (await json()).marks[1];
    await drag(grip("오른쪽 아래"), -55 * z, 0);
    const reduced = (await json()).marks[1];
    assert.equal(reduced.type, "trajectory");
    assert(reduced.arcs[0].rise < old.arcs[0].rise);
    assert.deepEqual(
      reduced.points.map((p) => p.at),
      old.points.map((p) => p.at),
    );
    await shot("resize-schematic");
    await key("Control+z");
    assert.deepEqual((await json()).marks[1], old);
  },
  async controlHints({page, insert, wait, shot}) {
    const hint = page.locator('[data-control-hint][role="tooltip"]');
    const hover = async (el, label) => {
      assert.equal(await el.getAttribute("title"), null);
      await el.hover();
      await hint.waitFor({state: "visible", timeout: 1900});
      assert((await hint.innerText()).includes(label));
      const a = await el.boundingBox();
      const b = await hint.boundingBox();
      const {width, height} = page.viewportSize();
      assert(b.x >= 5 && b.y >= 5 && b.x + b.width <= width - 5 && b.y + b.height <= height - 5);
      assert(b.y > a.y + a.height || b.y + b.height < a.y);
      await wait(140);
    };
    await hover(page.getByRole("button", {name: "새 탭", exact: true}), "새 탭");
    assert((await hint.locator("kbd").innerText()).includes("T"));
    await page.keyboard.press("Escape");
    await hint.waitFor({state: "hidden"});
    await insert("두 진자의 최대각 비교");
    const spin = page.getByRole("spinbutton", {name: "(가) 최대각(°)", exact: true});
    await hover(spin, "계산식");
    assert.equal(await hint.locator("kbd").count(), 2);
    await shot("sidebar-number-help");
    await spin.click();
    await hint.waitFor({state: "hidden"});
    await hover(page.getByRole("button", {name: "속성 연결 해제"}), "그룹은 그대로");
    await page.mouse.move(1, 86);
    await hint.waitFor({state: "hidden"});
  },
  async sharedGrips({page, insert, wait, shot, drag, get, h, fresh}) {
    const grip = (label) =>
      page
        .locator('g[data-gizmo="sharedGrip"]')
        .filter({has: page.locator("circle,rect")})
        .and(page.getByRole("button", {name: label, exact: true}));
    const value = async (field) => (await get()).parameters.spec.state[field];
    const undo = async () => {
      await page.keyboard.press("Control+z");
      await wait(240);
    };
    await insert("숫자 회전판");
    await shot("shared-dial-grips");
    await grip("바늘 방향").waitFor();
    await grip("바늘 방향").press("ArrowRight");
    await wait(250);
    assert.equal(await value("target"), 3);
    await undo();
    assert.equal(await value("target"), 2);
    await drag(h("바늘 방향"), 42, 68);
    assert.equal(await value("target"), 3);
    await drag(h("회전판 칸 수"), 51, 0);
    assert.equal(await value("n"), 11);
    await undo();
    assert.equal(await value("n"), 8);
    await fresh();
    await insert("렌즈 장치와 광선 비교");
    await shot("shared-lens-grips");
    await drag(h("물체와 렌즈 사이 거리 1"), 30, 0);
    const lens = await get();
    assert(lens.parameters.spec.state.distance > 25);
    assert.equal(lens.marks[0].parts[0].at, lens.marks[2].parts[0].at);
    await fresh();
    await insert("수요·공급 이동 비교");
    await shot("shared-market-grips");
    await drag(h("공급 곡선 이동 2"), 0, 8);
    const q = await get();
    assert(q.parameters.spec.state.amount > 2);
    assert.equal(q.marks[0].yAxis.unit, q.marks[2].yAxis.unit);
    await fresh();
    await insert("두 물체의 운동 비교");
    await shot("shared-motion-grips");
    await drag(h("가속 시간(s) 1"), 41, 0);
    const first = await get();
    assert(first.parameters.spec.state.t > 4);
    assert.equal(first.marks[0].series[0].knots[1].x + first.marks[2].series[0].knots[1].x, 8);
    const end = h("나중 속력(m/s) 1");
    const before = await end.boundingBox();
    await drag(end, 0, -28);
    assert((await value("f")) > first.parameters.spec.state.f);
    const after = await end.boundingBox();
    assert(before.y - after.y > 16 && Math.abs(before.x - after.x) < 1, "the knot follows the vertical drag");
    assert.equal((await get()).marks[0].yAxis.unit, first.marks[0].yAxis.unit);
    await shot("shared-motion-moved");
  },
  async sharedSwing({page, insert, wait, shot, drag, get, h}) {
    await insert("두 진자의 최대각 비교");
    const first = h("진자 최대각 1");
    const next = h("진자 최대각 2");
    await shot("shared-swing");
    const origin = await get();
    const b = await next.boundingBox();
    await page.keyboard.down("Shift");
    try {
      await drag(first, -29, -23);
    } finally {
      await page.keyboard.up("Shift");
    }
    const edited = await get();
    assert.equal(edited.parameters.spec.state.first % 5, 0);
    assert(edited.parameters.spec.state.first > 30);
    assert.equal(edited.parameters.spec.state.second, 50);
    const end = await next.boundingBox();
    assert(Math.hypot(b.x - end.x, b.y - end.y) < 0.25);
    const range = page.getByRole("slider", {name: "(나) 최대각(°) 슬라이더"});
    await range.press("Home");
    await wait(260);
    const final = await get();
    assert.equal(final.parameters.spec.state.second, 15);
    for (const i of [0, 2]) {
      assert.equal(final.marks[i].length, origin.marks[i].length);
      assert.equal(final.marks[i].x, origin.marks[i].x);
      assert.equal(final.marks[i].y, origin.marks[i].y);
    }
    await shot("shared-swing-moved");
  },
  async sharedObject({page, insert, get, wait, shot, json}) {
    const spin = (name) => page.getByRole("spinbutton", {name, exact: true});
    const press = async (key) => {
      await page.keyboard.press(key);
      await wait(270);
    };
    const set = async (name, v) => {
      await spin(name).fill(String(v));
      await press("Enter");
    };
    const check = page.getByRole("radiogroup", {name: "바늘 표시"}).getByRole("radio", {name: "Off"});
    await insert("숫자 회전판");
    await shot("shared-dial");
    await set("칸 수", 12);
    let m = await get();
    assert.equal(m.marks[0].bands[0].slices.length, 12);
    assert.equal(m.parameters.spec.state.n, 12);
    const range = page.getByRole("slider", {name: "바늘이 가리킬 칸 슬라이더"});
    assert.equal(await range.getAttribute("aria-valuemax"), "12");
    await range.press("End");
    await wait(280);
    assert.equal((await get()).parameters.spec.state.target, 12);
    await set("칸 수", 7);
    assert.equal((await get()).parameters.spec.state.target, 7);
    await check.click();
    await wait(250);
    assert.equal(await range.count(), 0);
    assert.equal((await get()).marks.length, 2);
    await press("Control+z");
    await range.waitFor();
    assert.equal((await get()).marks.length, 3);
    await press("Control+Alt+k");
    await page.getByRole("textbox", {name: "요소 이름"}).fill("7칸 회전판");
    await page.locator(".element-image img").waitFor();
    await page.locator(".element-form").getByRole("button", {name: "저장", exact: true}).click();
    await page.locator(".element-shelf [data-asset]").filter({hasText: "7칸 회전판"}).first().click();
    await wait(420);
    await set("칸 수", 10);
    const doc = await json();
    assert.deepEqual(
      doc.marks.map((m) => m.parameters.spec.state.n),
      [7, 10],
    );
    await shot("shared-reuse");
    await page.getByRole("button", {name: "속성 연결 해제"}).click();
    await wait(300);
    assert.equal((await json()).marks[1].parameters, undefined);
    await press("Control+z");
    await spin("칸 수").waitFor();
    await press("Control+Shift+g");
    assert.equal((await json()).marks.length, 4);
  },
  async observations({page, insert, wait, shot, get, drag, h}) {
    await insert("측정값 표와 그래프");
    const button = (name) => page.getByRole("button", {name, exact: true});
    await shot("observations-linked");
    const before = await get();
    assert.equal(before.parameters.spec.state.mask, "");
    const dot = h("측정값 B4");
    const coord = await dot.boundingBox();
    await drag(dot, 0, -24);
    const after = await get();
    const n = after.parameters.spec.state.data[3][1];
    assert(n > 45);
    assert.equal(after.marks[0].rows[4].cells[1].text, String(n));
    assert.equal(after.marks[1].series[0].knots[3].y, n);
    assert.equal(after.marks[1].yAxis.unit, before.marks[1].yAxis.unit);
    assert(Math.abs(coord.y - (await dot.boundingBox()).y - 24) < 4);
    await button("표에서 가릴 칸").click();
    const picker = page.getByRole("dialog", {name: "표의 빈칸 고르기"});
    const cell = (name) => picker.locator('[data-cell="' + name + '"]');
    await cell("B4").click();
    await cell("B4").press("ArrowRight");
    assert(await cell("C4").evaluate((e) => e === document.activeElement));
    await cell("C4").press("Space");
    await wait(240);
    await shot("observations-blanks");
    assert.equal(await cell("B4").getAttribute("aria-pressed"), "true");
    await picker.getByRole("button", {name: "완료"}).click();
    await wait(200);
    const hidden = await get();
    assert.equal(hidden.parameters.spec.state.mask, "B4, C4");
    assert.equal(hidden.marks[0].rows[4].cells[1].text, "㉠");
    assert.equal(hidden.marks[0].rows[4].cells[2].text, "㉡");
    assert.equal(hidden.marks[1].series[0].knots[3].y, n);
    await button("측정 자료 표로 편집").click();
    const grid = page.locator(".linked-table-dialog");
    const field = grid.locator('[data-cell="B4"]');
    assert.equal(await field.inputValue(), String(n));
    await field.fill("52");
    await field.press("Enter");
    await grid.getByRole("button", {name: "표 적용"}).click();
    await wait(200);
    const updated = await get();
    assert.equal(updated.marks[1].series[0].knots[3].y, 52);
    assert.equal(updated.marks[0].rows[4].cells[1].text, "㉠");
    await button("표에서 가릴 칸").click();
    await picker.getByRole("button", {name: "모두 표시"}).click();
    await picker.getByRole("button", {name: "완료"}).click();
    await wait(200);
    assert.equal((await get()).marks[0].rows[4].cells[1].text, "52");
    await selectChoice(page.locator('.linked-fields [data-field="style"] .search-select'), {label: "산점도"});
    await wait(200);
    assert((await get()).marks[1].series.every((s) => s.markersOnly));
    await shot("observations-dots");
  },
  async sharedCharts({page, insert, get, wait, shot, fresh}) {
    for (const [name, label, value, screen] of [
      ["두 물체의 운동 비교", "가속 시간(s)", 5, "motion"],
      ["렌즈 장치와 광선 비교", "물체 거리 (cm)", 15, "lenses"],
      ["수요·공급 이동 비교", "가격 기준 이동 폭", 4, "market"],
    ]) {
      if (screen !== "motion") await fresh();
      await insert(name);
      const control = page.getByRole("spinbutton", {name: label, exact: true});
      await control.fill(String(value));
      await control.press("Enter");
      await wait(280);
      await shot("shared-" + screen);
      let m = await get();
      assert(m.parameters);
      assert.equal(m.marks.length, 4);
      assert.equal(m.marks[0].type, screen === "lenses" ? "opticalBench" : "signalPlot");
      assert.equal(m.marks[0].type, m.marks[2].type);
      if (screen === "lenses") {
        await selectChoice(page.locator(".linked-fields .search-select"), {label: "오목 렌즈"});
        await wait(230);
        m = await get();
        assert.equal(m.marks[0].parts[0].profile, "concave");
        assert.deepEqual(m.marks[0].parts, m.marks[2].parts);
        await shot("shared-concave");
      }
    }
  },
  async savedElements({page, json, wait, shot, insert, fresh}) {
    const press = async (k) => {
      await page.keyboard.press(k);
      await wait(220);
    };
    const button = (name) => page.getByRole("button", {name, exact: true});
    const field = page.getByRole("textbox", {name: "요소 이름"});
    const art = () => page.locator(".board");
    const row = (id) => page.locator('.layer[data-layer-id="' + id + '"] .name');
    const mine = (name) => page.locator(".element-shelf [data-asset]").filter({hasText: name}).first();
    const save = async (name) => {
      await field.fill(name);
      await page.locator(".element-image img").waitFor();
      await wait(280);
      await shot("store-" + (name === "마찰 모형" ? "group" : "science"));
      await page.locator(".element-form").getByRole("button", {name: "저장", exact: true}).click();
      await mine(name).waitFor();
    };
    await insert("rect");
    await insert("text");
    await press("Control+a");
    await row(0).click({button: "right"});
    await page.getByRole("menuitem", {name: /내 요소에 저장/}).click();
    await save("마찰 모형");
    assert.equal((await json()).marks.length, 2);
    await page.locator(".asset-search input").fill("공의 궤적");
    await page.keyboard.press("Tab");
    await press("Control+Alt+t");
    await button("에셋").click();
    await mine("마찰 모형").dragTo(art(), {targetPosition: {x: 193, y: 125}});
    await wait(420);
    const result = await json();
    assert.equal(result.marks.length, 1);
    assert.equal(result.marks[0].type, "group");
    assert.equal(result.marks[0].name, "마찰 모형");
    const box = await page.locator(".drawing [data-layer='0']").first().boundingBox();
    const board = await art().boundingBox();
    assert(Math.abs(box.x + box.width / 2 - board.x - 193) < 2);
    assert(Math.abs(box.y + box.height / 2 - board.y - 125) < 2);
    assert.deepEqual(
      result.marks[0].marks.map((m) => m.type),
      ["rect", "text"],
    );
    await shot("element-placed");
    await press("Control+Shift+g");
    assert.equal((await json()).marks.length, 2);
    await press("Control+z");
    await press("Control+z");
    assert(!(await json()).marks?.length);
    await button("레이어").click();
    await insert("trajectory");
    await press("Control+Alt+k");
    await save("공의 궤적");
    await shot("element-shelf");
    await press("Alt+1");
    assert.equal(await page.locator(".asset-search input").inputValue(), "공의 궤적");
    await mine("공의 궤적").click();
    await wait(250);
    const saved = (await json()).marks.at(-1);
    assert.equal(saved.type, "trajectory");
    assert.equal(saved.name, "공의 궤적");
    assert.equal(saved.points.length, 3);
    await fresh();
    await press("i");
    await page.locator(".insert-dialog input").fill("공의 궤적");
    await page.locator(".insert-list button").filter({hasText: "공의 궤적"}).waitFor();
    await press("Enter");
    assert.equal((await json()).marks[0].type, "trajectory");
    await button("에셋").click();
    await mine("마찰 모형").click({button: "right"});
    await field.fill("힘 모형");
    await button("변경 저장").click();
    await mine("힘 모형").waitFor();
    await page.locator(".asset-search input").fill("힘 모형");
    assert.equal(await page.locator(".asset-list [data-asset]").count(), 1);
    await button("힘 모형 관리").click();
    const event = page.waitForEvent("download");
    await button("JSON 받기").click();
    const dl = await event;
    assert.equal(dl.suggestedFilename(), "힘 모형.figure.json");
    const exported = JSON.parse(await readFile(await dl.path(), "utf8"));
    assert.equal(exported.marks[0].marks.length, 2);
    assert.equal(exported.marks[0].name, "힘 모형");
    await button("요소 삭제").click();
    await page.locator(".element-form").getByRole("button", {name: "삭제", exact: true}).click();
    await page.locator(".element-form").waitFor({state: "hidden"});
    await wait();
    assert.equal(await mine("힘 모형").count(), 0);
    assert.equal((await json()).marks.length, 1);
  },
  async copyDrag({page, wait, json, shot}) {
    const b = await page.locator(".drawing>svg").boundingBox();
    const z = b.width / 660;
    const p = (x, y) => [b.x + x * z, b.y + y * z];
    const key = async (k) => {
      await page.keyboard.press(k);
      await wait();
    };
    const begin = async (x, y, r, t) => {
      await page.mouse.move(...p(x, y));
      await page.mouse.down();
      await page.mouse.move(...p(r, t), {steps: 7});
      await wait();
    };
    const up = async () => {
      await page.mouse.up();
      await wait(200);
    };
    const down = (k) => page.keyboard.down(k);
    const lift = (k) => page.keyboard.up(k);
    const coords = async () =>
      (await json()).marks.map((m) => ["x", "y"].map((k) => Math.round(m.encode.update[k].value)));
    await key("r");
    await begin(83, 54, 160, 133);
    await up();
    await down("Alt");
    await down("Shift");
    await begin(116, 103, 219, 115);
    await shot("duplicate-drag");
    assert.equal(await page.locator("[data-copy-preview]").count(), 1);
    assert.equal(await page.locator(".drawing [data-layer]").count(), 1);
    assert.match(await page.locator(".copy-preview text").textContent(), /복제.*103.*0/);
    await up();
    await lift("Shift");
    await lift("Alt");
    assert.equal(await page.locator("[data-copy-preview]").count(), 0);
    assert.deepEqual(await coords(), [
      [83, 54],
      [186, 54],
    ]);
    await key("Control+d");
    assert.deepEqual(await coords(), [
      [83, 54],
      [186, 54],
      [289, 54],
    ]);
    await key("Control+a");
    await down("Alt");
    await begin(118, 106, 167, 237);
    assert.equal(await page.locator("[data-copy-preview]").count(), 3);
    await key("Escape");
    await up();
    assert.equal(await page.locator("[data-copy-preview]").count(), 0);
    await begin(118, 106, 156, 235);
    await up();
    await lift("Alt");
    assert.deepEqual(await coords(), [
      [83, 54],
      [186, 54],
      [289, 54],
      [121, 183],
      [224, 183],
      [327, 183],
    ]);
    assert.equal(await page.locator(".layer.picked").count(), 3);
    await shot("duplicate-multiple");
    await key("Control+z");
    assert.equal((await coords()).length, 3);
    await key("Control+z");
    assert.equal((await coords()).length, 2);
    await key("Escape");
    await down("Alt");
    await begin(102, 96, 262, 200);
    await up();
    await lift("Alt");
    assert.deepEqual(await coords(), [
      [83, 54],
      [243, 158],
      [186, 54],
    ]);
    await key("ArrowRight");
    await key("Control+d");
    assert.deepEqual((await coords())[2], [256, 170]);
  },
  async lockLayers({page, wait, json, shot}) {
    const b = await page.locator(".drawing>svg").boundingBox();
    const pos = (x, y) => [b.x + x, b.y + y];
    const press = async (key) => {
      await page.keyboard.press(key);
      await wait();
    };
    const drag = async (x, y, r, t) => {
      await page.mouse.move(...pos(x, y));
      await page.mouse.down();
      await page.mouse.move(...pos(r, t), {steps: 6});
      await page.mouse.up();
      await wait();
    };
    const row = (id) => page.locator('.layer[data-layer-id="' + id + '"]');
    const drawing = page.locator(".drawing");
    for (const [x, y, r, t] of [
      [86, 76, 277, 296],
      [218, 133, 403, 280],
    ]) {
      await press("r");
      await drag(x, y, r, t);
    }
    await press("Control+Shift+l");
    assert((await json()).marks[1].locked);
    assert.equal(await drawing.locator("[data-locked]").count(), 1);
    await page.mouse.click(...pos(242, 222));
    await wait();
    assert.equal(await row(0).locator(".name").getAttribute("aria-pressed"), "true");
    await press("ArrowRight");
    // Crossing a locked layer with the marquee still selects only the other layer.
    await press("Escape");
    await drag(55, 45, 436, 318);
    assert.equal(await page.locator(".layer.picked").count(), 1);
    await press("Control+a");
    assert.equal(await page.locator(".layer.picked").count(), 1);
    await press("t");
    await page.mouse.click(...pos(336, 341));
    const editor = page.getByRole("textbox", {name: "라벨 편집"});
    await editor.fill("보호된 표기");
    await editor.press("Enter");
    await wait();
    await row(2).locator(".name").click({button: "right"});
    await page.getByRole("menuitem", {name: /레이어 잠금/}).click();
    await wait();
    const txt = await drawing.locator("text").last().boundingBox();
    await page.mouse.dblclick(txt.x + txt.width / 2, txt.y + txt.height / 2);
    await wait();
    assert.equal(await editor.count(), 0);
    await shot("locked-artwork");
    await row(1).locator(".lock").click();
    await wait();
    await press("Control+a");
    assert.equal(await page.locator(".layer.picked").count(), 2);
    await press("Control+g");
    assert.equal((await json()).marks[0].type, "group");
    await press("Control+Shift+l");
    await press("Control+a");
    assert.equal(await page.locator('.layer.picked[data-layer-id]:not([data-layer-id=""])').count(), 0);
    await press("Delete");
    assert.equal((await json()).marks.length, 2);
    await press("Control+Alt+Shift+l");
    assert.equal(await drawing.locator("[data-locked]").count(), 0);
    await press("Control+z");
    assert.equal(await drawing.locator("[data-locked]").count(), 2);
    await row(0).locator(".name").click({button: "right", force: true});
    await page.getByRole("menuitem", {name: "잠금 해제", exact: true}).click();
    await wait();
    assert(!(await json()).marks[0].locked);
    assert((await json()).marks[1].locked);
    await shot("unlock-group");
  },
  async tabSet({page, wait, insert, fresh, json, shot}) {
    const p = page;
    const current = () => p.locator(".document-tabs [role=tab][aria-selected=true]");
    const tab = p.locator(".document-tabs [role=tab]");
    const btn = (name) => p.getByRole("button", {name, exact: true});
    const key = async (k) => {
      await p.keyboard.press(k);
      await wait(180);
    };
    const menu = async (pattern) => {
      await btn("탭 목록").click();
      await p.getByRole("menuitem", {name: pattern}).click();
      await wait(310);
    };
    const rename = async (t) => {
      await current().dblclick();
      const input = p.getByRole("textbox", {name: "탭 이름"});
      await input.fill(t);
      await input.press("Enter");
      await wait(230);
    };
    await insert("수직선과 구간");
    await rename("기준선");
    const first = await json();
    await key("Equal");
    const zoom = await p.locator(".zoom").innerText();
    await key("Control+Alt+t");
    await insert("자료표");
    await rename("관측 자료");
    await key("Control+Alt+t");
    await key("Alt+1");
    await menu("열린 탭 구성 저장");
    await p.getByRole("status").filter({hasText: "탭 3개"}).waitFor();
    const order = await tab.allTextContents();
    await key("Alt+2");
    await insert("포물선과 운동 경로");
    await p.locator(".document-state[data-state=saved]").waitFor();
    const second = await json();
    assert.equal(second.marks.length, 2);
    await fresh();
    await menu(/^저장한 탭 열기/);
    assert.deepEqual(await tab.allTextContents(), order);
    assert.equal(await current().textContent(), "기준선");
    assert.equal(await p.locator(".zoom").innerText(), zoom);
    assert.deepEqual(await json(), first);
    await tab.nth(1).click();
    assert.deepEqual(await json(), second);
    await btn("새 탭").click();
    await wait();
    await rename("열어 둔 파일");
    await menu(/^저장한 탭 열기/);
    assert.deepEqual(await tab.allTextContents(), ["열어 둔 파일", ...order]);
    await shot("saved-tab-set");
    await key("Control+Alt+s");
    await p.getByRole("status").filter({hasText: "탭 4개"}).waitFor();
  },
  async tabFiles({page, json, wait, shot}) {
    const p = page;
    const tabs = p.locator(".document-tabs [role=tab]");
    const current = p.locator(".document-tabs [role=tab][aria-selected=true]");
    const button = (name) => p.getByRole("button", {name, exact: true});
    const payload = (name, width, broken = false) => ({
      name: name + ".figure.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        broken ? "{.invalid" : JSON.stringify({figureVersion: 1, page: {width, height: 245}, marks: []}),
      ),
    });
    await p
      .getByLabel("JSON 파일 열기")
      .setInputFiles([payload("첫 도판", 430), payload("읽기 실패", 470, true), payload("첫 도판", 560)]);
    await p.getByRole("alert").filter({hasText: "읽기 실패"}).waitFor();
    await button("오류 닫기").click();
    assert.deepEqual(await tabs.allTextContents(), ["첫 도판", "첫 도판 2"]);
    assert.equal((await json()).page.width, 560);
    await tabs.first().click();
    assert.equal((await json()).page.width, 430);
    await p.keyboard.press("Shift+r");
    await p.locator(".library input[type=file]").setInputFiles({
      name: "연습.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64",
      ),
    });
    const img = p.locator(".reference-image img");
    await img.waitFor();
    const original = await img.getAttribute("src");
    assert.match(original, /^blob:/);
    await button("겹치기").click();
    await wait();
    await tabs.last().click();
    await wait();
    assert.equal(await p.locator(".reference-tools").count(), 0);
    await tabs.first().click();
    await wait();
    const trace = p.locator(".trace-image");
    assert.equal(await trace.getAttribute("src"), original);
    await tabs.first().click({button: "right"});
    await p.getByRole("menuitem", {name: "탭 복제"}).click();
    await wait(340);
    assert.notEqual(await trace.getAttribute("src"), original);
    await button("원본 닫기").click();
    await tabs.first().click();
    await wait();
    assert(await trace.evaluate((im) => im.complete && im.naturalWidth > 0));
    await button("원본 닫기").click();
    await wait();
    await p.keyboard.press("Control+s");
    await p.locator(".document-state[data-state=saved]").waitFor();
    const n = await tabs.count();
    await tabs.last().click();
    await button("최근 문서").click();
    await button("열기 · 첫 도판").click();
    await wait(230);
    assert.equal(await current.textContent(), "첫 도판");
    assert.equal(await tabs.count(), n);
    await p.setViewportSize({width: 390, height: 844});
    await wait(200);
    await button("새 탭").click();
    await wait(245);
    await shot("tab-strip-mobile");
    const box = await current.boundingBox();
    assert(box.x > 0 && box.x + box.width < 390);
    await button("탭 목록").click();
    await wait(280);
    await shot("tab-overflow");
    await p.getByRole("menuitem", {name: /첫 도판 2/}).click();
    await wait();
    assert.equal(await current.textContent(), "첫 도판 2");
    assert.equal(await p.locator(".drawing>svg").count(), 1);
  },
  async documentTabs({page, wait, shot, json, insert, open}) {
    const tablist = page.getByRole("tablist", {name: "작업 파일"});
    const tabs = tablist.getByRole("tab");
    const selected = () => tablist.getByRole("tab", {selected: true});
    const name = async (t) => {
      await selected().dblclick();
      const input = page.getByRole("textbox", {name: "탭 이름"});
      await input.fill(t);
      await input.press("Enter");
      await wait();
    };
    const press = async (k) => {
      await page.keyboard.press(k);
      await wait(225);
    };
    const btn = (name) => page.getByRole("button", {name, exact: true});
    const count = async (n) => assert.equal(await tabs.count(), n);
    const menu = async (item, i) => {
      await (i === undefined ? selected() : tabs.nth(i)).click({button: "right"});
      await page.getByRole("menuitem", {name: item}).click();
      await wait(290);
    };
    const view = async () => {
      const b = await page.locator(".drawing>svg").boundingBox();
      return [b.x, b.y, b.width].map((x) => Math.round(x));
    };
    await count(1);
    await insert("포물선과 운동 경로");
    await name("역학 / 물체 A");
    assert.equal(await selected().textContent(), "역학 - 물체 A");
    await press("Control+c");
    const a = await json();
    assert.equal(a.marks.length, 1);
    await press("Equal");
    await page.keyboard.down("Space");
    await page.mouse.move(510, 500);
    await page.mouse.down();
    await page.mouse.move(616, 464, {steps: 5});
    await page.mouse.up();
    await page.keyboard.up("Space");
    await wait();
    const first = await view();
    await btn("새 탭").click();
    await wait();
    await count(2);
    assert.equal((await json()).marks.length, 0);
    await name("두 번째 문서");
    await press("Control+v");
    const b = await json();
    assert.equal(b.marks.length, 1);
    assert.equal(b.marks[0].type, "trajectory");
    assert.notDeepEqual(b, a);
    await press("Control+z");
    assert.equal((await json()).marks.length, 0);
    await press("Alt+1");
    assert.deepEqual(await view(), first);
    assert.deepEqual(await json(), a);
    assert.equal(await page.locator('.layer.picked[data-layer-id="0"]').count(), 1);
    await press("Control+z");
    assert.equal((await json()).marks.length, 0);
    await press("Control+Alt+ArrowRight");
    assert.equal(await selected().textContent(), "두 번째 문서");
    await press("Control+Shift+z");
    assert.deepEqual(await json(), b);
    await menu("탭 복제");
    await count(3);
    assert.equal(await selected().textContent(), "두 번째 문서 사본");
    assert.deepEqual(await json(), b);
    await press("Control+a");
    await press("Delete");
    assert.equal((await json()).marks.length, 0);
    await page.locator(".file-tab").last().click({button: "middle"});
    await wait(440);
    await count(2);
    assert.deepEqual(await json(), b);
    await press("Control+Alt+Shift+t");
    await count(3);
    await press("Control+z");
    assert.deepEqual(await json(), b);
    await menu("왼쪽으로 이동");
    assert.equal(await tabs.nth(1).getAttribute("aria-selected"), "true");
    const loc = tabs.last();
    await loc.dragTo(tabs.first(), {targetPosition: {x: 5, y: 15}});
    await wait();
    assert.equal(await tabs.first().textContent(), "두 번째 문서");
    await menu("오른쪽 탭 닫기", 1);
    await count(2);
    await press("Control+Alt+t");
    await count(3);
    await press("p");
    const rect = await page.locator(".board").boundingBox();
    const point = (x, y) => page.mouse.click(rect.x + x, rect.y + y);
    await point(115, 177);
    await point(227, 71);
    await press("Alt+1");
    assert.deepEqual(await json(), b);
    await press("Alt+3");
    await page.getByText("2개 점", {exact: true}).waitFor();
    await point(315, 226);
    await press("Enter");
    assert.equal((await json()).marks[0].shapes[0].knots.length, 3);
    await open("과학 삽화와 윤곽선", "2026-JUN-chem1-Q01-F01");
    await count(4);
    await shot("file-tabs");
    const textarea = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    const word = await page.locator(".drawing text").filter({hasText: "에탄올"}).first().boundingBox();
    await page.mouse.dblclick(word.x + 5, word.y + word.height / 2);
    await textarea.fill("기호 A");
    await tabs.first().click();
    await wait(400);
    await tabs.last().click();
    await wait(240);
    assert.equal((await json()).marks[15].annotations[1].text, "기호 A");
    await menu("다른 탭 닫기");
    await count(1);
    await press("Control+Alt+w");
    await wait(310);
    await count(1);
    assert.equal((await json()).marks.length, 0);
    await btn("탭 목록").click();
    await page.getByRole("menuitem").filter({hasText: "2026 6월 모의평가"}).first().click();
    await wait(310);
    await count(2);
    assert.equal((await json()).marks[15].annotations[1].text, "기호 A");
  },
  async localBackup({page, insert, json}) {
    await page.addInitScript(() =>
      Object.defineProperty(window, "indexedDB", {
        get() {
          throw new DOMException("Storage disabled");
        },
      }),
    );
    await page.reload();
    await page.locator(".insert-trigger").waitFor();
    await insert("자료표");
    const message = page.locator(".save-warning");
    await message.waitFor();
    const pending = page.waitForEvent("download");
    await message.getByRole("button", {name: "JSON 받기"}).click();
    const result = await pending;
    assert.deepEqual(JSON.parse(await readFile(await result.path(), "utf-8")), await json());
    await message.waitFor({state: "hidden"});
  },
  async drafts({page, wait, shot, fresh, insert, json}) {
    const p = page;
    const btn = (name, q = p) => q.getByRole("button", {name, exact: true});
    const saved = async (q = p) => q.locator(".document-state[data-state=saved]").waitFor();
    const recent = async (q = p) => {
      await btn("최근 문서", q).click();
      await q.locator(".recent-dialog .draft-list[aria-busy=false]").waitFor();
    };
    const rename = async (title, q = p, key = "Enter") => {
      await q.locator(".document-title").dblclick();
      const field = q.getByRole("textbox", {name: "문서 이름", exact: true});
      await field.fill(title);
      await field.press(key);
    };
    const reopen = async (title, q = p) => {
      await recent(q);
      await btn("열기 · " + title, q).click();
      await q.locator(".recent-dialog").waitFor({state: "hidden"});
      await saved(q);
    };
    await recent();
    await p.getByText("아트보드에서 그리기 시작하면 여기에 저장됩니다.").waitFor();
    await p.keyboard.press("Escape");
    await insert("자료표");
    await saved();
    await rename("화학 / 시료");
    const title = "화학 - 시료";
    await saved();
    await rename("잘못 쓴 이름", p, "Escape");
    assert.equal(await p.locator(".document-title span").textContent(), title);
    const before = await json();
    await p.locator(".layer .visibility").first().click({force: true});
    await wait(250);
    await saved();
    assert.equal(await p.locator(".table-host").count(),0);
    await recent();
    assert.equal(await p.locator(".draft-row").count(), 1);
    await p.keyboard.press("Escape");
    await fresh();
    assert.equal((await json()).marks.length, 0);
    await reopen(title);
    assert.deepEqual(await json(), before);
    assert.equal(await p.locator(".layer .visibility.off").count(), 1);
    await p.locator(".layer .visibility").first().click({force: true});
    await wait(230);
    await saved();
    const second = await page.context().newPage();
    try {
      second.setDefaultTimeout(8000);
      await second.goto(page.url());
      await reopen(title, second);
      await rename("첫 번째 탭");
      await wait(200);
      await saved();
      await rename("두 번째 탭", second);
      await second.locator(".document-state[data-state=fork]").waitFor();
      await recent();
      await btn("열기 · 두 번째 탭").waitFor();
      assert.equal(await page.locator(".draft-row").count(), 2);
      await wait(250);
      assert(
        await page
          .locator(".draft-preview img")
          .first()
          .evaluate((x) => x.naturalWidth > 0),
      );
      await shot("recent-artboards");
      const search = page.getByRole("searchbox", {name: "최근 문서 검색"});
      await search.fill("두번째");
      assert.equal(await page.locator(".draft-row").count(), 1);
      const dl = p.waitForEvent("download");
      await btn("내보내기 · 두 번째 탭").click();
      const result = await dl;
      assert.equal(result.suggestedFilename(), "두 번째 탭.figure.json");
      assert.deepEqual(JSON.parse(await readFile(await result.path(), "utf-8")), before);
      await btn("삭제 · 두 번째 탭").click();
      await btn("취소").click();
      await btn("삭제 · 두 번째 탭").click();
      await btn("삭제").click();
      await btn("최근 문서 검색 지우기").click();
      assert.equal(await search.inputValue(), "");
      await btn("열기 · 두 번째 탭").waitFor({state: "hidden"});
      assert.equal(await page.locator(".draft-row").count(), 1);
      await p.keyboard.press("Escape");
    } finally {
      await second.close();
    }
    await fresh();
    await reopen("첫 번째 탭");
    const dl = p.waitForEvent("download");
    await p.keyboard.press("Control+Shift+s");
    assert.equal((await dl).suggestedFilename(), "첫 번째 탭.figure.json");
  },
  async artboard({page, wait, shot, json, h, drag}) {
    const press = (k) => page.keyboard.press(k);
    const surface = page.locator(".drawing>svg");
    const button = (name) => page.getByRole("button", {name, exact: true});
    await button("한 칸").click();
    await wait();
    assert.deepEqual((await json()).page, {width: 330, height: 330});
    await page.keyboard.down("Shift");
    await drag(h("아트보드 오른쪽 아래 크기"), 50, 12);
    await page.keyboard.up("Shift");
    const larger = await json();
    assert(larger.page.width > 338);
    assert.equal(larger.page.width, larger.page.height);
    await button("가로").click();
    await wait();
    await shot("blank-artboard");
    const b = await surface.boundingBox();
    const ink = async (key, x, y, x2, y2) => {
      await press(key);
      await page.mouse.move(b.x + x, b.y + y);
      await page.mouse.down();
      await page.mouse.move(b.x + x2, b.y + y2, {steps: 4});
      await page.mouse.up();
      await wait(210);
    };
    await ink("r", 81, 50, 244, 182);
    await ink("l", 300, 94, 377, 152);
    await press("Escape");
    await wait();
    const before = await json();
    assert.deepEqual(
      before.marks.map((m) => m.type),
      ["rect", "rule"],
    );
    const coords = (f) => f.marks.map((m) => m.encode.update);
    const displacement = (f) => coords(f)[0].x.value - coords(f)[1].x.value;
    await drag(h("아트보드 왼쪽 위 크기"), -42, -24);
    const after = await json();
    assert(after.page.width > before.page.width + 30);
    assert(Math.abs(displacement(after) - displacement(before)) < 0.002);
    assert(Math.abs(coords(before)[1].x2.value + after.page.width - 660 - coords(after)[1].x2.value) < 0.001);
    await press("Control+z");
    await wait();
    assert.deepEqual(await json(), before);
    const margin = page.getByRole("spinbutton", {name: "바깥 여백"});
    await margin.fill("17");
    await margin.press("Enter");
    await button("내용에 맞추기").click();
    await wait(270);
    const fit = await json();
    assert(fit.page.width < 400);
    assert(Math.abs(coords(fit)[0].x.value - 17) < 1.01);
    assert(Math.abs(displacement(fit) - displacement(before)) < 0.002);
    await shot("fit-print-area");
    await drag(h("아트보드 오른쪽 크기"), -127, 0);
    await page.locator(".page-overflow").click();
    await wait(230);
    const extended = await json();
    assert(extended.page.width >= coords(extended)[1].x2.value + 7);
    assert.equal(extended.page.height, fit.page.height);
    const edge = await h("아트보드 왼쪽 크기").boundingBox();
    await page.mouse.move(edge.x + 7, edge.y + 17);
    await page.mouse.down();
    await page.mouse.move(edge.x + 67, edge.y + 17, {steps: 3});
    await press("Escape");
    await page.mouse.up();
    await wait(200);
    assert.deepEqual(await json(), extended);
  },
  async ratio({page, wait, shot, h, get, drag}) {
    const b = await page.locator(".drawing>svg").boundingBox(),
      z = b.width / 660;
    const label = page.getByRole("textbox", {name: "라벨 편집"});
    const text = (w) => page.locator(".drawing text[data-label-index]").filter({hasText: w}).first();
    const switchTo = async (key, word) => {
      await label.press(key);
      await wait(230);
      assert.equal(await label.inputValue(), word);
    };
    await page.keyboard.press("Shift+m");
    await page.mouse.move(b.x + 230, b.y + 205);
    await page.mouse.down();
    await page.mouse.move(b.x + 290, b.y + 205, {steps: 3});
    await page.mouse.up();
    await label.waitFor();
    assert.equal(await label.inputValue(), "분자");
    await label.fill("제1 이온화 에너지");
    await switchTo("Tab", "분모");
    await label.fill("원자 반지름");
    await switchTo("Shift+Tab", "제1 이온화 에너지");
    await switchTo("Tab", "원자 반지름");
    await shot("fraction-tab");
    await label.press("Enter");
    await wait(180);
    const first = await get();
    assert.equal(first.type, "fraction");
    assert.equal(first.denominator, "원자 반지름");
    assert.equal(first.numerator, "제1 이온화 에너지");
    await drag(h("분모 간격"), 0, 11);
    const lower = await get();
    assert(Math.abs(lower.denominatorGap - first.fontSize * 0.16 - 11 / z) < 0.1);
    await drag(h("분수선 길이"), 10, 0);
    assert((await get()).padding > first.padding);
    await page.keyboard.down("Shift");
    await drag(h("분자 간격"), 0, -9);
    await page.keyboard.up("Shift");
    const both = await get();
    assert.equal(both.gap, both.denominatorGap);
    await shot("fraction-grips");
    const r = await text("반지름").boundingBox();
    await page.mouse.dblclick(r.x + r.width / 2, r.y + r.height / 2);
    await label.fill("*Z*^{∗}");
    await label.press("Enter");
    await wait(200);
    assert.equal((await get()).denominator, "*Z*^{∗}");
    await page.keyboard.press("Control+z");
    await wait(220);
    assert.deepEqual(await get(), both);
  },
  async verticalLabel({page, wait, shot, get, h, drag}) {
    const b = await page.locator(".drawing>svg").boundingBox();
    const label = page.getByRole("textbox", {name: "라벨 편집"});
    const text = (word) => page.locator(".drawing text[data-label-index]").filter({hasText: word}).first();
    const edit = async (w) => {
      await page.mouse.dblclick(...await textPoint(text(w)));
      await label.waitFor();
    };
    await page.keyboard.press("Shift+t");
    await page.mouse.click(b.x + 136, b.y + 95);
    await label.fill("평균 지각 열류량");
    assert.equal(await label.evaluate((el) => getComputedStyle(el).writingMode), "vertical-rl");
    await shot("vertical-label-input");
    await label.press("Enter");
    await wait(225);
    const init = await get();
    assert.equal(init.type, "verticalText");
    assert.equal(init.text, "평균 지각 열류량");
    await drag(h("세로 글자 간격"), 0, 35);
    const m = await get();
    assert(m.lineHeight > 21 && m.lineHeight < 25);
    await drag(h("단어 사이 여백"), 0, 11);
    assert((await get()).wordGap > 12);
    await page
      .locator(".right")
      .getByText("단위 표시", {exact: true})
      .locator("..")
      .getByText("On", {exact: true})
      .click();
    await wait();
    await edit("(m)");
    await label.fill("(10^{−3} W/m^2)");
    await label.press("Enter");
    await wait(270);
    const unit = await get();
    assert.equal(unit.suffix.text, "(10^{−3} W/m^2)");
    await drag(h("아래 단위 간격"), 0, 18);
    assert((await get()).suffix.gap > m.lineHeight + 10);
    await shot("vertical-label-unit");
    await edit("류");
    assert.equal(await label.inputValue(), "평균 지각 열류량");
    await label.fill("TSH 농도");
    await label.press("Enter");
    await wait();
    await page.locator(".right").getByRole("button", {name: "TSH", exact: true}).click();
    await wait();
    await text("TSH").waitFor();
    assert.deepEqual((await get()).keepTogether, ["TSH"]);
    await drag(h("세로 글자 크기"), 3, 0);
    assert((await get()).fontSize > init.fontSize);
    await edit("농");
    await label.fill("되돌리기");
    await label.press("Escape");
    await wait();
    assert.equal((await get()).text, "TSH 농도");
    await shot("vertical-label-keep");
  },
  async alignText({page, wait, shot, get, json}) {
    const b = await page.locator(".drawing>svg").boundingBox();
    const label = page.getByRole("textbox", {name: "라벨 편집"});
    const actions = page.getByRole("toolbar", {name: "라벨 서식"});
    const align = (title) => actions.getByRole("button", {name: title + " 정렬", exact: true});
    const text = (word) => page.locator(".drawing text[data-label-index]").filter({hasText: word}).first();
    const edit = async (word) => {
      await page.mouse.dblclick(...await textPoint(text(word)));
      await label.waitFor();
    };
    await page.keyboard.press("f");
    await page.mouse.click(b.x + 182, b.y + 185);
    await label.fill("마찰\n구간Ⅰ");
    await align("왼쪽").click();
    assert.equal(await align("왼쪽").getAttribute("aria-pressed"), "true");
    await shot("inline-align-left");
    await label.press("Enter");
    await wait(280);
    const first = (await get()).nodes[0];
    assert.equal(first.label.align, "left");
    const left = w => text(w).evaluate(t => t.getStartPositionOfChar(0).matrixTransform(t.getScreenCTM()).x);
    assert(Math.abs((await left("마찰")) - (await left("구간"))) < 4);
    await edit("구간");
    await label.press("Control+Alt+r");
    assert.equal(await align("오른쪽").getAttribute("aria-pressed"), "true");
    await label.press("Escape");
    await wait(200);
    assert.deepEqual((await get()).nodes[0], first);
    await edit("마찰");
    await align("오른쪽").click();
    await label.fill("높이\n비교하기");
    await label.press("Enter");
    await wait(250);
    const updated = (await get()).nodes[0];
    assert.equal(updated.label.align, "right");
    assert.equal(updated.x, first.x);
    assert.equal(updated.label.text, "높이\n비교하기");
    await page.keyboard.press("Control+z");
    await wait(240);
    assert.deepEqual((await get()).nodes[0], first);
    await page.keyboard.press("b");
    await page.mouse.click(b.x + 365, b.y + 180);
    await label.fill("한 줄\n두 번째");
    await align("왼쪽").click();
    await label.press("Enter");
    await wait(240);
    assert.equal((await json()).marks.at(-1).annotations[0].align, "left");
    await page.keyboard.press("t");
    await page.mouse.click(b.x + 458, b.y + 298);
    await label.fill("파동\n진폭");
    await align("오른쪽").click();
    await label.press("Enter");
    await wait(240);
    const enc = (await json()).marks.at(-1).encode.update;
    assert.equal(enc.align.value, "right");
    assert.equal(enc.lineBreak.value, "\n");
    await shot("inline-align-result");
  },
  async contactSpring({page, h, get, drag, wait, shot}) {
    const b = await page.locator(".drawing>svg").boundingBox(),
      z = b.width / 660;
    const point = (x, y) => [b.x + x * z, b.y + y * z];
    const line = async (p, q) => {
      await page.mouse.move(...p);
      await page.mouse.down();
      await page.mouse.move(...q, {steps: 6});
      await page.mouse.up();
      await wait(250);
    };
    const block = async (x) => {
      await page.getByRole("button", {name: "물체 놓기", exact: true}).click();
      await page.mouse.click(...point(x, 174));
      await wait(250);
    };
    await page.keyboard.press("k");
    await line(point(65, 174), point(550, 174));
    await block(115);
    await drag(h("A 바닥 기준점"), -21 * z, 0);
    const first = (await get()).bodies[0];
    assert.equal(first.contact, "left");
    const size = first.width;
    await drag(h("A 너비"), 16 * z, 0);
    assert(Math.abs((await get()).bodies[0].width - size - 16) < 1.5);
    assert.equal((await get()).bodies[0].height, size);
    await shot("body-contact");
    await block(350);
    const edge = async (id, side) => {
      const r = await h(id + " 물체 이동", ".part-outline").boundingBox();
      return [r.x + side * r.width, r.y + r.height / 2];
    };
    const p = await edge("A", 1),
      q = await edge("B", 0);
    await page.keyboard.press("j");
    await line(p, q);
    const guide = async () => (await get()).guides[0];
    assert.deepEqual([(await guide()).from, (await guide()).to], ["right:A", "left:B"]);
    const target = async () =>
      h("보조선 1", ".part-hit").evaluate((el) => {
        const p = el.getPointAtLength(el.getTotalLength() * 0.28).matrixTransform(el.getScreenCTM());
        return [p.x, p.y];
      });
    const start = await target();
    await line(start, [start[0], start[1] + 8 * z]);
    assert(Math.abs((await guide()).normalOffset - 8) < 1.35);
    await shot("tethered-spring");
    const body = h("B 물체 이동", ".part-outline");
    await drag(body, 33 * z, 0);
    const m = await get();
    assert(m.bodies[1].at > 0.63);
    assert.equal(m.guides[0].to, "left:B");
    assert(Math.abs(m.guides[0].normalOffset - 8) < 1.35);
    await selectChoice(page.locator('[data-select-trigger][aria-label="편집할 부분"]'), "guides:0");
    await wait();
    const last = await target();
    await page.keyboard.down("Shift");
    await line(last, [last[0], last[1] - 12 * z]);
    await page.keyboard.up("Shift");
    assert.equal((await guide()).normalOffset, 0);
  },
  async drawingStrokes({page, wait, shot, json, h, drag}) {
    const b = await page.locator(".drawing>svg").boundingBox(),
      z = b.width / 660;
    const draw = async (key, x, y, u, v) => {
      await page.keyboard.press(key);
      await page.mouse.move(b.x + x * z, b.y + y * z);
      await page.mouse.down();
      await page.mouse.move(b.x + u * z, b.y + v * z, {steps: 9});
      await page.mouse.up();
      await wait(260);
    };
    const current = async () => (await json()).marks.at(-1).guides[0];
    const grip = (name) => h("보조선 1 " + name);
    await draw("j", 95, 72, 350, 72);
    assert.equal((await current()).kind, "spring");
    await drag(grip("용수철 반지름"), 0, -12 * z);
    assert((await current()).radius > 18);
    await drag(grip("감은 횟수"), 25 * z, 0);
    assert.equal((await current()).coils, 10);
    await drag(grip("용수철 직선 길이"), 12 * z, 0);
    const q = await current();
    assert(q.lead > 21 && q.coils === 10);
    await shot("stroke-spring");
    await draw("Shift+j", 95, 180, 350, 180);
    assert.equal((await current()).kind, "wave");
    await drag(grip("파동 수"), 16 * z, 0);
    assert.equal((await current()).coils, 6);
    await drag(grip("진폭"), 0, -10 * z);
    assert((await current()).radius > 17);
    await draw("Shift+a", 430, 160, 570, 160);
    const a = await current();
    assert.equal(a.kind, "arrow");
    assert(a.bend < 0);
    await drag(grip("휘어짐"), 0, -24 * z);
    const arc = await current();
    assert(arc.bend < a.bend - 17);
    await shot("stroke-curve");
    await page.getByRole("button", {name: "방향 반전"}).click();
    await wait();
    const reversed = await current();
    assert.deepEqual(reversed.to, a.from);
    assert.equal(reversed.bend, -arc.bend);
    await page.keyboard.down("Shift");
    await drag(grip("휘어짐"), 0, 21 * z);
    await page.keyboard.up("Shift");
    assert.equal((await current()).bend, 0);
    await drag(grip("화살촉 크기"), 10 * z, 0);
    assert((await current()).headSize > 11);
    await page.keyboard.press("k");
    await page.mouse.move(b.x + 100 * z, b.y + 305 * z);
    await page.mouse.down();
    await page.mouse.move(b.x + 360 * z, b.y + 252 * z, {steps: 9});
    await page.mouse.up();
    await wait(260);
    await draw("j", 101, 306, 359, 251);
    const linked = await current();
    assert.deepEqual([linked.kind, linked.from, linked.to], ["spring", "knot:0", "knot:1"]);
    assert(!("baseline" in linked));
    assert.equal((await json()).marks.length, 4);
    await shot("stroke-linked");
  },
  async lengthArcs({page, wait, click, shot, json, h, drag}) {
    const b = await page.locator(".drawing>svg").boundingBox(),
      z = b.width / 660;
    const pos = (x, y) => [b.x + x * z, b.y + y * z];
    const stroke = async (from, to, preview) => {
      await page.mouse.move(...pos(...from));
      await page.mouse.down();
      await page.mouse.move(...pos(...to), {steps: 9});
      if (preview) await shot(preview);
      await page.mouse.up();
      await wait(260);
    };
    const edit = page.getByRole("textbox", {name: "라벨 편집"});
    const arcs = async () => (await json()).marks.filter((m) => m.guides?.[0].kind === "lengthArc");
    const [a, c, d] = [
      [90, 260],
      [330, 260],
      [90, 90],
    ];
    for (const [from, to] of [
      [a, c],
      [c, d],
      [d, a],
    ]) {
      await page.keyboard.press("l");
      await stroke(from, to);
    }
    // Whichever way a side is measured, its arc leaves the triangle. The
    // length is typed straight after drawing.
    for (const [from, to, text] of [
      [a, c, "4"],
      [d, c, "5"],
      [d, a, "3"],
    ]) {
      await page.keyboard.press("Shift+d");
      await stroke(from, to, text === "5" && "length-arc-preview");
      await edit.fill(text);
      await edit.press("Enter");
      await wait(220);
    }
    const sides = await arcs();
    assert.deepEqual(
      sides.map((m) => m.guides[0].label),
      ["4", "5", "3"],
    );
    assert.deepEqual(
      sides.map((m) => !!m.guides[0].invert),
      [true, false, true],
    );
    assert(sides.every((m) => m.guides[0].bend === undefined));
    await shot("length-arc-triangle");
    const grip = h("보조선 1 호 높이");
    await drag(grip, -26 * z, 0);
    const high = (await arcs())[2].guides[0];
    assert(high.bend > 25);
    await page.keyboard.down("Shift");
    await drag(grip, 12 * z, 0);
    await page.keyboard.up("Shift");
    const settled = (await arcs())[2].guides[0];
    assert.deepEqual([settled.bend, settled.invert], [undefined, true]);
    await click("반대쪽으로");
    await wait();
    assert.equal((await arcs())[2].guides[0].invert, undefined);
    const height = page.getByRole("spinbutton", {name: "호 높이", exact: true}).first();
    await height.fill("30");
    await height.press("Enter");
    await wait();
    assert.equal((await arcs())[2].guides[0].bend, -30);
    await click("높이 자동");
    await wait();
    assert.equal((await arcs())[2].guides[0].bend, undefined);
    // Alt puts a new arc on the other side. A free segment bulges upwards.
    for (const alt of [false, true]) {
      await page.keyboard.press("Shift+d");
      if (alt) await page.keyboard.down("Alt");
      await stroke([420, 120], [580, 120]);
      if (alt) await page.keyboard.up("Alt");
      await page.keyboard.press("Escape");
      await wait();
      assert.equal(!!(await arcs()).at(-1).guides[0].invert, alt);
    }
    await page.keyboard.press("Shift+d");
    await stroke([440, 250], [462, 250]);
    await edit.fill("\\frac{1}{2}");
    await edit.press("Enter");
    await wait();
    await page.locator(".board-label").click();
    await wait();
    await shot("length-arc-all");
  },
  async linkedGuide({page, wait, shot, h, drag, json, get}) {
    const b = await page.locator(".drawing>svg").boundingBox(),
      z = b.width / 660;
    const pos = (x, y) => [b.x + x * z, b.y + y * z];
    const line = async (a, b, preview) => {
      await page.mouse.move(...a);
      await page.mouse.down();
      await page.mouse.move(...b, {steps: 8});
      if (preview) {
        await page.locator(".drawing-pin").last().waitFor();
        await shot("linked-guide-preview");
      }
      await page.mouse.up();
      await wait(270);
    };
    await page.keyboard.press("k");
    await line(pos(70, 275), pos(490, 95));
    const dot = async (x, y) => {
      await page.getByRole("button", {name: "위치점 놓기", exact: true}).click();
      await page.mouse.click(...pos(x, y));
      await wait(200);
    };
    await dot(140, 245);
    await dot(420, 125);
    await page.keyboard.press("d");
    await line(pos(143, 247), pos(417, 122), true);
    const doc = await json();
    assert.equal(doc.marks.length, 1);
    const m = doc.marks[0],
      d = m.guides[0];
    assert.deepEqual([d.from, d.to, d.axis], ["station:0", "station:1", "aligned"]);
    const box = async () => await h("치수선 위치").boundingBox();
    const before = await box();
    await shot("linked-guide");
    await drag(h("위치점 2"), 42, -18);
    assert((await get()).stations[1].at > m.stations[1].at);
    await selectChoice(page.locator('[data-select-trigger][aria-label="편집할 부분"]'), "guides:0");
    await wait();
    assert((await box()).x > before.x + 23);
    await selectChoice(page.locator('[data-select-trigger][aria-label="시작점"]'), "");
    await wait();
    assert.equal(typeof (await get()).guides[0].from.x, "number");
    await page.keyboard.press("d");
    await page.keyboard.down("Control");
    await line(pos(143, 247), pos(490, 94));
    await page.keyboard.up("Control");
    const after = (await json()).marks;
    assert.equal(after.length, 2);
    assert.equal(after[1].type, "drawingGuide");
    assert(Math.abs(after[1].x - 143) < 0.15);
  },
  async alignMeasure({page, get, h, drag, shot, wait, click, pick, json}) {
    const b = await page.locator(".drawing>svg").boundingBox();
    const z = b.width / 660;
    const draw = async (x, y, u, v, flip = false) => {
      await page.keyboard.press("d");
      if (flip) await page.keyboard.down("Alt");
      await page.mouse.move(b.x + z * x, b.y + z * y);
      await page.mouse.down();
      await page.mouse.move(b.x + z * u, b.y + z * v, {steps: 8});
      await page.mouse.up();
      if (flip) await page.keyboard.up("Alt");
      await wait(200);
    };
    await draw(90, 210, 278, 91);
    const measure = async () => (await get()).guides[0];
    const g = await measure();
    assert.equal(g.axis, "aligned");
    await drag(h("치수선 위치"), 20, 31);
    const q = await measure();
    assert(q.baseline > g.baseline + 15);
    await drag(h("보조선 1 끝점"), 16, 26);
    const p = await measure();
    assert.equal(p.baseline, q.baseline);
    assert(p.to.y > g.to.y + 5);
    await shot("dimension-aligned");
    await click("방향 반전");
    const r = await measure();
    assert(Math.abs(r.baseline + p.baseline) < 0.01);
    assert.deepEqual(r.to, p.from);
    await pick("치수선 방향", "x");
    assert.equal((await measure()).axis, "x");
    await pick("치수선 방향", "aligned");
    await draw(373, 96, 536, 240, true);
    assert((await json()).marks[1].guides[0].baseline < 0);
    await shot("dimension-alt");
  },
  async inclineInk({page, wait, h, drag, get, shot}) {
    const board = page.locator(".drawing>svg"),
      b = await board.boundingBox(),
      z = b.width / 660;
    const xy = (x, y) => [b.x + x * z, b.y + y * z];
    const option = (title) =>
      page.locator(".incline-tools").getByRole("button", {name: title + " 놓기", exact: true});
    const at = async (title, x, y, u, v) => {
      if (title) await option(title).click();
      await page.mouse.move(...xy(x, y));
      await page.mouse.down();
      if (u !== undefined) await page.mouse.move(...xy(u, v), {steps: 7});
      await page.mouse.up();
      await wait(230);
    };
    await page.keyboard.press("k");
    await at(null, 84, 285, 438, 119);
    await h("경로 1구간 기울기").waitFor();
    assert(await option("실").isDisabled());
    await at("물체", 210, 225);
    const a = await get();
    assert.equal(a.type, "inclineTrack");
    assert(Math.abs(a.bodies[0].at - 0.356) < 0.012);
    await drag(h("A 너비"), 16, -7);
    assert((await get()).bodies[0].width > a.bodies[0].width);
    await at("공", 302, 182);
    await at("마찰", 128, 266, 172, 244);
    await h("마찰 구간 1 끝").waitFor();
    await shot("ink-incline-band");
    await at("도르래", 438, 119, 449, 89);
    await h("P1 도르래 반지름").waitFor();
    await at("매달기", 475, 204);
    const layout = await get();
    assert.equal(layout.bodies[2].at.pulley, "P1");
    assert.equal(layout.bodies[2].at.side, "right");
    assert.equal(layout.bodies[1].shape, "ball");
    assert(layout.bands[0].to - layout.bands[0].from > 0.1);
    assert.equal(layout.wheels[0].at, 1);
    const center = async (el) => {
      const r = await el.boundingBox();
      return [r.x + r.width / 2, r.y + r.height / 2];
    };
    const body = (id) => h(id + " 물체 이동", ".part-outline");
    const q = await center(body("B")),
      hub = await center(h("P1 도르래 중심")),
      c = await center(body("C"));
    await option("실").click();
    await page.mouse.click(...q);
    await page.keyboard.down("Shift");
    await page.mouse.click(...hub);
    await page.keyboard.up("Shift");
    await page.keyboard.press("Backspace");
    await page.mouse.click(...hub);
    await page.mouse.move(...c);
    await wait();
    await shot("ink-incline-rope");
    await page.mouse.click(...c);
    await wait(260);
    const link = (await get()).cords[0];
    assert.equal(link.from, "B");
    assert.equal(link.to, "C");
    assert.equal(link.via[0].wheel, "P1");
    assert(!link.via[0].reverse);
    await drag(body("C"), 14, 32);
    assert((await get()).bodies[2].at.length > layout.bodies[2].at.length + 10);
    await drag(h("P1 도르래 중심"), 31, 5);
    assert((await get()).wheels[0].dx > layout.wheels[0].dx + 10);
    await option("공").click();
    await page.keyboard.down("Control");
    await at(null, 170, 68);
    await page.keyboard.up("Control");
    assert.equal(typeof (await get()).bodies[3].at.x, "number");
    await at("연장", 551, 119);
    assert.equal((await get()).knots.length, 3);
    await option("위치점").click();
    await page.keyboard.press("Escape");
    await shot("ink-incline-finished");
    assert(!(await get()).stations);
  },

  async pieces({page, click, get, wait, shot, json}) {
    const board = page.locator(".board");
    const b = await board.boundingBox(),
      z = b.width / 660;
    await click("에셋");
    const search = page.getByRole("searchbox", {name: "에셋 검색"});
    await search.fill("도르래");
    await page.getByRole("button", {name: "에셋 검색 지우기"}).click();
    assert.equal(await search.inputValue(), "");
    assert(await search.evaluate((node) => document.activeElement === node));
    const part = (k) => page.locator('[data-asset="' + k + '"]');
    const place = async (k, x, y, shotName) => {
      await search.fill(k);
      const bounds = await part(k).boundingBox();
      await page.mouse.move(bounds.x + 36, bounds.y + 26);
      await page.mouse.down();
      await page.mouse.move(b.x + x * z, b.y + y * z, {steps: 8});
      await page.mouse.move(b.x + x * z + 0.5, b.y + y * z);
      await page.locator(".assembly-preview").waitFor();
      if (shotName) await shot(shotName);
      await page.mouse.up();
      await wait(310);
    };
    await place("device-pulley", 302, 78, "part-pulley");
    await place("device-load", 280, 228, "part-drop");
    await place("device-load", 325, 190);
    const scene = await get();
    assert.equal(scene.units.length, 3);
    assert.deepEqual(
      scene.units.slice(1).map((q) => q.hang.at),
      ["leftRope", "rightRope"],
    );
    assert.equal(scene.units[2].support, scene.units[0].id);
    await shot("part-joined");
    await part("device-load").click({modifiers: ["Alt"]});
    await wait(260);
    assert.equal((await json()).marks.length, 2);
    await search.fill("비커");
    await search.press("Enter");
    await wait(300);
    assert.equal((await json()).marks[2].vessels.length, 1);
    await place("glass-tube", 480, 179, "part-glass");
    const m = (await json()).marks[2];
    assert.deepEqual(
      m.vessels.map((q) => q.kind),
      ["beaker", "tube"],
    );
    assert(Math.abs(m.x + m.vessels[1].x - 480) < 2);
    await shot("part-breakdown");
  },
  async picker({page, wait, shot, click, get, attr}) {
    const button = (name) => page.getByRole("button", {name, exact: true});
    await wait();
    await shot("start-tools");
    await button("그래프 도구 선택").click();
    await page.getByRole("spinbutton", {name: "가로축 최대"}).waitFor();
    await page.keyboard.press("Escape");
    await button("전체 요소 찾아보기").click();
    const select = page.getByRole("combobox", {name: "에셋 분류"});
    await selectChoice(select, {label: "화학"});
    await page
      .locator(".asset-list img")
      .first()
      .evaluate((el) => el.decode());
    await wait(250);
    await shot("asset-previews");
    await page.keyboard.press("i");
    await page.locator(".asset-groups").getByRole("button", {name: "물리학"}).click();
    await wait();
    await shot("object-previews");
    await page.locator('.insert-dialog [data-asset="motionTrack"]').click();
    await wait(300);
    assert.equal((await get()).type, "motionTrack");
  },
  async flowClipboard({page, insert, get, wait, h, tap, shot, json}) {
    await insert("flowDiagram");
    const body = (id) => h(id + " 도형 이동", ".part-outline");
    const key = async (k) => {
      await page.keyboard.press("Control+" + k);
      await wait(240);
    };
    const select = async (a, b) => {
      await tap(body(a));
      await page.keyboard.down("Shift");
      await tap(body(b));
      await page.keyboard.up("Shift");
    };
    await select("N2", "N3");
    const b = await body("N3").boundingBox();
    await page.mouse.click(b.x + 9, b.y + b.height / 2, {button: "right"});
    await page.getByRole("menuitem", {name: /도형 복제/}).waitFor();
    await wait();
    await shot("flow-multi-menu");
    await page.getByRole("menuitem", {name: /도형 복제/}).click();
    await wait(220);
    const m = await get();
    assert.equal(m.nodes.length, 6);
    assert.equal(m.links.length, 4);
    assert.deepEqual([m.links[3].from, m.links[3].to, m.links[3].label.text], ["N5", "N6", "예"]);
    await key("x");
    assert.equal((await get()).nodes.length, 4);
    await key("v");
    assert.deepEqual(await get(), m);
    await key("z");
    await select("N3", "N4");
    await key("Enter");
    const link = (await get()).links.at(-1);
    assert.deepEqual([link.from, link.to], ["N3", "N4"]);
    await key("z");
    // Undo restores the pair selected just before connecting.
    assert.equal(await page.locator(".selection-item").count(), 2);
    await key("c");
    await key("v");
    assert.equal((await get()).nodes.length, 6);
    await page.locator(".board-label").click();
    await key("v");
    const all = (await json()).marks;
    assert.equal(all.length, 2);
    assert.equal(all[1].nodes.length, 2);
    assert.equal(all[1].links.length, 0);
    await shot("flow-pasted");
  },
  async decisionAuthoring({page, wait, get, h, drag, tap, shot}) {
    const board = await page.locator(".board").boundingBox();
    const edit = page.getByRole("textbox", {name: "라벨 편집"});
    const body = (id) => h(id + " 도형 이동", ".part-outline");
    await page.keyboard.press("Shift+f");
    await page.mouse.click(board.x + board.width * 0.3, board.y + board.height * 0.27);
    await edit.fill("A");
    await edit.press("Enter");
    await wait(220);
    const button = page.getByRole("button", {name: "결론 연결"});
    await button.click();
    await wait(220);
    const m = await get();
    assert.deepEqual(
      m.nodes.map((n) => n.shape),
      ["diamond", "document", "document"],
    );
    assert.deepEqual(
      m.links.map((e) => e.label.text),
      ["예", "아니요"],
    );
    assert.equal(m.links[1].route, "xFirst");
    assert(m.links[1].dash);
    await button.waitFor({state: "hidden"});
    await tap(body("N3"));
    const crest = h("N3 물결 깊이");
    await page.keyboard.down("Shift");
    await drag(crest, 0, -9);
    await page.keyboard.up("Shift");
    let depth = (await get()).nodes[2].waveDepth;
    assert(depth > 0.15 && depth <= 0.4 && Number.isInteger(depth * 20), String(depth));
    const b = await body("N3").boundingBox();
    await page.mouse.dblclick(b.x + b.width * 0.5, b.y + b.height * (0.5 - depth));
    await edit.fill("새 결론");
    await edit.press("Enter");
    await wait(240);
    assert.equal((await get()).nodes[2].label.text, "새 결론");
    await shot("decision-documents");
    await page.keyboard.press("Control+z");
    await wait(200);
    assert.equal((await get()).nodes[2].label.text, "을의 입장");
    await page.keyboard.press("Control+z");
    await wait(200);
    assert.deepEqual(await get(), m);
    await page.keyboard.press("Control+z");
    await wait(220);
    assert.equal((await get()).nodes.length, 1);
    const src = await body("N1").boundingBox();
    await page.mouse.click(src.x + src.width * 0.22, src.y + src.height * 0.5, {button: "right"});
    await page.getByRole("menuitem", {name: /다음 판단 연결/}).click();
    await wait(220);
    assert.deepEqual(
      (await get()).nodes.map((n) => n.shape),
      ["diamond", "diamond", "diamond"],
    );
    await shot("decision-next");
  },
  async decisionKey({page, wait, insert, get, h, drag, tap, shot}) {
    await insert("decisionKey");
    const m = await get();
    assert(m.frame.titleOnBorder);
    assert.deepEqual(
      m.entries.map((e) => e.symbol),
      ["swatch", "diamond", "choiceArrows", "document"],
    );
    await tap(h("result 범례 이동", ".part-outline"));
    await drag(h("result 견본 높이"), 0, 5);
    assert((await get()).entries[3].height > m.entries[3].height);
    await shot("decision-key");
  },
  async flowNew({page, wait, shot, h, get, drag, json, tap}) {
    const b = await page.locator(".board").boundingBox();
    const edit = page.getByRole("textbox", {name: "라벨 편집"});
    const enter = async (s) => {
      await edit.fill(s);
      await edit.press("Enter");
      await wait(210);
    };
    const at = async (x, y) => page.mouse.click(b.x + x, b.y + y);
    const menu = page.getByRole("menu", {name: "이어서 그리기"});
    await page.keyboard.press("f");
    await page.mouse.move(b.x + 207, b.y + 224);
    await page.mouse.down();
    await page.mouse.move(b.x + 65, b.y + 160, {steps: 6});
    await page.mouse.up();
    await enter("해수 증발");
    assert.equal((await get()).nodes[0].label.text, "해수 증발");
    assert((await get()).nodes[0].width > 100);
    await shot("first-node");
    const start = h("N1 오른쪽 연결점");
    await drag(start, 190, 0);
    await menu.waitFor();
    await shot("choose-node");
    await page.keyboard.press("Escape");
    assert.equal((await get()).nodes.length, 1);
    await drag(start, 190, 0);
    await menu.getByRole("menuitem", {name: "판단"}).click();
    await enter("포화 상태?");
    let m = await get();
    assert.equal(m.nodes.length, 2);
    assert.equal(m.nodes[1].shape, "diamond");
    assert.equal(m.nodes[1].label.text, "포화 상태?");
    assert.equal(m.links[0].to, m.nodes[1].id);
    await tap(h("N2 오른쪽 연결점"));
    await menu.waitFor();
    await page.keyboard.press("4");
    await enter("응결");
    await shot("new-linked");
    m = await get();
    assert.equal(m.nodes.length, 3);
    assert.equal(m.links.length, 2);
    await page.keyboard.press("Shift+f");
    await at(386, 330);
    await enter("조건 2");
    m = await get();
    assert.equal(m.nodes.length, 4);
    assert.equal(m.links.length, 2);
    assert.equal(m.nodes[3].label.text, "조건 2");
    assert(Math.abs(m.nodes[3].x + m.x - (386 * 660) / b.width) < 1);
    await page.keyboard.press("f");
    await page.keyboard.down("Alt");
    await at(127, 60);
    await page.keyboard.up("Alt");
    await enter("별도 과정");
    const marks = (await json()).marks;
    assert.deepEqual(
      marks.map((q) => q.nodes.length),
      [4, 1],
    );
    await shot("new-linked-two");
  },
  async paintHandles({page, get, h, shot, drag, wait}) {
    const board = await page.locator(".board").boundingBox();
    await page.keyboard.press("o");
    await page.mouse.move(board.x + 270, board.y + 183);
    await page.mouse.down();
    await page.mouse.move(board.x + 410, board.y + 183);
    await page.mouse.up();
    await page.getByRole("button", {name: "구형 명암"}).click();
    await wait();
    await drag(h("광원 위치"), 50, -34);
    const fill = (await get()).encode.update.fill.value;
    assert(fill.x1 > 0.56 && fill.y1 < 0.35);
    await page.getByRole("button", {name: "점선", exact: true}).click();
    await wait();
    await drag(h("점선 시작 위치"), 20, 0);
    await shot("lighting-grips");
    const mark = async () => (await get()).encode.update;
    assert((await mark()).strokeDashOffset.value < -10);
    await page.keyboard.press("Control+z");
    await wait();
    assert.equal((await mark()).strokeDashOffset, undefined);
    await page.getByRole("button", {name: "없음", exact: true}).click();
    await wait();
    assert.equal((await mark()).fillOpacity.value, 0);
    assert.equal(await page.getByRole("button", {name: "광원 위치", exact: true}).count(), 0);
    await page.getByRole("button", {name: "단색", exact: true}).click();
    await wait();
    assert.equal((await mark()).fillOpacity.value, 1);
  },
  async interfaceFonts({page, wait, shot}) {
    const check = async (selector) => {
      const face = await page.locator(selector).first().evaluate((el) =>
        getComputedStyle(el).fontFamily.replace(/["']/g, "").split(",").map((s) => s.trim()),
      );
      assert.deepEqual(face.slice(0, 3), ["Toss Product Sans", "Pretendard Variable", "Pretendard"], selector);
    };
    for (const key of ["body", ".file-tabs", ".right", ".right .tabs button", ".insert-trigger"]) await check(key);
    await page.evaluate(() => document.fonts.ready);
    const sample = page.getByLabel("도판 글꼴 미리보기");
    await sample.locator("text").first().waitFor();
    assert.doesNotMatch(await sample.locator("text").first().getAttribute("font-family"), /Toss Product Sans/);
    await page.locator(".start-drawing").getByText("삽화·주석", {exact:true}).click();
    await page.locator(".art-studio").waitFor();
    await wait();
    await check(".art-studio");
    await check(".art-studio button");
    await shot("interface-fonts");
  },
  async pageFonts({page, wait, pick, shot, json}) {
    const sample = page.getByLabel("도판 글꼴 미리보기");
    const family = (el) => el.getAttribute("font-family");
    await sample.locator("text").last().waitFor();
    assert.equal(await page.locator(".drawing [data-layer]").count(), 0);
    await pick("한글 고딕", "Pretendard Variable");
    await pick("숫자", "kice:serif");
    await pick("숫자 장평", "print");
    const labels = sample.locator("text");
    assert.match(await family(labels.nth(0)), /^Pretendard Variable,/);
    assert.match(await family(labels.nth(1)), /^SM JMyungJo Std,/);
    assert.match(await labels.nth(1).getAttribute("transform"), /scale\(0\.92,1\)/);
    assert.match(await family(labels.nth(2)), /^SM JMyungJo Std,/);
    const doc = await json();
    assert.deepEqual(doc.typography, {
      preset: "kice-print",
      gothicFont: "Pretendard Variable",
      numberFont: {font: "kice:serif", metrics: "print"},
    });
    await shot("page-fonts");
    await pick("한글 고딕", "custom");
    const input = page.getByLabel("한글 고딕 글꼴 이름");
    await input.fill("새 글꼴");
    await input.press("Escape");
    assert.deepEqual((await json()).typography, doc.typography);
    await pick("한글 고딕", "custom");
    await input.fill("My Local Gothic");
    await input.press("Enter");
    await wait(250);
    assert.match(await family(labels.nth(0)), /^My Local Gothic,/);
    await page.keyboard.press("Control+z");
    await wait();
    assert.deepEqual((await json()).typography, doc.typography);
    await pick("숫자 장평", "native");
    assert.doesNotMatch(await labels.nth(1).getAttribute("transform"), /scale/);
    await page.locator(".right").click({position: {x: 14, y: 8}});
    const b = await page.locator(".board").boundingBox();
    await page.keyboard.press("t");
    await page.mouse.click(b.x + 112, b.y + 105);
    const edit = page.getByRole("textbox", {name: "라벨 편집"});
    await edit.fill("변위");
    await edit.press("Enter");
    await wait(250);
    const label = page.locator(".drawing text").first();
    assert.match(await family(label), /^Pretendard Variable,/);
    const width = (await label.boundingBox()).width;
    await pick("글꼴", "kice:gothic-native");
    assert.match(await family(label), /^Pretendard Variable,/);
    assert.doesNotMatch(await label.getAttribute("transform"), /scale/);
    assert((await label.boundingBox()).width > width * 1.065);
    await page.mouse.dblclick(...await textPoint(label));
    await edit.fill("시간 간격");
    assert.equal(await page.locator(".text-tools").getByRole("button", {name: "아래 첨자"}).count(), 0);
    await edit.press("Enter");
    await wait(230);
    const after = await json();
    assert.equal(after.marks[0].encode.update.font.value, "kice:gothic-native");
    assert.equal(after.marks[0].encode.update.text.value, "시간 간격");
    assert.equal(after.typography.numberFont, "kice:serif");
    await shot("label-native");
  },
  async typeset({page, shot, json, wait}) {
    const edit = page.getByRole("textbox", {name: "라벨 편집"});
    const end = process.platform === "darwin" ? "Meta+ArrowRight" : "End";
    const tool = (name) => page.locator(".text-tools").getByRole("button", {name, exact: true});
    const b = await page.locator(".board").boundingBox();
    await page.keyboard.press("t");
    await page.mouse.click(b.x + 100, b.y + 90);
    await edit.fill("H2O");
    await edit.press("ArrowLeft");
    await edit.press("Shift+ArrowLeft");
    await tool("아래 첨자").click();
    assert.equal(await edit.inputValue(), "H_{2}O");
    await edit.press(end);
    await edit.press("Space");
    await tool("기호 삽입").click();
    await shot("text-symbols");
    await tool("→").click();
    await page.keyboard.insertText(" O");
    await edit.press("Control+Period");
    await page.keyboard.insertText("2−");
    assert.equal(await edit.inputValue(), "H_{2}O → O^{2−}");
    await wait(165);
    await shot("text-scripts");
    await tool("라벨 수정 완료").click();
    await wait();
    assert.equal((await json()).marks[0].encode.update.text.value, "H_{2}O → O^{2−}");
    await page.keyboard.press("m");
    await page.mouse.click(b.x + 420, b.y + 202);
    await edit.fill("1/10");
    await edit.press("Control+a");
    await tool("분수 삽입").click();
    assert.equal(await edit.inputValue(), "\\frac{1}{10}");
    await edit.press("Shift+Tab");
    await page.keyboard.insertText("3");
    await edit.press("Tab");
    await page.keyboard.insertText("7");
    await edit.press("Tab");
    await page.keyboard.insertText("v");
    await edit.press("Shift+ArrowLeft");
    await edit.press("Control+i");
    await edit.press(end);
    await wait(170);
    await shot("text-fraction");
    assert.equal(await edit.inputValue(), "\\frac{3}{7}*v*");
    assert((await page.locator(".math-sample svg").count()) === 1);
    await edit.press("Enter");
    await wait();
    assert.equal((await json()).marks[1].formula.text, "\\frac{3}{7}*v*");
    await shot("text-after-format");
  },
  async reference({page, wait, shot, click, json, attr, drag}) {
    const id = "2024-CSAT-physics2-Q19-F01";
    const btn = (name) => page.getByRole("button", {name, exact: true});
    const image = page.locator(".reference-image img");
    const trace = page.locator(".trace-image");
    const select = async () => {
      await page.locator(".library .search input").fill(id);
      await page.locator(".results button").first().click();
      await page.locator(".library").waitFor({state: "hidden"});
      await wait();
    };
    await shot("first-open");
    await click("기출 보며 그리기");
    await wait(270);
    await shot("source-picker");
    await select();
    assert.deepEqual((await json()).page, {width: 441, height: 378});
    assert.deepEqual((await json()).marks, []);
    assert(await image.isVisible());
    await shot("beside");
    await attr("원본 확대").click();
    await drag(page.locator(".reference-image"), 20, 35);
    assert.match(await image.getAttribute("style"), /scale\(1\.25\)/);
    await page.locator(".reference-image").dblclick();
    assert.match(await image.getAttribute("style"), /scale\(1\)/);
    await btn("겹치기").click();
    assert(await trace.isVisible());
    await page.getByLabel("원본 불투명도").press("ArrowRight");
    assert.equal(await trace.evaluate((e) => e.style.opacity), "0.31");
    await trace.blur();
    await page.locator(".board-label").click();
    await page.keyboard.press("r");
    const b = await page.locator(".board").boundingBox();
    await page.mouse.move(b.x + b.width * 0.33, b.y + b.height * 0.24);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.63, b.y + b.height * 0.6, {steps: 10});
    await page.mouse.up();
    await wait();
    await shot("source-trace");
    await page.keyboard.press("Shift+r");
    assert.equal(await trace.count(), 0);
    await page.keyboard.press("Shift+r");
    assert.equal(await trace.count(), 1);
    await attr("미리보기").click();
    assert.equal(await trace.count(), 0);
    assert.equal(await page.locator(".reference-tools").count(), 0);
    await attr("미리보기 닫기").click();
    assert.equal(await trace.count(), 1);
    for (const [label, ending] of [
      [/^Figure JSON/, ".figure.json"],
      [/^SVG/, ".svg"],
    ]) {
      await btn("내보내기").click();
      const file = page.waitForEvent("download");
      await page.getByRole("menuitem", {name: label}).click();
      const result = await file;
      assert(result.suggestedFilename().endsWith(ending));
      const content = await readFile(await result.path(), "utf8");
      assert(!content.includes(id) && !content.includes("/library/") && !content.includes("<image"));
      if (ending === ".svg") assert(content.includes("<svg"));
      else
        assert.deepEqual(
          JSON.parse(content).marks.map((m) => m.type),
          ["rect"],
        );
    }
    await btn("다른 원본 선택").click();
    await select();
    assert.equal((await json()).marks[0].type, "rect");
    await page.setViewportSize({width: 390, height: 844});
    await wait();
    await shot("beside-mobile");
    await btn("겹치기").click();
    await shot("trace-mobile");
    await btn("원본 닫기").click();
    await page.keyboard.press("Shift+r");
    await wait(270);
    await shot("source-mobile");
    await page.locator(".library input[type=file]").setInputFiles({
      name: "custom.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64",
      ),
    });
    await image.waitFor();
    assert.match(await image.getAttribute("src"), /^blob:/);
    assert.equal(await page.locator(".drawing [data-layer]").count(), 1);
    await btn("원본 닫기").click();
    assert.equal(await image.count(), 0);
  },
  async authoring({page, wait, shot, json, h, drag}) {
    const b = await page.locator(".board").boundingBox();
    const stroke = async (x, y, s, t) => {
      await page.mouse.move(b.x + x, b.y + y);
      await page.mouse.down();
      await page.mouse.move(b.x + s, b.y + t, {steps: 8});
      await wait(65);
      await page.mouse.up();
      await wait(240);
    };
    const data = async () => (await json()).marks;
    const edit = page.getByLabel("라벨 편집", {exact: true});
    await page.keyboard.press("Shift+l");
    await stroke(68, 78, 137, 78);
    assert.equal((await data())[0].guides[0].kind, "arrow");
    await drag(h("보조선 1 끝점"), 22, 0);
    assert((await data())[0].guides[0].to.x > 70);
    await page.keyboard.press("d");
    await stroke(205, 241, 444, 241);
    const dim = (await data())[1];
    assert.equal(dim.guides[0].kind, "dimension");
    await drag(h("치수선 위치"), 0, -12);
    assert((await data())[1].guides[0].baseline < dim.guides[0].baseline);
    await page.keyboard.press("a");
    await stroke(294, 160, 368, 86);
    assert.equal((await data())[2].angles[0].label, "auto");
    await shot("draw-angle");
    await page.keyboard.press("m");
    await page.mouse.click(b.x + 108, b.y + 216);
    await edit.fill("\\frac{2}{3}*v*_0");
    await edit.press("Enter");
    await wait();
    assert.equal((await data())[3].formula.text, "\\frac{2}{3}*v*_0");
    await page.keyboard.press("b");
    await stroke(520, 70, 690, 135);
    await edit.fill("측정값");
    await edit.press("Enter");
    await wait();
    assert.equal((await data())[4].annotations[0].text, "측정값");
    await page.getByRole("button", {name: "선과 측정 도구"}).click();
    await page.getByRole("menuitem", {name: /지시선/}).click();
    await stroke(330, 140, 504, 180);
    await edit.fill("각도");
    await edit.press("Enter");
    await wait();
    const label = (await data())[5];
    assert(label.formula.leader);
    assert.equal(label.formula.text, "각도");
    await page.mouse.click(b.x + 24, b.y + 27);
    await shot("draw-blank-final");
    assert(!(await page.locator(".alert").count()));
  },
  async freehand({page, wait, shot, json, get}) {
    const b = await page.locator(".board").boundingBox();
    const clickAt = (x, y) => page.mouse.click(b.x + x, b.y + y);
    const stroke = async (x, y, s, t) => {
      await page.mouse.move(b.x + x, b.y + y);
      await page.mouse.down();
      await page.mouse.move(b.x + s, b.y + t, {steps: 7});
      await page.mouse.up();
    };
    await page.keyboard.press("p");
    await clickAt(80, 155);
    await stroke(188, 76, 224, 81);
    await clickAt(257, 170);
    await clickAt(365, 179);
    await page.keyboard.press("Backspace");
    await shot("pen-knots");
    await page.mouse.move(b.x + 81, b.y + 156);
    await shot("pen-close");
    await clickAt(81, 156);
    await wait();
    const m = await get();
    assert.equal(m.type, "contourDrawing");
    const path = m.shapes[0];
    assert.equal(path.closed, true);
    assert.equal(path.knots.length, 3);
    assert(path.knots[1].smooth && path.knots[1].out.x > 0);
    assert.equal(path.knots[1].in.x, -path.knots[1].out.x);
    await shot("pen-committed");
    await page.keyboard.press("p");
    await clickAt(200, 80);
    await clickAt(220, 200);
    await page.keyboard.press("Escape");
    assert.equal((await json()).marks.length, 1);
    await page.keyboard.press("Shift+p");
    await page.mouse.move(b.x + 305, b.y + 95);
    await page.mouse.down();
    for (let x = 0; x < 200; x += 3) await page.mouse.move(b.x + 305 + x, b.y + 110 + 36 * Math.sin(x / 35));
    await page.mouse.up();
    await wait();
    const free = (await json()).marks.at(-1).shapes[0];
    assert(free.knots.length > 3 && free.knots.length < 60);
    assert(free.knots.some((n) => n.out));
    await page.getByRole("button", {name: "도형 도구", exact: true}).click();
    await page.getByRole("menuitem", {name: /다각형/}).click();
    await page.keyboard.press("ArrowUp");
    await stroke(420, 205, 580, 308);
    await wait();
    const polygon = (await json()).marks.at(-1).shapes[0];
    assert.equal(polygon.knots.length, 7);
    await page.keyboard.press("e");
    await stroke(180, 180, 300, 284);
    await wait();
    assert.equal((await json()).marks.at(-1).shapes[0].knots.length, 4);
    await shot("pen-built");
    await page.keyboard.press("p");
    await clickAt(140, 200);
    await clickAt(220, 280);
    await page.keyboard.press("Enter");
    await wait();
    assert.equal((await json()).marks.length, 5);
  },
  async gaps({page, insert, wait, shot, get, json, drag, tap, h}) {
    await insert("flowDiagram");
    const left = h("N3 도형 이동", ".part-outline"),
      right = h("N4 도형 이동", ".part-outline");
    await tap(left);
    const b = await left.boundingBox(),
      c = await right.boundingBox();
    await page.keyboard.down("Control");
    await page.mouse.move(b.x - 9, b.y - 8);
    await page.mouse.down();
    await page.mouse.move(c.x + c.width + 14, c.y + c.height + 10, {steps: 5});
    await shot("nested-select");
    await page.mouse.up();
    await page.keyboard.up("Control");
    await wait();
    assert.equal(await page.locator(".selection-item").count(), 2);
    const gap = page.locator(".gap-hit").first();
    const old = await get();
    await drag(gap, -25, 1);
    const after = await get();
    assert(after.nodes[3].x < old.nodes[3].x - 25);
    assert.equal(after.nodes[2].x, old.nodes[2].x);
    await page.keyboard.press("Control+z");
    await wait();
    assert.deepEqual((await get()).nodes, old.nodes);
    await shot("nested-gap");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Delete");
    await wait();
    const board = await page.locator(".board").boundingBox();
    for (const x of [50, 225, 400]) {
      await page.keyboard.press("r");
      await page.mouse.click(board.x + (x * board.width) / 660, board.y + 120);
      await wait();
    }
    await page.keyboard.press("Control+a");
    await wait();
    assert.equal(await page.locator(".gap-hit").count(), 2);
    const size = page.getByRole("spinbutton", {name: "가로 간격", exact: true});
    await size.fill("50/2");
    await size.press("Enter");
    await wait();
    const values = async () => (await json()).marks.map((m) => m.encode.update.x.value);
    const xs = await values();
    assert.deepEqual(
      xs.map((x) => Math.round(x)),
      [50, 155, 260],
    );
    const pos = await gap.boundingBox();
    await page.mouse.move(pos.x + pos.width / 2, pos.y + pos.height / 2);
    await page.mouse.down();
    await page.mouse.move(pos.x + 35, pos.y + 10);
    await shot("gap-drag");
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await wait();
    assert.deepEqual(await values(), xs);
    await drag(gap, 12, 0);
    const spread = await values();
    assert(spread[1] > xs[1] + 10);
    assert(Math.abs(2 * spread[1] - spread[0] - spread[2]) < 0.01);
  },
  async primitives({page, wait, insert, drag, shot, json, h}) {
    const board = page.locator(".board");
    const art = await board.boundingBox();
    const shape = async () => (await json()).marks.at(-1).encode.update;
    const px = art.width / 660;
    await page.keyboard.press("r");
    await page.keyboard.down("Shift");
    await page.keyboard.down("Alt");
    const x = art.x + 145 * px,
      y = art.y + 154 * px;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 53 * px, y + 23 * px, {steps: 7});
    await page.mouse.up();
    await page.keyboard.up("Alt");
    await page.keyboard.up("Shift");
    await wait();
    const rect = await shape();
    assert.equal(rect.width.value, rect.height.value);
    assert(Math.abs(rect.x.value + rect.width.value / 2 - 145) < 1);
    assert.equal(await page.locator("[data-gizmo=resizeSide]").count(), 8);
    await page.keyboard.down("Alt");
    await drag(h("오른쪽 크기"), 16, 0);
    await page.keyboard.up("Alt");
    const wide = await shape();
    assert(wide.width.value > rect.width.value);
    assert(Math.abs(wide.x.value + wide.width.value / 2 - 145) < 1);
    await page.keyboard.down("Shift");
    await drag(h("왼쪽 위 크기"), -21, -5);
    await page.keyboard.up("Shift");
    const scaled = await shape();
    assert(Math.abs(scaled.width.value / scaled.height.value - wide.width.value / wide.height.value) < 0.001);
    await drag(h("모서리 반경"), 11, 14);
    assert((await shape()).cornerRadius.value > 9);
    await shot("rect-handles");
    await insert("rule");
    await page.keyboard.down("Shift");
    await drag(h("선 끝점"), -58, 65);
    await page.keyboard.up("Shift");
    const line = await shape();
    assert(Math.abs(line.y2.value - line.y.value - (line.x2.value - line.x.value)) < 0.01);
    await insert("circle");
    const n = await shape();
    await drag(h("기호 반지름"), 23, 0);
    assert((await shape()).size.value > n.size.value);
    await insert("text");
    await page.keyboard.down("Shift");
    await drag(h("글자 회전"), 30, 12);
    await page.keyboard.up("Shift");
    const text = await shape();
    assert(text.angle.value !== 0 && text.angle.value % 15 === 0);
    await drag(h("글자 크기"), 24, 18);
    assert((await shape()).fontSize.value > text.fontSize.value);
    await shot("type-handles");
  },
  async attributes({page, insert, wait, shot, json, drag}) {
    await insert("rect");
    const width = page.getByRole("spinbutton", {name: "너비", exact: true});
    const edit = async (input, text) => {
      await input.fill(text);
      await input.press("Enter");
      await wait();
    };
    const num = async () => (await json()).marks[0].encode.update.width.value;
    await edit(width, "(50 + 25) * 2");
    assert.equal(await num(), 150);
    await width.fill("5/0");
    await width.press("Enter");
    assert.equal(await width.getAttribute("aria-invalid"), "true");
    await width.press("Escape");
    assert.equal(await num(), 150);
    await width.press("Shift+ArrowUp");
    await width.press("Enter");
    await wait();
    assert.equal(await num(), 160);
    const scrub = width.locator("..").locator(".num-handle");
    await page.keyboard.down("Shift");
    await drag(scrub, 30, 0);
    await page.keyboard.up("Shift");
    assert.equal(await num(), 190);
    await page.keyboard.press("Control+z");
    await wait();
    assert.equal(await num(), 160);
    const hex = page.getByLabel("채우기", {exact: true});
    await edit(hex, "C60");
    const inks = async () => (await json()).marks.map((m) => m.encode.update.fill.value);
    assert.deepEqual(await inks(), ["#cc6600"]);
    await page.getByLabel("채우기 색상 선택", {exact: true}).click();
    await page.getByRole("button", {name: "#555555", exact: true}).last().click();
    await page.getByRole("slider", {name: "색상 불투명도"}).press("ArrowLeft");
    await wait();
    await shot("paint-picker");
    await page.keyboard.press("Escape");
    await wait();
    assert.deepEqual(await inks(), ["#555555fc"]);
    await insert("circle");
    await page.keyboard.press("Control+a");
    const common = page.getByLabel("채움 색", {exact: true});
    assert.equal(await common.getAttribute("placeholder"), "혼합");
    await edit(common, "efefef");
    assert.deepEqual(await inks(), ["#efefef", "#efefef"]);
    await page.keyboard.press("Control+z");
    await wait();
    assert.deepEqual(await inks(), ["#555555fc", "#bdbdbd"]);
    await insert("flowDiagram");
    const x = page.getByRole("spinbutton", {name: "기준 X"});
    await edit(x, "165*2");
    assert.equal((await json()).marks[2].x, 330);
    await shot("property-pairs");
  },
  async workspace({page, click, wait, shot, json, attr, drag}) {
    const pane = page.getByRole("separator", {name: "레이어 패널 너비"});
    const size = async () => Math.round((await page.locator(".rail-left").boundingBox()).width);
    const initial = await size();
    await drag(pane, 41, 0);
    assert.equal(await size(), initial + 41);
    await pane.press("Shift+ArrowLeft");
    assert.equal(await size(), initial + 31);
    await pane.dblclick();
    assert.equal(await size(), initial);
    const board = page.locator(".board");
    const zoom = async () => page.locator(".zoom").textContent();
    await wait();
    const fit = await zoom();
    await click("에셋");
    await page.keyboard.press("Control+f");
    const search = page.locator(".asset-search input");
    await search.fill("사각형");
    const target = {x: 183, y: 154};
    const art = await board.boundingBox();
    await page.locator('[data-asset="rect"]').dragTo(board, {targetPosition: target});
    await wait();
    const first = (await json()).marks[0].encode.update;
    assert(Math.abs(first.x.value + first.width.value / 2 - (target.x * 660) / art.width) < 1);
    assert(Math.abs(first.y.value + first.height.value / 2 - (target.y * 353) / art.height) < 1);
    await search.fill("windField");
    await search.press("Enter");
    await wait();
    assert.equal((await json()).marks[1].type, "windField");
    await click("레이어");
    await page.keyboard.press("Shift+Digit2");
    await wait();
    assert(parseInt(await zoom()) > parseInt(fit));
    await page.keyboard.press("Control+0");
    assert.equal(await zoom(), "100%");
    await page.keyboard.press("Shift+Digit1");
    assert.equal(await zoom(), fit);
    await page.keyboard.press("Shift+g");
    assert.equal(await page.locator(".stage.dots").count(), 1);
    await page.mouse.click(370, 180);
    await page.keyboard.press("Tab");
    assert(!(await page.locator(".left").isVisible()));
    await page.keyboard.press("Tab");
    await page.locator(".left").waitFor();
    await page.keyboard.press("Shift+/");
    await page.locator(".shortcut-dialog").waitFor();
    await page.keyboard.press("Escape");
    await wait(250);
    await page.keyboard.press("Control+/");
    const query = page.locator(".insert-dialog input");
    await query.fill("세계지도");
    await query.press("ArrowDown");
    await query.press("Enter");
    await wait(380);
    assert.equal((await json()).marks.at(-1).type, "worldMap");
    await attr("미리보기").click();
    assert.equal(await page.locator(".gizmo").count(), 0);
    await page.keyboard.press("Escape");
    await page.locator(".gizmo").waitFor();
    await page.setViewportSize({width: 390, height: 844});
    await wait();
    const a = await page.locator(".rail-left").boundingBox(),
      b = await page.locator(".rail-right").boundingBox();
    assert(a.x + a.width < b.x);
    assert((await page.locator(".tools").boundingBox()).width < 390);
    await shot("workspace-mobile");
    await attr("속성 패널").click();
    await page.locator(".right").waitFor();
    await page.mouse.click(24, 340);
    assert(!(await page.locator(".right").isVisible()));
  },
  async ordering({page, insert, json, wait, shot}) {
    await insert("rect");
    await insert("circle");
    await insert("text");
    const row = (i) => page.locator('[data-layer-id="' + i + '"] .name');
    await row(0).hover();
    assert.equal(await page.locator(".layer-hover").count(), 1);
    await page.keyboard.down("Alt");
    await page.locator(".edge-measures .grip-badge").first().waitFor();
    await shot("edge-distance");
    await page.keyboard.up("Alt");
    await row(0).click();
    await row(1).click({modifiers: ["Shift"]});
    assert.equal(await page.locator(".layer.picked").count(), 2);
    await row(1).dragTo(row(2), {targetPosition: {x: 43, y: 4}});
    await wait();
    assert.deepEqual(
      (await json()).marks.map((m) => m.type),
      ["text", "rect", "symbol"],
    );
    assert.equal(await page.locator(".layer.picked").count(), 2);
    await page.keyboard.press("Control+z");
    await wait();
    assert.deepEqual(
      (await json()).marks.map((m) => m.type),
      ["rect", "symbol", "text"],
    );
    await row(0).click();
    await row(0).click({button: "right"});
    await page.getByRole("menuitem", {name: /맨 앞으로/}).click();
    await wait();
    assert.deepEqual(
      (await json()).marks.map((m) => m.type),
      ["symbol", "text", "rect"],
    );
  },
};
