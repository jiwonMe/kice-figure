import assert from "node:assert/strict";
import {handles, position, moved} from "./points.mjs";

function branchUI(page, id, label = "교점") {
  const direct = page.locator(".mc-direct"),
    h = handles(direct);
  const caption = id + " " + label + " 위치 선택";
  const button = direct.getByRole("button", {name: caption, exact: true});
  const form = page.getByRole("dialog", {name: caption, exact: true});
  const item = (name) => form.getByRole("button", {name, exact: true});
  const marker = (i) => direct.getByRole("button", {name: label + " " + i + " 미리보기", exact: true});
  return {direct, h, button, form, item, marker};
}
export default {
  async mathBranchInspector({page, get, wait, shot}) {
    await page.goto("http://figure.test/?math=mathCircle");
    const {h, button, form, item} = branchUI(page, "T", "접점");
    const before = (await get()).dsl;
    await h("T").click();
    await button.waitFor();
    const field = (where) => where.getByRole("button", {name: "T 접점 위치 · 1 / 2", exact: true});
    const panel = page.locator(".mc-inspector");
    await field(panel).click();
    await item("접점 2 · S와 맞바꾸기").click();
    await form.getByText("T와 S의 위치를 맞바꿉니다.").waitFor();
    await shot("math-branch-field");
    await item("취소").click();
    await form.waitFor({state: "hidden"});
    assert.equal((await get()).dsl, before);
    await panel.locator(".mc-primary").click();
    const studio = page.locator(".ms-dialog");
    await handles(studio)("T").waitFor();
    await field(studio).click();
    await item("접점 2 · S와 맞바꾸기").click();
    await form.getByText("T와 S의 위치를 맞바꿉니다.").waitFor();
    await wait(240);
    await shot("math-branch-studio");
    await item("맞바꾸기").click();
    await form.waitFor({state: "hidden"});
    await studio.getByRole("button", {name: "T 접점 위치 · 2 / 2", exact: true}).waitFor();
    await studio.getByRole("button", {name: "적용", exact: true}).click();
    await studio.waitFor({state: "hidden"});
    await wait(360);
    const final = (await get()).dsl;
    assert.match(final, /T: Tangent\(.*index=1\)/);
    assert.match(final, /S: Tangent\(.*index=0\)/);
    await h("T").click();
    await panel.getByRole("button", {name: "T 접점 위치 · 2 / 2", exact: true}).waitFor();
    assert.equal(await panel.getByRole("spinbutton", {name: "교점 순서"}).count(), 0);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(340);
    assert.equal((await get()).dsl, before);
  },
  async mathBranchExam({page, get, wait, shot, drag}) {
    await page.goto("http://figure.test/?figure=2024-JUN-math_common-Q10-F01");
    const {direct, h, button, form, item, marker} = branchUI(page, "P");
    await h("P").waitFor();
    const before = (await get()).dsl;
    const p = await position(h("P")),
      q = await position(h("Q"));
    await h("P").click();
    await button.waitFor();
    assert.equal((await button.innerText()).trim(), "2/3");
    const variable = page.locator(".mc-inspector").getByRole("spinbutton", {name: "변수 가운데 교점 X", exact: true});
    await variable.waitFor();
    const handle = page.locator(".canvas-properties .num-handle > span").filter({hasText: /^가운데 X$/});
    await handle.waitFor();
    assert((await handle.boundingBox()).height <= 25);
    await button.click();
    await marker(1).waitFor();
    await wait(250);
    assert.equal(await direct.locator("[data-branch-pick]").count(), 3);
    const free = await position(marker(1));
    await moved(marker(2), p, 0, 0, 0.7);
    await moved(marker(3), q, 0, 0, 0.7);
    await shot("math-branch-exam");
    await marker(1).click();
    await form.getByText(/연결된 작도를 함께/).waitFor();
    await wait(230);
    await moved(h("P"), free, 0, 0, 1);
    await moved(h("Q"), q, 0, 0, 0.3);
    await shot("math-branch-optional");
    await page.keyboard.press("Escape");
    await form.waitFor({state: "hidden"});
    await moved(h("P"), p, 0, 0, 0.4);
    assert.equal((await get()).dsl, before);
    await h("P").click({button: "right"});
    await page.getByRole("menuitem", {name: /교점 위치 선택/}).click();
    await form.waitFor();
    await item("교점 3 · Q와 맞바꾸기").click();
    await form.getByText("P와 Q의 위치를 맞바꿉니다.").waitFor();
    await wait(240);
    await shot("math-branch-swap");
    await moved(h("P"), q, 0, 0, 0.4);
    await moved(h("Q"), p, 0, 0, 0.4);
    await item("맞바꾸기").click();
    await form.waitFor({state: "hidden"});
    await wait(450);
    const swapped = (await get()).dsl;
    assert.match(swapped, /P: Intersect\(f, Axis\(x\), index=2\)/);
    assert.match(swapped, /Q: Intersect\(f, Axis\(x\), index=1\)/);
    assert.match(swapped, /ann_P: Annotation\(P, .*labelPosition="bottom-right"/);
    assert.match(swapped, /ann_Q: Annotation\(Q, .*labelPosition="bottom-left"/);
    const rest = (source) => source.split("\n").filter((l) => !/^(?:P|Q|ann_P|ann_Q):/.test(l));
    assert.deepEqual(rest(swapped), rest(before));
    await drag(h("P"), 10, 0);
    await wait(430);
    await moved(h("P"), q, 10, 0);
    await moved(h("Q"), p, 0, 0, 0.4);
    const shifted = (await get()).dsl;
    assert.equal(shifted.replace(/^@let: right = .+$/m, "@let: right = 3"), swapped);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(330);
    assert.equal((await get()).dsl, swapped);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(340);
    assert.equal((await get()).dsl, before);
  },
  async mathBranchSolo({page, get, wait, shot}) {
    await page.goto("http://figure.test/?math=mathArea");
    const {h, button, form, item, marker} = branchUI(page, "Q");
    const before = (await get()).dsl;
    await h("Q").click();
    await button.click();
    await marker(1).waitFor();
    const p = await position(marker(1));
    await item("교점 2").focus();
    await page.keyboard.press("ArrowUp");
    await form.getByText("연결된 작도를 함께 조절합니다.").waitFor();
    await wait(230);
    await shot("math-branch-solo");
    await page.keyboard.press("Enter");
    await form.waitFor({state: "hidden"});
    await wait(340);
    const after = (await get()).dsl;
    assert.equal(after, before.replace("Intersect(f, g, index=1)", "Intersect(f, g, index=0)"));
    await moved(h("Q"), p, 0, 0, 1);
    await button.waitFor();
    assert.doesNotMatch(await page.locator(".mc-direct .mc-motion-bar").innerText(), /위치 고정/);
    assert.doesNotMatch((await h("Q").getAttribute("aria-description")) ?? "", /고정된 작도/);
    await shot("math-branch-origin");
    await button.click();
    await item("교점 2").click();
    await item("적용").click();
    await form.waitFor({state: "hidden"});
    await wait(340);
    assert.equal((await get()).dsl, before);
  },
  async mathBranchPhone({page, wait, get, shot}) {
    await page.setViewportSize({width: 360, height: 780});
    await page.goto("http://figure.test/?math=mathCircle");
    const {h, button, form, item, marker} = branchUI(page, "T", "접점");
    await h("T").tap();
    const s = await position(h("S")),
      t = await position(h("T"));
    await button.tap();
    await marker(2).waitFor();
    await wait(220);
    const b = await form.boundingBox();
    assert(b.x >= 0 && b.y >= 0 && b.x + b.width <= 360 && b.y + b.height <= 780, JSON.stringify(b));
    await shot("math-branch-phone");
    for (const i of [1, 2]) {
      const [x, y] = await position(marker(i).locator("b"));
      assert(x < b.x - 3 || x > b.x + b.width + 3 || y < b.y - 3 || y > b.y + b.height + 3, JSON.stringify({x, y, b}));
    }
    await marker(2).tap();
    await form.getByText("T와 S의 위치를 맞바꿉니다.").waitFor();
    await item("맞바꾸기").tap();
    await form.waitFor({state: "hidden"});
    await wait(380);
    await moved(h("T"), s, 0, 0, 1);
    await moved(h("S"), t, 0, 0, 1);
    await page.setViewportSize({width: 1390, height: 935});
    const dsl = (await get()).dsl;
    assert.match(dsl, /T: Tangent\(.*index=1\)/);
    assert.match(dsl, /S: Tangent\(.*index=0\)/);
  },
  async mathBranchGuard({page, get, wait, shot}) {
    await page.goto("http://figure.test/?figure=2023-SEP-math_common-Q12-F01");
    const {h, button, form, item} = branchUI(page, "A");
    const before = (await get()).dsl;
    await h("A").click();
    await button.click();
    await item("교점 1 · B와 맞바꾸기").click();
    await form.getByText(/H.*연결된 점/).waitFor();
    assert(await item("맞바꾸기").isDisabled());
    await wait(170);
    await shot("math-branch-guard");
    await item("취소").click();
    await form.waitFor({state: "hidden"});
    assert.equal((await get()).dsl, before);
  },
};
