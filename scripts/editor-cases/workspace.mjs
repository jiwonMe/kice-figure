import assert from "node:assert/strict";

export default {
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
