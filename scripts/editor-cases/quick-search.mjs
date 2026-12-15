import assert from "node:assert/strict";
function controls(page) {
  const box = page.locator(".command-palette");
  const field = box.getByRole("combobox");
  const option = box.locator("[role=option][aria-selected=true]");
  const filter = (name) => box.getByRole("button", {name, exact: true});
  return {box, field, option, filter};
}

export default {
  async quickSearch({page, wait, shot, json}) {
    const {box, field, option, filter} = controls(page);
    const press = (key) => page.keyboard.press(key);
    await press("/");
    await box.waitFor();
    await wait(220);
    assert(await field.evaluate((el) => document.activeElement === el));
    await shot("quick-home");
    assert(
      await box.evaluate((el) => el.scrollWidth <= el.clientWidth && el.querySelector(".qs-items").clientHeight > 180),
    );
    await option.scrollIntoViewIfNeeded();
    await field.fill("ㅅㅍㅎ");
    await filter("에셋").click();
    assert.match(await option.textContent(), /상평형도/);
    await field.dispatchEvent("keydown", {key: "Enter", code: "Enter", isComposing: true});
    assert(await box.isVisible());
    await press("Enter");
    await box.waitFor({state: "hidden"});
    await wait(350);
    const plotted = await json();
    assert.equal(plotted.marks[0].type, "signalPlot");
    await press("Control+Shift+p");
    assert.match(await option.textContent(), /상평형도/);
    await field.fill("증기 압력");
    await wait(210);
    await shot("quick-results");
    await press("ArrowDown");
    assert.equal(await field.getAttribute("aria-activedescendant"), await option.getAttribute("id"));
    await press("ArrowUp");
    await press("Enter");
    await wait(360);
    assert.equal((await json()).marks.length, 2);
    await press("/");
    await field.fill("상평형도");
    await press("Alt+5");
    assert.equal(await option.getAttribute("data-section"), "레이어");
    await press("Enter");
    await page.locator('.layer.picked[data-layer-id="0"]').waitFor();
    await press("Control+a");
    await press("/");
    await field.fill("그룹으로");
    assert.match(await option.textContent(), /그룹으로 묶기/);
    await press("Enter");
    await wait(300);
    assert.equal((await json()).marks[0].marks.length, 2);
    await press("/");
    await field.fill("27 수능 한지 11번");
    assert.match(await option.textContent(), /한국지리 11번/);
    await wait(160);
    await shot("quick-exam");
    await press("Enter");
    await page.locator(".library-preview").getByText("2027 수능 · 한국지리 11번").waitFor();
    await press("Escape");
    await page.locator(".library-preview").waitFor({state: "hidden"});
    assert.equal(await page.getByRole("textbox", {name: "기출 검색"}).inputValue(), "27 수능 한지 11번");
    await press("Escape");
    await page.locator(".library").waitFor({state: "hidden"});
    const recent = await page.evaluate(() => JSON.parse(localStorage.getItem("kice-figure.actions.recent")));
    assert.deepEqual(recent, ["action:group", "asset:vaporPressure", "asset:phaseBoundary"]);
  },
  async quickTabs({page, wait, shot}) {
    const {box, field, filter} = controls(page);
    const search = page.getByRole("button", {name: "빠른 검색", exact: true});
    const tabs = page.getByRole("tab");
    await page.keyboard.press("Control+Alt+t");
    await tabs.nth(1).waitFor();
    await search.click();
    await filter("탭").click();
    await box.getByRole("option").first().click();
    await wait();
    assert.equal(await tabs.first().getAttribute("aria-selected"), "true");
    await search.click();
    await field.fill("저장");
    await field.press("Escape");
    await box.waitFor({state: "hidden"});
    await search.click();
    await field.fill("keyboard");
    await field.press("Enter");
    await page.locator(".shortcut-dialog").waitFor();
    await page.keyboard.press("Escape");
    await wait(240);
    await shot("quick-tabs");
    const searchBar = await search.boundingBox();
    assert(searchBar.width >= 85 && searchBar.height < 36);
  },
  async quickPhone({page, wait, shot}) {
    const {box, field, option, filter} = controls(page);
    await page.setViewportSize({width: 360, height: 720});
    await page.getByRole("button", {name: "빠른 검색", exact: true}).tap();
    await box.waitFor();
    await wait(250);
    await filter("기출").tap();
    await field.fill("화2 6모");
    await wait(200);
    await shot("quick-phone");
    const bounds = await box.boundingBox();
    assert(
      bounds.x >= 0 && bounds.x + bounds.width <= 360 && bounds.y >= 0 && bounds.y + bounds.height <= 720,
      JSON.stringify(bounds),
    );
    assert.match(await option.textContent(), /화학Ⅱ/);
    await filter("레이어").tap();
    assert(await box.getByText("일치하는 결과가 없어요").isVisible());
    await filter("전체에서 검색").tap();
    assert.equal(await field.inputValue(), "화2 6모");
    await filter("검색어 지우기").tap();
    await page.setViewportSize({width: 320, height: 440});
    await wait();
    await shot("quick-phone-short");
    assert(await box.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await filter("빠른 검색 닫기").tap();
    await box.waitFor({state: "hidden"});
  },
};
