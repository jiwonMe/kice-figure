import assert from "node:assert/strict";
import {handles, position, moved} from "./points.mjs";
const name = "선·도형·교점에 맞추기";
const toggle = (root) => root.getByRole("button", {name, exact: true});
async function start(page, studio = false) {
  await page.getByLabel("JSON 파일 열기").setInputFiles("test/math/fixtures/snap-sheet.kicedraw");
  const direct = page.locator(".mc-direct");
  await handles(direct)("P").waitFor();
  if (studio) await page.locator(".mc-inspector .mc-primary").click();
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
