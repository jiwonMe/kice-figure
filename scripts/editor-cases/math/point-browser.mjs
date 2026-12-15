import assert from "node:assert/strict";
import {handles, position, moved} from "./points.mjs";

const controls = (page) => ({
  direct: page.locator(".mc-direct"),
  open: page.getByRole("button", {name: "작도점 찾기", exact: true}),
  list: page.getByRole("dialog", {name: "작도점 찾기", exact: true}),
});
export default {
  async mathFindPoint({page, get, wait, shot, drag}) {
    await page.goto("http://figure.test/?math=CAL-09");
    const {direct, open, list} = controls(page),
      h = handles(direct);
    await h("K").waitFor();
    assert.equal(await h("V").count(), 0);
    const original = (await get()).dsl;
    await open.click();
    const btn = (name) => list.getByRole("button", {name, exact: true});
    await btn("보조점만 · 2").click();
    assert.equal(await list.locator("[data-point-id]").count(), 2);
    await btn("V 선택").hover();
    await h("V").waitFor();
    await wait(245);
    assert.equal(await direct.locator('[data-slot="point-spotlight"]').textContent(), "V");
    const sheet = await direct.boundingBox(),
      panel = await list.boundingBox();
    assert(panel.x + panel.width <= sheet.x || panel.x >= sheet.x + sheet.width);
    await shot("math-point-hidden");
    await btn("V 선택").click();
    await list.waitFor({state: "hidden"});
    assert.equal(await h("V").getAttribute("aria-pressed"), "true");
    const p = await position(h("V"));
    await drag(h("V"), 9, 7);
    await wait(290);
    await moved(h("V"), p, 9, 7);
    assert.notEqual((await get()).dsl, original);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(240);
    assert.equal((await get()).dsl, original);
    await open.click();
    await btn("모두").click();
    await btn("완료").click();
    assert.equal(await direct.locator('[data-part="point"]').count(), 6);
    await h("A").click();
    await open.click();
    await btn("선택만").click();
    await btn("완료").click();
    assert.equal(await direct.locator('[data-part="point"]').count(), 1);
    await page.keyboard.down("Control");
    await wait(120);
    assert.equal(await direct.locator('[data-part="point"]').count(), 6);
    await page.keyboard.up("Control");
    await open.click();
    await btn("자동").click();
    await btn("완료").click();
    assert.equal((await get()).dsl, original);
  },
  async mathPointSearch({page, get, wait, shot}) {
    await page.goto("http://figure.test/?math=mathCentroid");
    const {direct, open, list} = controls(page),
      h = handles(direct);
    await open.click();
    const field = list.getByRole("searchbox", {name: "점 검색"});
    await field.fill("중점");
    await list.getByRole("button", {name:"점 검색 지우기"}).click();
    assert.equal(await field.inputValue(), "");
    await field.fill("중점");
    await field.press("ArrowDown");
    await field.press("Enter");
    await list.waitFor({state: "hidden"});
    assert.equal(await h("M").getAttribute("aria-pressed"), "true");
    await open.click();
    await list.getByRole("button", {name: "N 선택", exact: true}).click({modifiers: ["Shift"]});
    await list.getByText("점 2개 선택", {exact: true}).waitFor();
    await list.getByRole("button", {name: "G 선택에 추가", exact: true}).click();
    await list.getByRole("button", {name: "M 선택에서 빼기", exact: true}).click();
    await wait(200);
    await shot("math-point-multiple");
    await list.getByRole("button", {name: "완료"}).click();
    await list.waitFor({state: "hidden"});
    assert.equal(await h("M").getAttribute("aria-pressed"), "false");
    for (const id of ["N", "G"]) assert.equal(await h(id).getAttribute("aria-pressed"), "true");
    await open.click();
    await list.getByRole("button", {name: "해제"}).click();
    await field.fill("CAULIFLOWER");
    await list.getByText("검색 결과가 없습니다.").waitFor();
    await field.press("Escape");
    await list.waitFor({state: "hidden"});
    assert.equal(await direct.locator('[data-part="point"][aria-pressed=true]').count(), 0);
  },
  async mathFindPhone({page, wait, shot}) {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto("http://figure.test/?math=mathLoci");
    const {direct, open, list} = controls(page);
    await open.click();
    await list.getByRole("button", {name: "모두", exact: true}).click();
    await wait(190);
    const box = await list.boundingBox();
    assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844);
    await shot("math-points-phone");
    await list.getByRole("button", {name: "완료"}).click();
    assert.equal(await direct.locator('[data-part="point"]').count(), 17);
    await open.click();
    await list.getByRole("button", {name: "자동"}).click();
    await list.getByRole("button", {name: "완료"}).click();
    assert.equal(await direct.locator('[data-part="point"]').count(), 5);
  },
  async mathAutoDots({page, wait, shot}) {
    const {direct} = controls(page),
      h = handles(direct);
    for (const [src, ids] of [
      ["math=mathLimits", "P Q"],
      ["math=mathSpace", "O"],
      ["math=EXP-01", "P Q"],
      ["math=EXP-02", "V1 V2 H1 H2"],
      ["math=SPC-04", "O A B C U D E F"],
      ["figure=2024-JUN-math_geo-Q30-F01", "V H R"],
      ["figure=2025-JUN-math_common-Q13-F01", "A B"],
      ["figure=2026-CSAT-math_common-Q07-F01", "A B"],
      ["figure=2027-SEP-math_calc-Q26-F01", "P Q U V"],
    ]) {
      await page.goto("http://figure.test/?" + src);
      for (const id of ids.split(" ")) await h(id).waitFor();
      await wait(130);
      if (src === "math=EXP-01") {
        const {open, list} = controls(page);
        await open.click();
        await list.getByRole("button", {name: "보조점만 · 2"}).click();
        for (const k of ["O", "U"]) await list.getByRole("button", {name: k + " 선택", exact: true}).waitFor();
        await list.getByRole("button", {name: "완료"}).click();
      }
      await shot("math-auto-" + src.split("=")[1]);
    }
  },
};
