import assert from "node:assert/strict";
import {handles, position, moved} from "./points.mjs";
const button = (stage, name) => stage.getByRole("button", {name, exact: true});
const menu = (page, name) => page.getByRole("menuitem", {name, exact: true});
async function start(page, id = "mathCentroid") {
  await page.goto("http://figure.test/?math=" + id);
  const canvas = page.locator(".mc-direct");
  await canvas.waitFor();
  const h = handles(canvas);
  const dialog = page.getByRole("dialog", {name: "다른 점 고정", exact: true});
  const open = button(canvas, "다른 점 고정");
  const edit = button(canvas, "고정할 점 변경");
  const pin = (k) => button(dialog, k + " 제자리에 고정");
  const accept = async (k, tap = false) => {
    const save = button(dialog, k + " 이동에 적용");
    if (tap) await save.tap();
    else await save.click();
    await dialog.waitFor({state: "hidden"});
    await edit.waitFor();
  };
  const held = (id, k) =>
    canvas.locator('[data-hold-target="' + id + '"]:not([data-preview]) [data-held-point="' + k + '"]');
  return {h, canvas, dialog, pin, accept, held, open, edit};
}
export default {
  async mathHoldPair({page, wait, get, shot, drag}) {
    const {h, canvas, dialog, open, accept, held, edit} = await start(page);
    const original = (await get()).dsl;
    await h("M").click();
    await h("G").click({modifiers: ["Shift"]});
    await open.click();
    await dialog.getByText("두 방향으로 이동 가능").waitFor();
    await shot("math-hold-choice");
    await accept("M");
    await held("M", "G").waitFor();
    const [a, b, c, m, g] = await Promise.all(["A", "B", "C", "M", "G"].map((k) => position(h(k))));
    await drag(h("M"), 11, -14);
    await wait(430);
    await moved(h("M"), m, 11, -14);
    await moved(h("G"), g, 0, 0, 0.09);
    await moved(h("A"), a, -22, 28, 2);
    await moved(h("B"), b, 11, -14);
    await moved(h("C"), c, 11, -14);
    await h("M").hover();
    await wait(350);
    await shot("math-hold-midpoint");
    const current = (await get()).dsl;
    assert.match(current, /# hold M: G/);
    assert.match(current, /G: Centroid\(A, B, C\)/);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(520);
    assert.equal((await get()).dsl, original.replace("M: MidPoint(B, C)", "# hold M: G\nM: MidPoint(B, C)"));
    await h("M").click();
    await edit.click();
    await button(dialog, "고정 해제").click();
    await edit.waitFor({state: "hidden"});
    await wait(280);
    assert.equal((await get()).dsl, original);
    assert.equal(await canvas.locator("[data-held-point]").count(), 0);
  },
  async mathHoldReach({page, wait, shot, get}) {
    const {h, canvas, dialog, pin, accept, held} = await start(page, "mathTriangle");
    await h("H").click({button: "right"});
    await menu(page, "다른 점 고정").click();
    await pin("B").click();
    await pin("C").click();
    await dialog.getByText("한 방향으로 이동 가능").waitFor();
    await shot("math-hold-foot");
    await accept("H");
    await held("H", "B").waitFor();
    await canvas.locator('[data-motion-locus="held"]').waitFor();
    const [b, c, pt] = await Promise.all(["B", "C", "H"].map((k) => position(h(k))));
    await button(canvas, "H 좌표로 이동").click();
    const entry = page.getByRole("dialog", {name: "H 위치 입력"});
    const field = entry.getByLabel("H 목표 X");
    await field.fill("1/5");
    await field.press("Enter");
    await entry.waitFor({state: "hidden"});
    await wait(450);
    assert((await position(h("H")))[0] > pt[0] + 20);
    await moved(h("B"), b, 0, 0, 0.1);
    await moved(h("C"), c, 0, 0, 0.1);
    assert.match((await get()).dsl, /A: FreePoint\(0\.2, 4\.3\)/);
  },
  async mathHoldBlocked({page, get, wait, shot}) {
    const {h, canvas, open, accept, held, dialog, pin} = await start(page);
    const original = (await get()).dsl;
    await h("M").click();
    await open.click();
    await pin("A").click();
    await pin("G").click();
    await dialog.getByText(/이 조합에서는/).waitFor();
    assert(await button(dialog, "M 이동에 적용").isDisabled());
    await shot("math-hold-blocked");
    await page.keyboard.press("Escape");
    await dialog.waitFor({state: "hidden"});
    assert.equal((await get()).dsl, original);
    await h("G").click();
    await h("M").click({modifiers: ["Control"]});
    await page.keyboard.press("Shift+F10");
    await menu(page, "다른 점 고정").click();
    await button(dialog, "M 옮기기").click();
    assert.equal(await pin("G").getAttribute("aria-pressed"), "true");
    await accept("M");
    await held("M", "G").waitFor();
    const p = await position(h("G"));
    await page.keyboard.press("Shift+ArrowRight");
    await wait(430);
    await moved(h("G"), p, 0, 0, 0.12);
    assert.equal(await canvas.locator(".mc-point-value").count(), 0);
  },
  async mathHoldArc({page, shot, drag, wait, get}) {
    const {h, canvas, open, accept, held, pin, dialog} = await start(page, "mathCircle");
    await h("T").click();
    await open.click();
    await pin("O").click();
    await pin("S").click();
    await dialog.getByText("한 방향으로 이동 가능").waitFor();
    await accept("T");
    await held("T", "S").waitFor();
    await h("T").hover();
    await canvas.locator('[data-motion-locus="held"]').waitFor();
    const [o, s, t] = await Promise.all(["O", "S", "T"].map((k) => position(h(k))));
    await shot("math-hold-arc");
    await drag(h("T"), 25, -12);
    await wait(510);
    await moved(h("S"), s, 0, 0, 0.1);
    await moved(h("O"), o, 0, 0, 0.1);
    assert((await position(h("T")))[0] > t[0] + 9);
    assert.match((await get()).dsl, /# hold T: O, S/);
  },
  async mathHoldStudio({page, shot, wait, drag}) {
    await start(page);
    await page.locator(".mc-inspector .mc-primary").click();
    const studio = page.locator(".ms-dialog"),
      h = handles(studio);
    await h("G").click();
    await button(studio, "다른 점 고정").click();
    const panel = page.getByRole("dialog", {name: "다른 점 고정", exact: true});
    await button(panel, "M 제자리에 고정").click();
    await button(panel, "G 이동에 적용").click();
    await studio.locator('[data-held-point="M"]').waitFor();
    const m = await position(h("M")),
      g = await position(h("G"));
    await drag(h("G"), 12, 17);
    await wait(430);
    await moved(h("M"), m, 0, 0, 0.2);
    await moved(h("G"), g, 12, 17, 2);
    await studio.locator(".mc-held-summary").click();
    await panel.getByText("두 방향으로 이동 가능").waitFor();
    await shot("math-hold-studio");
  },
  async mathHoldPhone({page, shot, wait}) {
    await page.setViewportSize({width: 390, height: 844});
    const {h, open, dialog, pin, held, accept} = await start(page);
    await h("M").tap();
    await open.tap();
    await pin("G").tap();
    await dialog.getByText("두 방향으로 이동 가능").waitFor();
    await wait(210);
    const box = await dialog.boundingBox();
    assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844);
    await shot("math-hold-phone");
    await accept("M", true);
    await held("M", "G").waitFor();
    await shot("math-hold-phone-result");
  },
};
