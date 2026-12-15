import assert from "node:assert/strict";
import {readChoices, selectChoice} from "./select.mjs";
function props(page) {
  const bar = page.locator(".canvas-properties");
  const numeric = (name) => bar.getByRole("spinbutton", {name: "캔버스 " + name, exact: true});
  const ctrl = (name) => bar.getByRole("button", {name, exact: true});
  const change = async (name, value) => {
    const input = numeric(name);
    const b = await input.boundingBox();
    assert(b, name);
    await page.mouse.click(b.x + 9, b.y + 10);
    assert(await input.evaluate((el) => document.activeElement === el), name);
    await page.keyboard.insertText(value);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(250);
  };
  return {bar, ctrl, change, numeric};
}
export default {
  async inspectorDials({page, insert, wait, shot, drag, get}) {
    await insert("문구 회전판");
    const panel = page.locator(".right");
    const input = (name) => panel.getByRole("spinbutton", {name, exact: true});
    const knob = input("원판 각도").locator("..").locator(".angle-surface");
    await knob.scrollIntoViewIfNeeded();
    await page.keyboard.down("Shift");
    await drag(knob, 26, -9);
    await page.keyboard.up("Shift");
    assert.equal((await get()).angle, 75);
    await page.keyboard.press("Control+z");
    await wait();
    assert.equal((await get()).angle, -90);
    const at = await knob.boundingBox();
    const x = at.x + at.width / 2, y = at.y + at.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 5, y - 20, {steps: 5});
    await wait();
    assert.notEqual(Number(await input("원판 각도").inputValue()), -90);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await wait();
    assert.equal((await get()).angle, -90);
    await input("원판 각도").fill("45 + 15");
    await input("원판 각도").press("Enter");
    await wait();
    assert.equal((await get()).angle, 60);
    const toggle = panel.getByRole("group", {name: "화살표", exact: true}).locator(".dialkit-labeled-control-label");
    await toggle.click();
    await wait();
    assert.equal((await get()).showPointer, false);
    await toggle.click();
    await wait();
    assert.equal((await get()).showPointer, true);
    const pad = panel.locator(".coordinate-pad .dialkit-pad-surface");
    const label = async () => (await get()).slices[0];
    await pad.scrollIntoViewIfNeeded();
    const box = await panel.locator(".coordinate-pad").boundingBox();
    const square = await pad.boundingBox();
    assert.equal(square.width, square.height);
    assert(square.y >= box.y && square.y + square.height <= box.y + box.height);
    assert(square.x + square.width <= box.x + box.width);
    assert.equal(await panel.locator(".dialkit-pad-fields input:visible").count(), 0);
    await page.keyboard.down("Shift");
    await drag(pad, 20, 6);
    await page.keyboard.up("Shift");
    assert((await label()).dx > 50);
    assert.equal((await label()).dy, 0);
    await page.keyboard.press("Control+z");
    await wait();
    assert.equal((await label()).dx ?? 0, 0);
    await pad.press("Shift+ArrowDown");
    await wait();
    assert.equal((await label()).dy, 1);
    await pad.press("Home");
    await wait();
    assert.equal((await label()).dy, 0);
    await drag(pad, 9, 10);
    assert((await label()).dy > 0 && (await label()).dx > 0);
    await shot("inspector-pad");
    const section = (name) => panel.getByRole("button", {name, exact: true});
    const dial = section("원판과 화살표");
    const placement = section("문구 배치");
    await dial.click({modifiers: ["Alt"]});
    assert.equal(await placement.getAttribute("aria-expanded"), "false");
    await dial.press("ArrowRight");
    assert.equal(await dial.getAttribute("aria-expanded"), "true");
    assert.equal(await placement.getAttribute("aria-expanded"), "false");
    await dial.press("ArrowLeft");
    await dial.click({modifiers: ["Alt"]});
    assert.equal(await placement.getAttribute("aria-expanded"), "true");
    assert.equal(Number(await input("원판 각도").inputValue()), 60);
  },
  async inspectorStepper({page, wait, shot}) {
    await page.getByRole("button", {name: "도형 도구", exact: true}).click();
    await page.getByRole("menuitem", {name: /다각형/}).click();
    const panel = page.locator(".right");
    const sides = panel.getByRole("spinbutton", {name: "꼭짓점 수", exact: true});
    const button = (direction) => panel.getByRole("button", {name: "꼭짓점 수 " + direction});
    const count = Number(await sides.inputValue());
    await button("늘리기").click({modifiers:["Shift"]});
    assert.equal(Number(await sides.inputValue()), count + 10);
    await button("줄이기").click();
    assert.equal(Number(await sides.inputValue()), count + 9);
    await sides.fill("3");
    await sides.press("Enter");
    await wait();
    assert(await button("줄이기").isDisabled());
    assert((await sides.boundingBox()).width >= 36);
    await shot("inspector-stepper");
  },
  async gripHelp({page, insert, wait, shot}) {
    const help = page.locator(".grip-hint");
    const over = async (target, match) => {
      await target.hover();
      await wait(575);
      await help.waitFor();
      assert.match(await help.innerText(), match);
      const rect = await help.boundingBox(),
        viewport = page.viewportSize();
      assert(
        rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= viewport.width && rect.y + rect.height <= viewport.height,
      );
      assert.equal(await help.evaluate((e) => getComputedStyle(e).pointerEvents), "none");
      assert.equal(await help.evaluate((e) => getComputedStyle(e).opacity), "1");
    };
    await insert("진자와 원호 운동");
    const se = page.locator("[data-resize-selection='3'] .resize-target");
    await over(se, /레이어 오른쪽 아래 크기/);
    assert((await help.locator("kbd").count()) >= 2);
    await shot("figma-corner-help");
    await page.mouse.down();
    assert.equal(await help.count(), 0);
    await page.mouse.up();
    await over(page.locator(".object-grips .track-grip .handle-target").first(), /\d/);
    await shot("figma-handle-help");
    await page.mouse.move(1, 1);
    await help.waitFor({state: "hidden"});
    await page.goto("http://figure.test/?math=mathTriangle");
    await over(page.locator(".mc-direct [data-mid=A][data-part=point]"), /점 이동/);
    await page.locator(".mc-direct [data-mid=A][data-part=point]").click();
    await over(page.locator(".mc-direct [data-part=labelSize]").first(), /글자 크기/);
    await shot("figma-label-help");
  },
  async canvasMeasure({page, insert, last, wait, shot}) {
    await insert("진자와 원호 운동");
    const trigger = page.getByRole("button", {name: "레이어 위치와 크기 편집"});
    const panel = page.getByRole("dialog", {name: "위치와 크기 수치 편집"});
    const w = panel.getByRole("spinbutton", {name: "너비", exact: true});
    const before = await last();
    await trigger.click();
    await w.waitFor();
    assert(await w.evaluate((e) => document.activeElement === e));
    await shot("figma-size-values");
    const initial = Number(await w.inputValue());
    assert(initial > 200);
    await w.fill("240+30");
    await w.press("Enter");
    await wait(360);
    assert(await panel.isVisible());
    const cur = await last();
    assert(Math.abs(cur.length / before.length - 270 / initial) < 0.01);
    await trigger.click();
    await panel.getByRole("button", {name: "크기 기준 · 가운데", exact: true}).click();
    await panel.getByRole("button", {name: "50%", exact: true}).click();
    await wait(300);
    const display = await w.inputValue();
    await w.fill("1000");
    await w.press("Escape");
    await wait();
    assert.equal(await w.inputValue(), display);
    await page.keyboard.press("Escape");
    await panel.waitFor({state: "hidden"});
    const half = await last();
    assert(Math.abs(half.length * 2 - cur.length) < 0.01);
    assert(half.y > cur.y);
    await trigger.focus();
    await page.keyboard.press("Enter");
    await w.waitFor();
    await page.mouse.click(500, 205);
    await panel.waitFor({state: "hidden"});
    await page.keyboard.press("Control+z");
    await wait();
    assert.deepEqual(await last(), cur);
  },
  async directCorners({page, insert, last, wait, shot}) {
    await insert("진자와 원호 운동");
    const frame = page.locator(".gizmo .direct-frame");
    const grip = frame.locator("[data-resize-selection='3'] .resize-target");
    await grip.waitFor();
    assert.equal(await frame.locator(".frame-corner").count(), 4);
    const glyph = frame.locator(".frame-corner").first();
    assert.equal((await glyph.boundingBox()).width, 8); // 7px fill plus 1px outline
    assert((await grip.boundingBox()).width >= 16);
    assert.equal(await glyph.evaluate((e) => getComputedStyle(e).stroke), "rgb(13, 153, 255)");
    const q = await grip.boundingBox();
    const start = await last(),
      measure = () => frame.locator(".frame-stroke").boundingBox();
    const a = await measure();
    await page.mouse.move(q.x + q.width / 2, q.y + q.height / 2);
    await page.keyboard.down("Alt");
    await page.mouse.down();
    await page.mouse.move(q.x + 36, q.y + 32, {steps: 5});
    await frame.locator(".grip-badge").getByText(/%/).waitFor();
    const draft = await measure();
    assert(draft.width > a.width + 35);
    assert(Math.abs(a.x + a.width / 2 - draft.x - draft.width / 2) < 0.5);
    assert(Math.abs(a.y + a.height / 2 - draft.y - draft.height / 2) < 0.5);
    await shot("figma-direct-resize");
    await page.mouse.up();
    await page.keyboard.up("Alt");
    await wait(310);
    const end = await last();
    assert(end.length > start.length);
    assert.equal(await frame.getAttribute("data-preview"), null);
    assert((await page.locator(".gizmo .diagram-grip").count()) >= 3);
    await page.keyboard.press("Control+z");
    await wait(250);
    assert.deepEqual(await last(), start);
    await frame.locator("[data-resize-selection='3']").focus();
    await page.keyboard.press("Shift+ArrowRight");
    await wait(300);
    assert((await last()).length > start.length);
  },
  async canvasQuick({page, insert, shot, wait, last, drag}) {
    const {bar, ctrl, change, numeric} = props(page);
    await insert("진자와 원호 운동");
    await numeric("실 길이").waitFor();
    const before = await last();
    await shot("canvas-quick");
    const grip = ctrl("바로 조절 막대 이동");
    const initial = await bar.boundingBox();
    await drag(grip, -63, 47);
    await wait();
    const moved = await bar.boundingBox();
    assert(Math.hypot(moved.x - initial.x, moved.y - initial.y) > 40);
    await grip.dblclick();
    await wait();
    const reset = await bar.boundingBox();
    assert(Math.hypot(reset.x - initial.x, reset.y - initial.y) < 2);
    await change("실 길이", "60+43");
    assert.equal((await last()).length, 103);
    assert.equal(
      await page.locator(".right").getByRole("spinbutton", {name: "실 길이", exact: true}).inputValue(),
      "103",
    );
    await page.keyboard.press("Control+z");
    await wait();
    assert.equal((await last()).length, before.length);
    await drag(bar.locator('.numeric-field[data-chip="추 반지름"] .num-handle'), 30, 0);
    const after = await last();
    assert(Math.abs(after.radius - before.radius - 3) < 0.01);
    await ctrl("캔버스 속성 더 보기").click();
    const panel = page.locator(".canvas-property-panel");
    await panel.getByLabel("캔버스 속성 검색").fill("글자");
    await panel.getByRole("button", {name: "글자 크기 고정", exact: true}).first().click();
    await shot("canvas-quick-pin");
    await page.keyboard.press("Escape");
    await wait();
    await change("글자 크기", "18");
    assert.equal((await last()).fontSize, 18);
    await page.getByRole("button", {name: "속성 패널", exact: true}).click();
    await wait();
    assert.equal(await page.locator(".right").isVisible(), false);
    await change("실 길이", "126");
    await page.getByRole("button", {name: "속성 패널", exact: true}).click();
    await wait();
    assert.equal((await last()).length, 126);
    const line = page
      .locator(".right .num-handle")
      .filter({hasText: /^선 굵기/})
      .first();
    await line.click({button: "right"});
    await wait();
    assert(await numeric("선 굵기").isVisible());
    await change("선 굵기", "1.55");
    assert.equal((await last()).strokeWidth, 1.55);
    await ctrl("바로 조절 접기").click();
    assert.equal(await bar.getByRole("spinbutton").count(), 0);
    await ctrl("바로 조절 펼치기").click();
    assert(await numeric("실 길이").isVisible());
  },
  async canvasTileQuick({page, insert, shot, wait, last}) {
    await insert("타일 배치");
    const part = (n) => page.locator('[data-gizmo=kitGrip][aria-label="타일 ' + n + '"]');
    await part(2).click();
    await part(3).click({modifiers: ["Shift"]});
    const {ctrl} = props(page);
    await ctrl("선택 채우기 검정").click();
    await wait();
    const q = await last();
    assert.equal(q.items[1].shade, "ink");
    assert.equal(q.items[2].shade, "ink");
    assert.equal(q.items[3].shade, "pale");
    await shot("canvas-tile-quick");
  },
  async canvasMapQuick({page, insert, shot, last, wait}) {
    const {change, ctrl, bar, numeric} = props(page);
    await insert("worldMap");
    await bar.waitFor();
    await shot("canvas-map");
    await change("중심 경도", "-60");
    assert.equal((await last()).centralMeridian, -60);
    await ctrl("캔버스 속성 더 보기").click();
    const panel = page.locator(".canvas-property-panel");
    await panel.getByRole("button", {name: "도법 고정", exact: true}).click();
    await page.keyboard.press("Escape");
    await wait();
    const pick = bar.getByLabel("캔버스 도법", {exact: true});
    const second = (await readChoices(pick))[1].value;
    await selectChoice(pick, second);
    await wait(280);
    assert.equal(await pick.getAttribute("data-value"), second);
    await shot("canvas-map-projection");
    assert(await numeric("중심 경도").isVisible());
  },
  async canvasQuickPhone({page, insert, shot, last, wait}) {
    await page.setViewportSize({width: 390, height: 844});
    await insert("공 주머니");
    const {bar, ctrl, change, numeric} = props(page);
    await ctrl("바로 조절 펼치기").click();
    await wait(200);
    const b = await bar.boundingBox();
    assert(b.x >= 0 && b.x + b.width <= 390);
    await shot("canvas-quick-phone");
    assert(await numeric("전체 개수").isVisible());
    await change("전체 개수", "6");
    assert.equal(await page.locator('[data-gizmo="kitGrip"][aria-label^="공 "] .kit-outline').count(), 6);
    await page.getByRole("button", {name: "속성 패널", exact: true}).click();
    await wait();
    assert.equal((await last()).items.length, 6);
  },
};
