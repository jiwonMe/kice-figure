import assert from "node:assert/strict";
import fs from "node:fs/promises";

const button = (node, name) => node.getByRole("button", {name, exact: true});
const field = (node, name) => node.getByRole("spinbutton", {name: name + " 수치", exact: true});
async function set(node, name, value) {
  const input = field(node, name);
  await input.fill(String(value));
  await input.press("Enter");
}
async function choose(page, name, value) {
  await button(page.locator(".lab-studio"), name).click();
  await page.getByRole("menuitem", {name: value, exact: true}).click();
}
async function download(page, name) {
  const ready = page.waitForEvent("download");
  await choose(page, "실험 결과 내보내기", name);
  const file = await ready;
  return fs.readFile(await file.path());
}

export default {
  async suspensionLab({page, shot, json, wait, pick, drag}) {
    await button(page.locator(".start-drawing"), "노면 응답 실험실").click();
    const dialog = page.locator(".lab-studio");
    const timeline = dialog.getByRole("slider", {name: "재생 위치"});
    const stats = dialog.locator(".lab-summary strong");
    const go = name => button(dialog, name).click();
    await dialog.waitFor();
    await wait();
    await shot("suspension-lab");
    assert.match(await stats.first().innerText(), /4\.291/);
    assert.match(await stats.last().innerText(), /1\.450/);
    await page.keyboard.press("Space");
    await wait(250);
    await go("일시정지");
    assert(+await timeline.getAttribute("aria-valuenow") > 0);
    await go("처음으로");
    assert.equal(+await timeline.getAttribute("aria-valuenow"), 0);
    await pick("재생 속도", "0.25");
    await go("반복 재생");
    assert.equal(await button(dialog, "반복 재생").getAttribute("aria-pressed"), "true");
    await go("최대 가속도 시점");
    assert.equal(+await timeline.getAttribute("aria-valuenow"), 0.754);
    await go("요철 통과 구간 확대");
    await shot("suspension-peak");
    const chart = dialog.getByRole("slider", {name: "차체 가속도 탐색"});
    await drag(chart, 52, 0);
    const time = +await timeline.getAttribute("aria-valuenow");
    assert(time > 1 && time < 3.5);
    await chart.press("ArrowRight");
    assert(Math.abs(+await timeline.getAttribute("aria-valuenow") - time - 0.01) < 1e-5);
    await go("전체 8초 보기");
    const spring = button(dialog, "그림에서 스프링 강성 조절");
    await spring.hover();
    await shot("suspension-handle");
    await drag(spring, 40, 0);
    assert(+await field(dialog, "스프링 강성").inputValue() > 30);
    assert.equal(+await field(dialog, "감쇠비").inputValue(), 0.25);
    await go("실험 실행 취소");
    assert.equal(+await field(dialog, "스프링 강성").inputValue(), 25.51);
    await button(dialog, "그림에서 차체 질량 조절").click();
    await page.waitForSelector('[data-number="mass"]:focus');
    await page.keyboard.press("Escape");
    assert.ok(await dialog.isVisible());
    await set(dialog, "감쇠비", 0.4);
    await set(dialog, "차체 질량", "180*2");
    await set(dialog, "스프링 강성", 30);
    assert.equal(+await field(dialog, "감쇠비").inputValue(), 0.4);
    assert.match(await stats.last().innerText(), /2\.629/);
    const ratio = dialog.getByRole("slider", {name: "감쇠비", exact: true});
    await drag(ratio, 37, 0);
    assert(+await ratio.getAttribute("aria-valuenow") > 0.7);
    await go("실험 실행 취소");
    assert.equal(+await ratio.getAttribute("aria-valuenow"), 0.4);
    await go("실험 다시 실행");
    assert(+await ratio.getAttribute("aria-valuenow") > 0.7);
    await go("현재 차량을 기준으로");
    await pick("차량 설정", "기본형");
    await choose(page, "노면 선택", "두 개의 방지턱");
    await set(dialog, "방지턱 사이 간격", 3.5);
    await go("주파수 응답");
    await dialog.getByRole("slider", {name: "차체 전달률 탐색"}).press("End");
    await shot("suspension-frequency");
    assert.equal((await download(page, "주파수 응답 CSV")).toString().trim().split("\r\n").length, 1002);
    await go("시간 응답");
    await go("최대 가속도 시점");
    assert.equal((await download(page, "시간 응답 CSV")).toString().trim().split("\r\n").length, 8002);
    assert.match((await download(page, "도판 SVG")).toString(), /용수철/);
    const png = await download(page, "도판 PNG");
    assert.equal(png.readUInt32BE(16), 2400);
    await go("도판에 넣기");
    await dialog.waitFor({state: "hidden"});
    await wait();
    await shot("suspension-canvas");
    const doc = await json();
    assert.equal(doc.marks.length, 1);
    const mark = doc.marks[0];
    assert.equal(mark.type, "suspensionLab");
    assert.equal(mark.reference.mass, 360);
    assert.equal(mark.gapM, 3.5);
    assert.equal(mark.road, "double");
    assert(mark.time > 0);
    const quick = page.locator(".lab-quick");
    await button(quick, "캔버스 재생").click();
    await wait(150);
    await button(quick, "캔버스 일시정지").click();
    const still = page.locator("g.kiceSuspensionScene");
    assert.equal(await still.evaluate(el => el.style.opacity), "0");
    assert.deepEqual(await json(), doc);
    await button(quick, "저장된 장면으로").click();
    assert.equal(await still.evaluate(el => el.style.opacity), "");
    await button(quick, "실험실 열기").click();
    assert.equal(+await field(dialog, "방지턱 사이 간격").inputValue(), 3.5);
    await set(dialog, "차속", 0);
    assert.match(await stats.first().innerText(), /0\.000/);
    await choose(page, "도판 구성", "그래프만");
    await go("도판에 적용");
    await dialog.waitFor({state: "hidden"});
    const updated = (await json()).marks[0];
    assert.equal(updated.speed, 0);
    assert.equal(updated.output, "graphs");
    assert.equal(await still.count(), 0);
    await page.keyboard.press("Control+z");
    await wait();
    assert.deepEqual(await json(), doc);
    const box = await still.boundingBox();
    await page.mouse.dblclick(box.x + box.width * 0.33, box.y + box.height * 0.62);
    await dialog.waitFor();
    await go("실험실 닫기");
    await dialog.waitFor({state: "hidden"});
    await wait();
    assert.deepEqual(await json(), doc);
  },
  async suspensionDrawing({page, shot, json, insert, wait}) {
    await insert("노면 응답 실험실");
    const dialog = page.locator(".lab-studio");
    await set(dialog, "감쇠비", 0);
    await button(dialog, "주파수 응답").click();
    assert.match(await dialog.locator(".lab-trace-label strong").first().innerText(), /∞/);
    await page.keyboard.press("Escape");
    await dialog.waitFor({state: "hidden"});
    assert.equal((await json()).marks.length, 0);
    await insert("자동차 옆모습");
    await wait();
    const mark = (await json()).marks[0];
    assert.equal(mark.type, "contourDrawing");
    assert.deepEqual([...new Set(mark.shapes.map(s => s.group))], ["차체", "뒷바퀴", "앞바퀴"]);
    await shot("suspension-drawing");
  },
  async suspensionPhone({page, shot, insert, wait}) {
    await page.setViewportSize({width: 390, height: 844});
    await insert("노면 응답 실험실");
    const dialog = page.locator(".lab-studio");
    await dialog.waitFor();
    await shot("suspension-phone");
    await set(dialog, "감쇠비", 1);
    await button(dialog, "응답 분석").tap();
    await button(dialog, "최대 가속도 시점").tap();
    await wait();
    await shot("suspension-analysis");
    await button(dialog, "그림에서 감쇠비 조절").tap();
    await page.waitForSelector('[data-number="dampingRatio"]:focus');
    await button(dialog, "응답 분석").tap();
    for (const width of [320, 768, 900, 1024, 1280]) {
      await page.setViewportSize({width, height: 720});
      await wait(50);
      const overflow = await dialog.locator(".lab-header,.lab-results,.lab-conditions,.lab-board,.lab-monitor")
        .evaluateAll(els => els.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className));
      assert.deepEqual(overflow, [], "Unexpected horizontal scroll at " + width + "px");
      if (width === 1024) await shot("suspension-compact");
    }
  },
};
