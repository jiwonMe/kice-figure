import assert from "node:assert/strict";

const trigger = (page, name) => page.getByRole("combobox", {name, exact: true});
const popup = (page) => page.locator("[data-select-popup]");
const activeOption = (page) => popup(page).locator('[role="option"][data-active="true"]');
const focused = (locator) => locator.evaluate((el) => document.activeElement === el);

export default {
  async selectSearch({page, shot, wait}) {
    await page.locator(".filename").click();
    const subject = trigger(page, "전체 과목");
    const menu = popup(page);
    const query = menu.getByRole("searchbox");
    await subject.focus();
    await page.keyboard.press("ArrowDown");
    await menu.getByRole("option", {name: "한국지리", exact: true}).waitFor();
    assert.equal(await page.locator("select").count(), 0);
    assert(await focused(query));
    assert.equal(await subject.getAttribute("aria-expanded"), "true");
    assert.equal(await subject.getAttribute("aria-controls"), await menu.getByRole("listbox").getAttribute("id"));
    await query.fill("없는과목");
    assert.equal(await menu.getByRole("option").count(), 0);
    assert.match(await menu.getByRole("status").innerText(), /검색 결과가 없습니다/);
    await query.press("Enter");
    await menu.getByRole("button", {name: "검색어 지우기"}).click();
    assert(await focused(query));
    assert.equal(await query.inputValue(), "");
    await query.fill("ㅎㄱㅈㄹ");
    assert.equal(await activeOption(page).innerText(), "한국지리");
    assert.equal(await query.getAttribute("aria-activedescendant"), await activeOption(page).getAttribute("id"));
    await query.dispatchEvent("keydown", {key: "Enter", isComposing: true, bubbles: true});
    assert(await menu.isVisible());
    await query.fill("한국 지리");
    await query.press("Enter");
    await menu.waitFor({state: "hidden"});
    assert.equal(await subject.innerText(), "한국지리");
    await subject.click();
    assert.equal(await menu.getByRole("option", {selected: true}).innerText(), "한국지리");
    await query.fill("물리");
    await wait();
    await shot("select-subject");
    await query.press("Escape");
    await menu.waitFor({state: "hidden"});
    assert(await page.locator(".library").isVisible());
    assert.equal(await subject.innerText(), "한국지리");
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "전체 과목");
    await page.keyboard.press("Enter");
    assert.equal(await query.inputValue(), "");
    await query.press("Tab");
    await menu.waitFor({state: "hidden"});
    assert(await focused(trigger(page, "전체 연도")));
  },

  async selectScroll({page, shot, wait}) {
    await page.locator(".filename").click();
    const kind = trigger(page, "전체 형식");
    const menu = popup(page);
    const list = menu.getByRole("listbox");
    const query = menu.getByRole("searchbox");
    await kind.click();
    await list.waitFor();
    await wait();
    await shot("select-formats");
    await list.hover();
    await page.mouse.wheel(0, 320);
    await wait();
    assert(await list.evaluate((el) => el.scrollTop > 0));
    await query.press("Home");
    await query.press("PageDown");
    assert(await activeOption(page).evaluate((el) => !!el.previousElementSibling));
    await query.press("End");
    const last = await menu.getByRole("option").last().innerText();
    assert.equal(await activeOption(page).innerText(), last);
    await query.press("ArrowDown");
    assert.equal(await activeOption(page).innerText(), "전체 형식");
    await query.press("ArrowUp");
    await query.press("Enter");
    await menu.waitFor({state: "hidden"});
    assert.equal(await kind.innerText(), last);
    await kind.click();
    await wait();
    assert(await activeOption(page).evaluate((el) => {
      const item = el.getBoundingClientRect();
      const box = el.closest('[role="listbox"]').getBoundingClientRect();
      return item.top >= box.top - 1 && item.bottom <= box.bottom + 1;
    }));
    await query.fill("jSoN");
    assert.equal(await activeOption(page).innerText(), "JSON");
    await page.locator(".filters .search input").click();
    await menu.waitFor({state: "hidden"});
    assert.equal(await kind.innerText(), last);
    assert(await focused(page.locator(".filters .search input")));
  },

  async selectStudio({page, shot, wait}) {
    await page.goto("http://figure.test/?math=mathAxes");
    await page.locator(".mc-inspector .mc-primary").click();
    const studio = page.locator(".ms-dialog");
    await studio.getByRole("button", {name: "작도 영역과 수식"}).click();
    const renderer = trigger(page, "수식 조판");
    const query = popup(page).getByRole("searchbox");
    await renderer.focus();
    await page.keyboard.press("m");
    assert.equal(await query.inputValue(), "m");
    await query.fill("mathjax");
    await wait();
    await shot("select-math");
    await query.press("Escape");
    await popup(page).waitFor({state: "hidden"});
    assert(await studio.isVisible());
    assert.equal(await renderer.getAttribute("data-value"), "upmath");
    await renderer.click();
    await query.fill("로컬");
    await query.press("Enter");
    await popup(page).waitFor({state: "hidden"});
    // The selected renderer is applied after the typesetting pass completes.
    await studio.locator('[aria-label="수식 조판"][data-value="mathjax"]').waitFor();
    assert.equal(await renderer.getAttribute("data-value"), "mathjax");
    assert(await studio.isVisible());
  },

  async selectTouch({page, shot, wait}) {
    await page.setViewportSize({width: 390, height: 780});
    await page.getByRole("button", {name: "기출 보며 그리기"}).tap();
    const kind = trigger(page, "전체 형식");
    const menu = popup(page);
    await kind.tap();
    await menu.getByRole("searchbox").fill("수학");
    await wait();
    const bounds = await menu.boundingBox();
    assert(bounds.x >= 0 && bounds.x + bounds.width <= 390);
    assert(bounds.y >= 0 && bounds.y + bounds.height <= 780);
    await shot("select-mobile");
    await menu.getByRole("option", {name: "수학 작도"}).tap();
    await menu.waitFor({state: "hidden"});
    assert.equal(await kind.innerText(), "수학 작도");
  },
};
