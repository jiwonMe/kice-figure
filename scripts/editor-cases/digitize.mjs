import assert from "node:assert/strict";
const source = "http://figure.test/?recreate=2023-CSAT-chem2-Q03-F01";
async function studio(page, mobile = false) {
  if (mobile) await page.setViewportSize({width: 390, height: 844});
  await page.goto(source);
  await page.locator(".reference-image img").waitFor();
  const launch = page.getByRole("button", {name: "그래프 따기", exact: true});
  if (mobile) await launch.tap();
  else await launch.click();
  const dialog = page.getByRole("dialog", {name: "그래프 따기"});
  const paper = dialog.locator(".trace-paper");
  await paper.waitFor();
  await page.waitForTimeout(260);
  const button = (name) => dialog.getByRole("button", {name, exact: true});
  const at = async (x, y) => {
    const b = await paper.boundingBox();
    return [b.x + (b.width * x) / 267, b.y + (b.height * y) / 213];
  };
  const pick = async (x, y) => {
    const [u, v] = await at(x, y);
    if (mobile) await page.touchscreen.tap(u, v);
    else await page.mouse.click(u, v);
  };
  return {dialog, paper, button, pick, at};
}
export default {
  async traceGraph({page, get, json, shot, wait}) {
    const {dialog, paper, button, pick} = await studio(page);
    await shot("trace-start");
    await pick(48, 146);
    await pick(235, 106);
    const rows = dialog.locator(".trace-result");
    await rows.first().waitFor();
    assert((await paper.locator("[data-node]").count()) < 14);
    await button("곡선 1 점선").click();
    await page.keyboard.press("Control+z");
    assert.equal(await button("곡선 1 점선").getAttribute("aria-pressed"), "false");
    await page.keyboard.press("Control+Shift+z");
    assert.equal(await button("곡선 1 점선").getAttribute("aria-pressed"), "true");
    await button("축 맞춤").click();
    await button("왼쪽 위 모서리").focus();
    await page.keyboard.press("ArrowRight");
    await button("축 다시 찾기").click();
    await button("점").click();
    await pick(141, 36);
    await pick(187, 107);
    assert.equal(await rows.count(), 2);
    const max = dialog.getByRole("textbox", {name: "X 최댓값"});
    await max.fill("-1");
    assert(await button("그래프 추가").isDisabled());
    await max.fill("20");
    await dialog.getByRole("textbox", {name: "Y 최솟값"}).fill("−50");
    await shot("trace-series");
    await button("그래프 추가").click();
    await dialog.waitFor({state: "hidden"});
    const m = await get();
    assert.equal(m.type, "signalPlot");
    assert.equal(m.series.length, 2);
    assert(m.series[0].dash);
    assert(m.series[0].knots.some((p) => p.out && p.in));
    assert.equal(m.series[1].markersOnly, true);
    assert.equal(m.series[1].knots.length, 2);
    assert.equal(m.xAxis.max, 20);
    assert.equal(m.yAxis.min, -50);
    assert(Math.abs(m.x - 42) < 1);
    assert(Math.abs(m.y - (-50 * m.yAxis.unit + 171.8)) < 1);
    assert(!JSON.stringify(m).includes("png"));
    await shot("trace-result");
    await page.keyboard.press("Control+z");
    await wait(270);
    assert.deepEqual((await json()).marks, []);
  },
  async tracePhone({page, json, shot, wait}) {
    const {dialog, button, pick} = await studio(page, true);
    await button("경유점 계속 추가").tap();
    await pick(48, 146);
    await pick(141, 36);
    await button("선 완성").waitFor();
    await pick(235, 106);
    await button("선 완성").tap();
    await shot("trace-mobile");
    const b = await dialog.boundingBox();
    assert(b.x >= 0 && b.y >= 0 && b.x + b.width <= 391 && b.y + b.height <= 845);
    assert(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    await button("그래프 추가").tap();
    await dialog.waitFor({state: "hidden"});
    await wait(220);
    await shot("trace-mobile-result");
    await page.setViewportSize({width: 1390, height: 935});
    await wait(220);
    assert.equal((await json()).marks[0].series.length, 1);
  },
};
