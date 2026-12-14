import assert from "node:assert/strict";
import {position, moved} from "./points.mjs";

const seed = (where, id) => where.locator('[data-part="seed"][data-mid="' + id + '"]');
const panel = (page) => page.getByRole("dialog", {name: "음영 조절", exact: true});
const apply = (dialog) => dialog.getByRole("button", {name: "적용", exact: true});
const opacity = (dialog) => dialog.getByRole("textbox", {name: "불투명도 수치"});

export default {
  async mathFillControls({page, get, wait, shot, drag}) {
    await page.goto("http://figure.test/?math=mathArea");
    const direct = page.locator(".mc-direct"),
      h = seed(direct, "shade"),
      dialog = panel(page);
    await h.waitFor();
    const before = (await get()).dsl,
      start = await position(h);
    await drag(h, 10, -6);
    await wait(320);
    const movedFill = (await get()).dsl;
    assert.match(movedFill, /seedX=\$\{midX\+\(/);
    assert.match(movedFill, /seedY=\$\{midX\*\(slope\+midX\/2\)\+\(/);
    await moved(h, start, 10, -6);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(320);
    assert.equal((await get()).dsl, before);
    await h.click({button: "right"});
    assert.equal(await opacity(dialog).inputValue(), "16");
    await opacity(dialog).fill("120");
    assert(await apply(dialog).isDisabled());
    await opacity(dialog).fill("24");
    await dialog.getByRole("textbox", {name: "X", exact: true}).fill("1.8");
    await wait(460);
    await shot("math-fill-coordinates");
    await apply(dialog).click();
    await dialog.waitFor({state: "hidden"});
    await wait(250);
    const after = (await get()).dsl;
    assert.match(after, /seedX=\$\{midX\+\(0\.05\)\}/);
    assert.match(after, /fillOpacity=0\.24/);
    await page.keyboard.press("Shift+F10");
    await dialog.getByRole("button", {name: "빗금"}).click();
    assert.equal(await opacity(dialog).inputValue(), "100");
    await wait(340);
    await shot("math-fill-hatch");
    await page.keyboard.press("Escape");
    await dialog.waitFor({state: "hidden"});
    assert.equal((await get()).dsl, after);
    await page.keyboard.press("ArrowRight");
    await wait(290);
    const nudged = (await get()).dsl;
    assert.notEqual(nudged, after);
    assert.equal(nudged.replace(/seedX=[^,]+/, "-"), after.replace(/seedX=[^,]+/, "-"));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(250);
    assert.equal((await get()).dsl, after);
  },
  async mathFillMany({page, get, wait, shot}) {
    await page.goto("http://figure.test/?math=mathSpherePair");
    const direct = page.locator(".mc-direct"),
      dialog = panel(page);
    const first = seed(direct, "underTone"),
      second = seed(direct, "overTone");
    await first.click();
    await second.click({modifiers: ["Shift"]});
    const before = (await get()).dsl;
    await direct.getByRole("button", {name: "음영 설정"}).click();
    await dialog.getByText("음영 2개").waitFor();
    assert.equal(await opacity(dialog).getAttribute("placeholder"), "혼합");
    await opacity(dialog).fill("50/2 + 5");
    await wait(330);
    await shot("math-fill-pair");
    await apply(dialog).click();
    await dialog.waitFor({state: "hidden"});
    await wait(290);
    assert.equal((await get()).dsl, before.replace(/fillOpacity=0\.2[25]/g, "fillOpacity=0.3"));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(300);
    assert.equal((await get()).dsl, before);
  },
};
