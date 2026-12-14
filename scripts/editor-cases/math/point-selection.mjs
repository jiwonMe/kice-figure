import assert from "node:assert/strict";
import {handles, position, moved} from "./points.mjs";

export default {
  async mathGroupPhone({page, wait, shot}) {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto("http://figure.test/?math=mathCentroid");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const group = direct.getByRole("button", {name: "점 2개 이동 기준", exact: true});
    const menu = direct.locator('[data-slot="point-motion"]');
    const multiple = page.getByRole("menuitem", {name: "여러 점 선택", exact: true});
    const picking = direct.locator('[data-slot="pick-points"]');
    const entry = page.getByRole("menuitem", {name: /^M 이동 기준/});
    await h("M").tap();
    const before = await position(h("M"));
    const original = await menu.innerText();
    await menu.tap();
    await multiple.tap();
    await picking.waitFor();
    await h("N").tap();
    assert.match(await picking.innerText(), /점 2개/);
    await wait(200);
    await shot("math-tap-selection");
    const bar = await picking.boundingBox();
    const badge = await page.locator(".stage .size-button").first().boundingBox();
    assert(bar.height >= 36);
    for (const id of ["A", "B", "C", "M", "N", "G"]) {
      const [x, y] = await position(h(id));
      assert(
        bar.x > x + 14 || bar.x + bar.width < x - 14 || bar.y > y + 14 || bar.y + bar.height < y - 14,
        JSON.stringify({id, bar, x, y}),
      );
    }
    assert(
      bar.x >= badge.x + badge.width ||
        badge.x >= bar.x + bar.width ||
        bar.y >= badge.y + badge.height ||
        badge.y >= bar.y + bar.height,
      JSON.stringify({bar, badge}),
    );
    await picking.getByRole("button", {name: "선택 취소"}).tap();
    assert.equal(await menu.innerText(), original);
    await menu.tap();
    await multiple.tap();
    await h("N").tap();
    await h("M").tap();
    assert.match(await picking.innerText(), /점 1개/);
    await h("M").tap();
    await picking.getByRole("button", {name: "완료"}).tap();
    await group.tap();
    await entry.tap();
    const option = page.getByRole("menuitem", {name: "B만", exact: true});
    await option.waitFor();
    await wait(190);
    await shot("math-multi-phone");
    const sub = await option.boundingBox();
    assert(sub.x >= 0 && sub.x + sub.width <= 390 && sub.y > 0 && sub.y + sub.height <= 844, JSON.stringify(sub));
    await option.tap();
    await wait(160);
    await group.tap();
    assert.match(await entry.innerText(), /B$/);
    await moved(h("M"), before, 0, 0, 0.1);
  },
  async mathClippedPicker({page, wait, shot}) {
    await page.goto("http://figure.test/?math=mathCentroid");
    const direct = page.locator(".mc-direct");
    const anchor = handles(direct)("M");
    await anchor.click();
    const bar = direct.locator(".mc-motion-bar");
    await bar.waitFor();
    const viewport = await page.locator(".stage").boundingBox();
    await page.mouse.move(...(await position(anchor)));
    await page.mouse.wheel(0, -550);
    await wait(270);
    const verify = async (rx, ry) => {
      const [x, y] = await position(anchor);
      const px = viewport.x + rx,
        py = viewport.y + ry;
      await page.mouse.move(viewport.x + viewport.width * 0.4, viewport.y + viewport.height * 0.67);
      await page.mouse.wheel(x - px, y - py);
      await wait(240);
      const [nx, ny] = await position(anchor);
      const b = await bar.boundingBox();
      assert(Math.abs(nx - px) < 2 && Math.abs(ny - py) < 2, JSON.stringify({px, py, nx, ny}));
      assert(
        b.x >= viewport.x &&
          b.x + b.width <= viewport.x + viewport.width &&
          b.y >= viewport.y &&
          b.y + b.height <= viewport.y + viewport.height,
        JSON.stringify({b, viewport}),
      );
      assert(
        b.x > nx + 9 || b.x + b.width < nx - 9 || b.y > ny + 9 || b.y + b.height < ny - 9,
        JSON.stringify({b, nx, ny}),
      );
    };
    await verify(23, 22);
    await verify(viewport.width - 18, viewport.height - 28);
    await shot("math-clipped-picker");
    await bar.getByRole("button", {name: "M 좌표로 이동"}).click();
    await page.getByRole("dialog", {name: "M 위치 입력"}).waitFor();
  },
  async mathPickKeys({page, wait}) {
    await page.goto("http://figure.test/?math=mathCentroid");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const group = direct.getByRole("button", {name: "점 2개 이동 기준", exact: true});
    const multiple = page.getByRole("menuitem", {name: "여러 점 선택", exact: true});
    const picking = direct.locator('[data-slot="pick-points"]');
    await h("M").click();
    await page.keyboard.press("Shift+F10");
    await multiple.click();
    await picking.waitFor();
    await h("N").focus();
    await page.keyboard.press("Space");
    assert.match(await picking.innerText(), /점 2개/);
    await page.keyboard.press("Enter");
    await group.waitFor();
    await group.click();
    await multiple.click();
    await h("C").click();
    assert.match(await picking.innerText(), /점 3개/);
    await page.keyboard.press("Escape");
    await group.waitFor();
    await wait(100);
    for (const id of ["M", "N", "C"])
      assert.equal(await h(id).getAttribute("aria-pressed"), id === "C" ? "false" : "true");
  },
  async mathGroupDrives({page, get, wait, shot, drag}) {
    await page.goto("http://figure.test/?math=mathCentroid");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("M").click();
    await h("N").click({modifiers: ["Shift"]});
    const group = direct.getByRole("button", {name: "점 2개 이동 기준", exact: true});
    const entry = (id) => page.getByRole("menuitem", {name: new RegExp("^" + id + " 이동 기준")});
    const item = (name) => page.getByRole("menuitem", {name, exact: true});
    await group.click();
    await entry("M").hover();
    await item("B만").waitFor();
    await wait(190);
    await shot("math-multi-picker");
    await item("B만").click();
    await page.keyboard.press("Shift+F10");
    await entry("N").hover();
    await item("A만").click();
    await h("M").click({button: "right"});
    await entry("M").waitFor();
    assert.match(await entry("M").innerText(), /B$/);
    assert.match(await entry("N").innerText(), /A$/);
    await shot("math-multi-chosen");
    await item("기본 이동 기준으로").click();
    await group.click();
    assert.match(await entry("M").innerText(), /B · C/);
    await page.keyboard.press("Escape");
    const c = await position(h("C"));
    const before = (await get()).dsl;
    await drag(h("M"), 12, 7);
    await wait(450);
    const movedC = await position(h("C"));
    assert(movedC[0] > c[0] + 5 && movedC[1] > c[1] + 3);
    assert.notEqual((await get()).dsl, before);
  },
  async mathChosenDrivers({page, get, wait, shot, drag}) {
    await page.goto("http://figure.test/?math=mathCentroid");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const pick = async (id, name) => {
      await h(id).click({button: "right"});
      await page.getByRole("menuitem", {name, exact: true}).click();
      await wait(170);
    };
    await pick("M", "B만");
    await pick("N", "A만");
    const initial = (await get()).dsl;
    await h("M").click({modifiers: ["Shift"]});
    const points = ["A", "B", "C", "M", "N"];
    const [a, b, c, m, n] = await Promise.all(points.map((id) => position(h(id))));
    await h("M").hover();
    await direct.locator('[data-motion-guide="M"] [data-drives="B"]').waitFor();
    assert.equal(await direct.locator('[data-motion-guide="M"] [data-drives="C"]').count(), 0);
    await shot("math-paired-drivers");
    await drag(h("M"), 9, 7);
    await wait(480);
    await moved(h("M"), m, 9, 7);
    await moved(h("N"), n, 9, 7);
    await moved(h("A"), a, 18, 14);
    await moved(h("B"), b, 18, 14);
    await moved(h("C"), c, 0, 0, 0.15);
    const next = (await get()).dsl;
    const rest = (t) => t.replace(/^[AB]: FreePoint.*$/gm, "");
    assert.equal(rest(initial), rest(next));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(420);
    assert.equal((await get()).dsl, initial);
    await h("M").click();
    await direct.locator('[data-motion-guide="M"] [data-drives="B"]').waitFor();
    await page.keyboard.press("ArrowRight");
    await wait(370);
    await moved(h("B"), b, 2, 0, 0.5);
    await moved(h("C"), c, 0, 0, 0.15);
  },
  async mathNearPair({page, get, wait, shot}) {
    await page.goto("http://figure.test/?figure=2023-SEP-math_calc-Q27-F01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("calloutTip").waitFor();
    const original = (await get()).dsl;
    const a = await position(h("two2E")),
      b = await position(h("calloutTip"));
    const span = Math.hypot(a[0] - b[0], a[1] - b[1]);
    assert(span > 1 && span < 11, "centres: " + span);
    const active = async (id) => assert.equal(await h(id).getAttribute("aria-pressed"), "true", id);
    await page.mouse.click(...a);
    await active("two2E");
    await wait(200);
    await page.mouse.click(...b);
    await active("calloutTip");
    await wait(185);
    await page.keyboard.down("Alt");
    await page.mouse.click(...b);
    await active("two2E");
    await page.mouse.click(...b);
    await page.keyboard.up("Alt");
    await active("calloutTip");
    assert.equal((await get()).dsl, original);
    assert.equal(await direct.locator(".mc-inline").count(), 0);
    await shot("math-near-pair");
  },
  async mathStack({page, get, wait, shot, drag}) {
    await page.goto("http://figure.test/?math=CAL-09");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const mode = direct.locator('[data-slot="point-motion"]');
    await h("K").waitFor();
    const original = (await get()).dsl;
    const k = await position(h("K"));
    await page.mouse.click(...k, {button: "right"});
    const item = page.getByRole("menuitem", {name: "V · 자유점 선택", exact: true});
    await item.waitFor();
    await wait(270);
    await shot("math-stack-menu");
    await item.click();
    await wait(250);
    const active = async (id) => assert.equal(await h(id).getAttribute("aria-pressed"), "true", id);
    await active("V");
    assert.match(await mode.innerText(), /자유점 V/);
    await shot("math-stack-selected");
    await page.keyboard.press("Alt+ArrowDown");
    await active("K");
    await page.keyboard.down("Alt");
    await page.mouse.click(...k);
    await page.keyboard.up("Alt");
    await active("V");
    assert.equal((await get()).dsl, original);
    await drag(h("V"), -18, -28);
    await wait(450);
    await moved(h("V"), k, -18, -28);
    const next = (await get()).dsl,
      fixed = (t) => t.replace(/^V: FreePoint.*$/m, "");
    assert.equal(fixed(next), fixed(original));
    assert.notEqual(next, original);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(420);
    assert.equal((await get()).dsl, original);
    await page.locator(".mc-inspector .mc-primary").click();
    const studio = page.locator(".ms-dialog"),
      dots = handles(studio);
    await dots("K").waitFor();
    const stack = await position(dots("K"));
    await page.mouse.click(...stack, {button: "right"});
    await page.getByRole("menuitem", {name: "K · 수선의 발 선택", exact: true}).click();
    await wait(180);
    assert.equal(await dots("K").getAttribute("aria-pressed"), "true");
    await page.keyboard.press("Shift+F10");
    await item.waitFor();
    await item.click({modifiers: ["Shift"]});
    assert.equal(await dots("K").getAttribute("aria-pressed"), "true");
    assert.equal(await dots("V").getAttribute("aria-pressed"), "true");
  },
  async mathPointKeys({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?math=mathCentroid");
    const direct = page.locator(".mc-direct");
    const h = handles(direct);
    await h("M").click();
    await wait(245);
    const m = await get();
    await page.keyboard.press("Shift+ArrowRight");
    await wait(420);
    let a = await get();
    assert.notEqual(m.dsl, a.dsl);
    assert.equal(m.x, a.x);
    assert.equal(m.y, a.y);
    const b = await position(h("B"));
    const c = await position(h("C"));
    await h("B").click({modifiers: ["Shift"]});
    await drag(h("M"), 23, -26);
    await wait(330);
    await shot("math-linked-pair");
    await moved(h("B"), b, 23, -26);
    await moved(h("C"), c, 23, -26);
    const before = (await get()).dsl;
    const [x, y] = await position(h("M"));
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y + 20, {steps: 4});
    await wait(180);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await wait();
    assert.equal((await get()).dsl, before);
  },
};
