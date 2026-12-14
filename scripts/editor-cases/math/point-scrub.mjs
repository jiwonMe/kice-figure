import assert from "node:assert/strict";
import {handles, position, moved} from "./points.mjs";

export default {
  async mathScrubProjection({page, drag, wait, shot, get}) {
    await page.goto("http://figure.test/?math=mathTriangle");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("H").click();
    const x = direct.getByRole("button", {name: "H A X 조절", exact: true});
    await x.waitFor();
    await wait(340);
    assert.equal(await h("H").evaluate((e) => getComputedStyle(e).cursor), "ew-resize");
    assert.equal(await direct.locator(".mc-point-value").count(), 1);
    await x.hover();
    const help = page.getByRole("tooltip").filter({hasText: "H A X 조절"});
    await help.waitFor();
    await wait(535);
    await shot("math-scrub-foot");
    const keys = ["A", "B", "C", "H"];
    const [a, b, c, p] = await Promise.all(keys.map((k) => position(h(k))));
    await drag(x, 64, 0);
    await wait(420);
    const after = await position(h("A"));
    const dx = after[0] - a[0];
    assert(dx > 10);
    await moved(h("A"), a, dx, 0);
    await moved(h("H"), p, dx, 0);
    await moved(h("B"), b, 0, 0);
    await moved(h("C"), c, 0, 0);
    assert.match((await get()).dsl, /H: Projection\(A onto B -> C\)/);
  },
  async mathScrubDepth({page, drag, wait, shot, get}) {
    await page.goto("http://figure.test/?math=SPC-01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const start = (await get()).dsl;
    await h("B").click();
    const depth = direct.getByRole("button", {name: "B 깊이 Y 조절"});
    await depth.waitFor();
    await wait(310);
    assert.equal(await direct.locator(".mc-point-value").count(), 3);
    await shot("math-scrub-depth");
    await page.keyboard.down("Alt");
    await drag(depth, 60, 0);
    await page.keyboard.up("Alt");
    await wait(400);
    const result = (await get()).dsl;
    assert.match(result, /B: Point3D\(.+x=4, y=0.03, z=0/);
    assert.equal(result.replace("x=4, y=0.03, z=0", "x=4, y=0, z=0"), start);
  },
  async mathScrubValue({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?math=mathSemicircle");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const original = (await get()).dsl;
    await h("P").click();
    const angle = direct.getByRole("button", {name: "P 회전각 조절", exact: true});
    assert.equal(await angle.innerText(), "114°");
    const initial = await position(h("P"));
    const [x, y] = await position(angle);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 48, y, {steps: 5});
    await angle.getByText("90°").waitFor();
    await wait(270);
    assert(Math.abs((await position(h("P")))[0] - (await position(h("O")))[0]) < 1);
    await moved(angle, [x, y], 0, 0, 0.2);
    await shot("math-scrub-angle");
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await wait(230);
    await moved(h("P"), initial, 0, 0, 0.2);
    assert.equal((await get()).dsl, original);
    if (!(await angle.isVisible())) await h("P").click();
    await drag(angle, -48, 0);
    await wait(340);
    assert.equal((await get()).dsl, original.replace("angle=114", "angle=90"));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(320);
    assert.equal((await get()).dsl, original);
  },
  async mathScrubRatio({page, wait, get, shot, drag}) {
    await page.setViewportSize({width: 360, height: 780});
    await page.goto("http://figure.test/?math=VEC-01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("M").tap();
    const n = direct.getByRole("button", {name: "M 비율 n 조절", exact: true});
    await n.waitFor();
    await wait(370);
    const box = await direct.locator(".mc-motion-bar").boundingBox();
    assert(box.x >= 0 && box.x + box.width <= 360 && box.height >= 35, JSON.stringify(box));
    await shot("math-scrub-mobile");
    await n.tap();
    const dialog = page.getByRole("dialog", {name: "M 위치 입력"});
    const field = dialog.getByRole("textbox", {name: "비율 n"});
    await field.waitFor();
    assert(await field.evaluate((e) => document.activeElement === e));
    await field.press("Escape");
    await dialog.waitFor({state: "hidden"});
    await page.keyboard.down("Shift");
    await drag(n, 20, 0);
    await page.keyboard.up("Shift");
    await wait(350);
    assert.match(await n.innerText(), /2/);
    await shot("math-scrub-ratio");
    await page.setViewportSize({width: 1400, height: 950});
    assert.match((await get()).dsl, /M: Division\(.+m=2, n=2/);
  },
  async mathScrubExam({page, drag, get, wait, shot}) {
    await page.goto("http://figure.test/?figure=2028-SAMPLE-math_sample-Q17-F01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const initial = (await get()).dsl;
    await h("Q").click();
    await wait(450);
    const b = direct.getByRole("button", {name: "Q R의 x절편 조절", exact: true});
    const p = await position(h("P"));
    const q = await position(h("Q"));
    const r = await position(h("R"));
    await b.waitFor();
    await shot("math-scrub-linked");
    await drag(b, 26, 0);
    await wait(400);
    const after = (await get()).dsl;
    assert.equal(after, initial.replace("@let: b = 2", "@let: b = 2.13"));
    await moved(h("P"), p, 0, 0, 0.2);
    // Q lies on OP. Its horizontal change is less than a pixel for this
    // edit, so compare the motion in both axes with x = 1/(3 + 1/b).
    const nextQ = await position(h("Q"));
    const change = (1 / (3 + 1 / 2.13) - 1 / (3 + 1 / 2)) / 2;
    assert(Math.abs(nextQ[0] - q[0] - ((p[0] - q[0]) * change * 7) / 6) < 0.1);
    assert(Math.abs(nextQ[1] - q[1] - ((p[1] - q[1]) * change * 7) / 6) < 0.1);
    assert(Math.abs((await position(h("R")))[0] - r[0]) > 4);
    await shot("math-scrub-adjusted");
  },
};
