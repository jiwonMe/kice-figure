import assert from "node:assert/strict";
import {handles, position, moved} from "./points.mjs";
const name = "선·도형·교점에 맞추기";
const toggle = (root) => root.getByRole("button", {name, exact: true});
async function start(page, studio = false, file = "snap-sheet") {
  await page.getByLabel("JSON 파일 열기").setInputFiles("test/math/fixtures/" + file + ".kicedraw");
  const direct = page.locator(".mc-direct");
  await handles(direct)("P").waitFor();
  if (studio) {
    if (page.viewportSize().width < 500) await page.getByRole("button",{name:"수학 작도 편집",exact:true}).tap()
    else await page.locator(".mc-inspector .mc-primary").click();
  }
  const canvas = studio ? page.locator(".ms-dialog") : direct;
  const h = handles(canvas);
  await h("O").waitFor();
  const [x, y] = await position(h("O")),
    [e] = await position(h("E"));
  const scale = (x - e) / 3;
  const at = (u, v, dx = 0, dy = 0) => [x + u * scale + dx, y - (v + 1.5) * scale + dy];
  const align = (kind) => canvas.locator(kind ? '[data-point-snap="' + kind + '"]' : "[data-point-snap]");
  const down = async (id) => {
    await page.mouse.move(...(await position(h(id))));
    await page.mouse.down();
  };
  const move = async (u, v, dx = 0, dy = 0) => {
    const [x, y] = at(u, v, dx, dy);
    await page.mouse.move(x, y, {steps: 5});
  };
  return {at, canvas, h, move, align, down, scale};
}
export default {
  async mathAxisAttach({page, wait, get, shot}) {
    const {at, canvas, align, h, down, move} = await start(page, false, "snap-axes");
    await down("P");
    await move(2, 0, 3, -2);
    await align("intersection").waitFor();
    await page.mouse.up();
    await wait(300);
    await moved(h("P"), at(2, 0), 0, 0, 0.25);
    await canvas.locator('[data-slot="point-links"]').click();
    const option = page.getByRole("menuitem", {name: "교점에 연결 · f × t축", exact: true});
    await option.hover();
    await align("intersection").waitFor();
    await shot("math-axis-attach");
    await option.click();
    await wait(410);
    await moved(h("P"), at(2, 0), 0, 0, 0.25);
    const linked = (await get()).dsl;
    assert.match(linked, /P: Intersect\(f, Axis\(x\), index=1\)/);
    assert(!linked.includes("@axis:"));
    await page.keyboard.press("Control+z");
    await wait(290);
    assert.match((await get()).dsl, /P: FreePoint/);
  },
  async mathAxisCrossing({page, wait, get, shot}) {
    const {at, canvas, align, h, move} = await start(page, true, "snap-axes");
    await page.keyboard.press("i");
    await canvas.locator('[data-mid="@axis:x"]').waitFor({state: "attached"});
    await move(2, 0, 2, 3);
    await align("intersection").waitFor();
    await page.keyboard.down("Control");
    await align().waitFor({state: "hidden"});
    await page.keyboard.up("Control");
    await align("intersection").waitFor();
    await shot("math-axis-cross");
    await page.mouse.click(...at(2, 0, 2, 3));
    await wait(480);
    await moved(h("A"), at(2, 0), 0, 0, 0.2);
    await canvas.getByRole("button", {name: "적용", exact: true}).first().click();
    await canvas.waitFor({state: "hidden"});
    await wait(240);
    const dsl = (await get()).dsl;
    assert.match(dsl, /A: Intersect\(f, Axis\(x\), index=1\)/);
  },
  async mathAxisPhone({page, wait, shot}) {
    await page.setViewportSize({width: 390, height: 844});
    const {at, canvas, h} = await start(page, true, "snap-axes");
    await canvas.getByRole("button",{name:"점 도구 더 보기",exact:true}).tap()
    await shot("math-axis-pick-phone")
    await canvas.locator('[role="menuitem"][data-mtool="intersect"]').tap()
    await canvas.locator('[data-mid="@axis:x"]').waitFor({state: "attached"});
    // A single tap a few screen pixels outside the normal mouse radius.
    const [x, y] = at(2, 0);
    await page.touchscreen.tap(x + 7, y + 5);
    await wait(470);
    await h("A").waitFor();
    await moved(h("A"), at(2, 0), 0, 0, 0.5);
    await shot("math-axis-phone");
  },
  async mathCrossClick({page, wait, shot, get}) {
    const {at, canvas, h, align, move} = await start(page, true);
    await page.keyboard.press("i");
    await move(0, 0.5, 3, -1);
    await align("intersection").waitFor();
    await page.mouse.click(...at(0, 0.5, 3, -1));
    await wait(445);
    await moved(h("G"), at(0, 0.5), 0, 0, 0.3);
    await shot("math-cross-created");
    await canvas.getByRole("button", {name: "적용", exact: true}).first().click();
    await canvas.waitFor({state: "hidden"});
    await wait(230);
    assert.match((await get()).dsl, /G: Intersect\(AB, CD, index=0\)/);
  },
  async mathAxisPair({page, wait, get, shot}) {
    const {at, canvas, move, h} = await start(page, true, "snap-axes");
    await page.keyboard.press("i");
    const axis = canvas.locator('[data-mid="@axis:y"]');
    await axis.waitFor({state: "attached"});
    await page.mouse.click(...at(0, 1.8));
    await move(0.75, -0.5);
    await shot("math-axis-first");
    await page.mouse.click(...at(0.75, -0.5));
    await wait(450);
    await moved(h("A"), at(0, -0.25), 0, 0, 0.25);
    await canvas.getByRole("button", {name: "적용", exact: true}).first().click();
    await canvas.waitFor({state: "hidden"});
    await wait(220);
    assert.match((await get()).dsl, /A: Intersect\(Axis\(y\), c, index=1\)/);
  },
  async mathPrintCache({page, wait, get, shot}) {
    const requests = [];
    page.on("request", (req) => {
      if (req.url().startsWith("https://i.upmath.me/svg/")) requests.push(req.url());
    });
    await page.goto("http://figure.test/?figure=2023-JUN-math_common-Q04-F01");
    await page.locator(".mc-direct").waitFor();
    await handles(page.locator(".mc-direct"))("P").waitFor();
    await wait(310);
    await shot("math-upmath-offline");
    assert.equal((await get()).type, "mathDiagram");
    assert.equal(requests.length, 0);
    await page.locator(".mc-sub").filter({hasText: "Upmath · 인쇄 조판"}).waitFor();
  },
  async mathAttach({page, wait, get, shot}) {
    const {at, canvas, h, down, move, align} = await start(page);
    const links = canvas.locator('[data-slot="point-links"]');
    const item = (name) => page.getByRole("menuitem", {name, exact: true});
    await down("P");
    await move(0, 0.5, 3, 2);
    await page.mouse.up();
    await links.click();
    const intersect = item("교점에 연결 · AB × CD");
    await intersect.hover();
    await align("intersection").waitFor();
    assert.equal(await align().getAttribute("data-snap-targets"), "AB CD");
    await wait(220);
    await shot("math-attach");
    await intersect.click();
    await wait(430);
    await moved(h("P"), at(0, 0.5), 0, 0, 0.14);
    assert.match((await get()).dsl, /P: Intersect\(AB, CD, index=0\)/);
    await down("A");
    await move(-3, -2);
    await page.mouse.up();
    await wait(500);
    const next = at(3 / 7, 2 / 7);
    await moved(h("P"), next, 0, 0, 0.15);
    await page.mouse.click(...next, {button: "right"});
    const detach = item("자유점으로 바꾸기 · 현재 위치 유지");
    await detach.waitFor();
    await wait(205);
    await shot("math-attach-release");
    await detach.click();
    await wait(370);
    await moved(h("P"), next, 0, 0, 0.15);
    assert.match((await get()).dsl, /P: FreePoint\(0\.428\d+, 0\.28\d+\)/);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(360);
    assert.match((await get()).dsl, /P: Intersect\(AB, CD, index=0\)/);
  },
  async mathAttachEllipse({page, wait, get, shot}) {
    await page.getByLabel("JSON 파일 열기").setInputFiles("test/math/fixtures/snap-ellipse.kicedraw");
    const canvas = page.locator(".mc-direct");
    const h = handles(canvas);
    await h("P").waitFor();
    // The ellipse has radii 3 and 2. The chosen x falls midway between
    // print samples. No named intersection exists before the drag.
    const target = async () => {
      const [x, y] = await position(h("B"));
      const [, bottom] = await position(h("A"));
      const scale = (bottom - y) / 5;
      return [x, y + scale * (2.6 - 2 * Math.sqrt(1 - (1.27 / 3) ** 2))];
    };
    await page.mouse.move(...(await target()));
    await page.mouse.wheel(0, -2500);
    await wait(360);
    const [x, y] = await target();
    await page.mouse.move(...(await position(h("P"))));
    await page.mouse.down();
    await page.mouse.move(x - 3, y + 2, {steps: 6});
    await canvas.locator('[data-snap-targets="e AB"]').waitFor();
    await page.mouse.up();
    await canvas.locator('[data-slot="point-links"]').click();
    const item = page.getByRole("menuitem", {name: "교점에 연결 · e × AB", exact: true});
    await item.hover();
    await moved(h("P"), [x, y], 0, 0, 0.1);
    await shot("math-attach-ellipse");
    await item.click();
    await wait(340);
    await moved(h("P"), [x, y], 0, 0, 0.1);
    const {dsl} = await get();
    assert.match(dsl, /P: Intersect\(e, AB, index=\d+\)/);
    assert.match(dsl, /lineDash=\[4,4\]/);
  },
  async mathAttachCircle({page, wait, get, shot}) {
    await page.goto("http://figure.test/?math=mathCrossing");
    const canvas = page.locator(".mc-direct"),
      h = handles(canvas);
    await h("P").waitFor();
    const [x, y] = await position(h("A"));
    await page.mouse.move(...(await position(h("P"))));
    await page.mouse.down();
    await page.mouse.move(x - 2, y + 3, {steps: 7});
    await page.mouse.up();
    await canvas.locator('[data-slot="point-links"]').click();
    const target = page.getByRole("menuitem", {name: "교점에 연결 · a × b", exact: true});
    await target.hover();
    await canvas.locator('[data-snap-targets="a b"]').waitFor();
    await wait(195);
    const menu = await page.locator(".mc-link-menu").boundingBox();
    assert(
      x + 10 < menu.x || y + 10 < menu.y || x - 10 > menu.x + menu.width || y - 10 > menu.y + menu.height,
      "연결 메뉴가 교점을 덮지 않아야 합니다.",
    );
    await shot("math-attach-circles");
    await target.click();
    await wait(430);
    await moved(h("P"), [x, y], 0, 0, 0.15);
    const dsl = (await get()).dsl;
    assert.match(dsl, /P: Intersect\(a, b, index=1\)/);
    assert.match(dsl, /ann_A: .*labelPosition="top", pointSize=0, labelDistance=23/);
    assert.doesNotMatch(dsl, /ann_P: .*labelPosition="top", pointSize=2\.6\)/);
  },
  async mathAttachStudio({page, wait, shot}) {
    const {at, h, down, move, canvas, align} = await start(page, true);
    await down("P");
    await move(1, 1, 2, 4);
    await page.mouse.up();
    await canvas.locator('[data-slot="point-links"]').click();
    const route = page.getByRole("menuitem", {name: "경로 위에 연결 · AB", exact: true});
    await route.hover();
    await align("line").waitFor();
    await shot("math-attach-studio");
    await route.click();
    await wait(410);
    await moved(h("P"), at(1, 1), 0, 0, 0.18);
    await down("P");
    await move(0, 0.5, -3, 1);
    await align("intersection").waitFor();
    await page.mouse.up();
    await wait(410);
    await moved(h("P"), at(0, 0.5), 0, 0, 0.18);
    await canvas.locator('[data-slot="point-links"]').click();
    await page.getByRole("menuitem", {name: "교점에 연결 · AB × CD", exact: true}).click();
    await wait(430);
    await moved(h("P"), at(0, 0.5), 0, 0, 0.18);
  },
  async mathAttachPhone({page, wait, shot}) {
    await page.setViewportSize({width: 390, height: 844});
    const {h, canvas} = await start(page);
    await h("Q").tap();
    await canvas.locator('[data-slot="point-links"]').tap();
    const menu = page.locator(".mc-link-menu");
    await menu.waitFor();
    await wait(210);
    const box = await menu.boundingBox();
    assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844);
    await shot("math-attach-phone");
    await page.getByRole("menuitem", {name: "자유점으로 바꾸기 · 현재 위치 유지"}).tap();
    await menu.waitFor({state: "hidden"});
    await wait(430);
    await canvas.getByRole("button", {name: "Q 경로·교점 연결"}).waitFor();
  },
  async mathSnapCircles({page, wait, get, shot}) {
    await page.goto("http://figure.test/?math=mathCrossing");
    const canvas = page.locator(".mc-direct");
    const h = handles(canvas);
    await h("Q").waitFor();
    const go = async (id, on, dx, dy) => {
      const [x, y] = await position(h(on));
      await page.mouse.move(...(await position(h(id))));
      await page.mouse.down();
      await page.mouse.move(x + dx, y + dy, {steps: 8});
      await canvas.locator('[data-point-snap="intersection"]').waitFor();
      await wait(330);
      await moved(h(id), [x, y], 0, 0, 0.15);
      await shot("math-snap-circles-" + id);
      await page.mouse.up();
      await wait(430);
      await moved(h(id), [x, y], 0, 0, 0.15);
    };
    await go("P", "A", 4, -3);
    assert.match((await get()).dsl, /P: FreePoint\(0, 2\)/);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(340);
    await go("Q", "B", 2, 3);
    assert.match((await get()).dsl, /Q: PointOnPath\(a, t=0\.85/);
  },
  async mathSnapTouch({page, wait, get, shot}) {
    await page.setViewportSize({width: 390, height: 844});
    const {h, at, align} = await start(page);
    const session = await page.context().newCDPSession(page);
    const dispatch = (type, point) =>
      session.send("Input.dispatchTouchEvent", {type, touchPoints: point ? [{x: point[0], y: point[1]}] : []});
    await dispatch("touchStart", await position(h("P")));
    await dispatch("touchMove", at(-0.7, 1.1));
    await dispatch("touchMove", at(0, 0.5, 8, 2));
    await align("intersection").waitFor();
    await wait(310);
    await moved(h("P"), at(0, 0.5), 0, 0, 0.16);
    await shot("math-snap-phone");
    await dispatch("touchEnd");
    await wait(410);
    await moved(h("P"), at(0, 0.5), 0, 0, 0.16);
    await page.setViewportSize({width: 1390, height: 935});
    assert.match((await get()).dsl, /P: FreePoint\(0, 0\.5\)/);
  },
  async mathSnapBorder({page, wait, get, shot}) {
    const {canvas, down, align} = await start(page);
    const before = (await get()).dsl;
    const {x, y, width, height} = await canvas.locator(".mc-surface").boundingBox();
    await down("P");
    await page.mouse.move(x + width - 3, y + height * 0.48, {steps: 6});
    await wait(390);
    await shot("math-snap-border");
    await align("border").waitFor();
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await wait(360);
    assert.equal((await get()).dsl, before);
  },
  async mathSnapPlace({page, wait, shot}) {
    const {at, move, canvas, h, align} = await start(page, true);
    await page.keyboard.press("p");
    await move(0, 0.5, 3, 4);
    await align("intersection").waitFor();
    await shot("math-snap-place");
    await page.mouse.click(...at(0, 0.5, 3, 4));
    await wait(390);
    const created = canvas.locator('[data-part="point"][data-mid]').filter({visible: true});
    const id = (await created.evaluateAll((a) => a.map((el) => el.dataset.mid))).find(
      (k) => !["A", "B", "C", "D", "E", "F", "O", "P", "Q"].includes(k),
    );
    assert(id, "점 도구로 교점에 새 점 추가");
    await moved(h(id), at(0, 0.5), 0, 0, 0.15);
  },
  async mathSnapIntersection({page, wait, get, shot}) {
    const {at, canvas, h, down, move, align} = await start(page);
    const before = (await get()).dsl;
    await down("P");
    await move(0, 0.5, 4, -3);
    await align("intersection").waitFor();
    await wait(290);
    assert.match(await align().getAttribute("data-snap-targets"), /AB CD/);
    await moved(h("P"), at(0, 0.5), 0, 0, 0.13);
    await shot("math-snap-intersection");
    await page.keyboard.down("Control");
    await align().waitFor({state: "hidden"});
    await wait(300);
    await moved(h("P"), at(0, 0.5), 4, -3, 0.14);
    await page.keyboard.up("Control");
    await align("intersection").waitFor();
    await page.mouse.up();
    await wait(420);
    await align().waitFor({state: "hidden"});
    await moved(h("P"), at(0, 0.5), 0, 0, 0.14);
    assert.equal((await get()).dsl, before.replace("P: FreePoint(-1.8, 2.1)", "P: FreePoint(0, 0.5)"));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(350);
    assert.equal((await get()).dsl, before);
    assert.equal(await canvas.locator("[data-point-snap]").count(), 0);
  },
  async mathSnapEdge({page, wait, get, shot}) {
    const {at, h, down, move, align} = await start(page);
    await down("P");
    // (2,4) screen pixels is perpendicular to this oblique segment.
    await move(1, 1, 2, 4);
    await align("line").waitFor();
    await wait(230);
    await moved(h("P"), at(1, 1), 0, 0, 0.14);
    await shot("math-snap-line");
    await move(1.2, -2.4, 3.2, 2.4);
    await align("shape").waitFor();
    await wait(310);
    await moved(h("P"), at(1.2, -2.4), 0, 0, 0.13);
    await shot("math-snap-circle");
    await page.mouse.up();
    await wait(340);
    const match = (await get()).dsl.match(/P: FreePoint\(([\d.-]+), ([\d.-]+)\)/);
    assert(match);
    assert(Math.abs(Math.hypot(+match[1], +match[2] + 1.5) - 1.5) < 0.000001);
  },
  async mathSnapConstrained({page, wait, get, shot}) {
    const {at, h, down, move, align} = await start(page);
    await down("Q");
    await move(1.5, -1.5, 13, -4);
    await align("intersection").waitFor();
    await wait(330);
    await moved(h("Q"), at(1.5, -1.5), 0, 0, 0.13);
    await shot("math-snap-restricted");
    await page.mouse.up();
    await wait(520);
    assert.match((await get()).dsl, /Q: PointOnPath\(c, t=0\)/);
  },
  async mathSnapOff({page, wait, get}) {
    const {at, h, down, move, align} = await start(page);
    const switcher = toggle(page);
    assert.equal(await switcher.getAttribute("aria-pressed"), "true");
    await switcher.click();
    assert.equal(await switcher.getAttribute("aria-pressed"), "false");
    await down("P");
    await move(0, 0.5, 3, 3);
    await wait(270);
    assert.equal(await align().count(), 0);
    await page.mouse.up();
    await wait(380);
    await moved(h("P"), at(0, 0.5), 3, 3, 0.14);
    assert.doesNotMatch((await get()).dsl, /P: FreePoint\(0, 0\.5\)/);
    await page.reload();
    await page.locator(".mc-direct").waitFor();
    assert.equal(await switcher.getAttribute("aria-pressed"), "false");
    await page.locator(".mc-inspector .mc-primary").click();
    const studio = page.locator(".ms-dialog");
    await toggle(studio).click();
    assert.equal(await toggle(studio).getAttribute("aria-pressed"), "true");
  },
  async mathSnapStudio({page, wait, shot}) {
    const {at, canvas, h, move, down, align} = await start(page, true);
    assert.equal(await toggle(canvas).getAttribute("aria-pressed"), "true");
    await down("P");
    await move(-1.5, -1.5, 1, -4);
    await align("intersection").waitFor();
    await wait(330);
    await moved(h("P"), at(-1.5, -1.5), 0, 0, 0.15);
    await shot("math-snap-studio");
    await page.mouse.up();
    await wait(350);
    await moved(h("P"), at(-1.5, -1.5), 0, 0, 0.15);
  },
};
