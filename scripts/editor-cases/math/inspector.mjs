import assert from "node:assert/strict";

async function studio(page, scene = "math=mathTriangle") {
  await page.goto("http://figure.test/?" + scene);
  const dialog = page.locator(".ms-dialog");
  const edit = page.locator(".mc-inspector .mc-primary");
  if (page.viewportSize().width < 600 && !(await edit.isVisible()))
    await page.getByRole("button", {name: "속성 패널", exact: true}).click();
  await edit.click();
  await dialog.locator(".mc-surface").waitFor();
  const panel = dialog.getByRole("complementary", {name: "작도 속성"});
  const button = (name, area = panel) => area.getByRole("button", {name, exact: true});
  const field = (name) => panel.getByRole("spinbutton", {name, exact: true});
  const row = (id) =>
    panel
      .locator(".ms-elements button")
      .filter({has: page.getByText(id, {exact: true})})
      .first();
  const point = (id) => dialog.locator('[data-mid="' + id + '"][data-part=point]');
  const title = panel.locator(".ms-identity b");
  return {dialog, panel, button, field, row, point, title};
}
const focus = (el) => el.evaluate((node) => node === document.activeElement);
const write = async (input, value) => {
  await input.fill(value);
  await input.press("Enter");
};
const closeTo = (a, b) => assert(Math.abs(a - b) < 1, [a, b].join(" / "));
const checkPanel = async (panel) => {
  const clipped = await panel.evaluate((root) => {
    const rect = root.getBoundingClientRect();
    return [...root.querySelectorAll("button,input,[role=slider],.numeric-field,.fields")].flatMap((el) => {
      const b = el.getBoundingClientRect();
      return !b.width || (b.left >= rect.left - 1 && b.right <= rect.right + 1)
        ? []
        : [(el.getAttribute("aria-label") || el.className) + " " + Math.round(b.left) + "…" + Math.round(b.right)];
    });
  });
  assert.deepEqual(clipped, []);
};
const begin = async (page, el, dx) => {
  await el.scrollIntoViewIfNeeded();
  const b = await el.boundingBox();
  const x = b.x + b.width * 0.5,
    y = b.y + b.height * 0.5;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, {steps: 6});
};
export default {
  async mathPanelFind({page, wait, shot}) {
    const {dialog, panel, button, field} = await studio(page, "math=mathAxes");
    await button("모든 섹션 접기").click();
    assert.equal(await panel.locator("[data-section-trigger][aria-expanded=true]").count(), 0);
    await page.keyboard.press("Control+Shift+f");
    const query = panel.getByLabel("속성 검색", {exact: true});
    await query.fill("ㅅㅅㅈㅍ");
    await shot("math-panel-finder");
    await query.press("Enter");
    await wait();
    const engine = panel.getByRole("combobox", {name: "수식 조판"});
    assert(await focus(engine));
    await button("속성 찾기").click();
    await query.fill("인쇄 폭");
    await query.press("Enter");
    const mm = field("인쇄 폭 mm");
    await wait();
    assert(await focus(mm));
    await write(mm, "265/4");
    await wait(320);
    assert.equal(await mm.inputValue(), "66.25");
    await mm.fill("47");
    await mm.press("Escape");
    await wait();
    assert.equal(await mm.inputValue(), "66.25");
    await panel.locator(".ms-scroll").evaluate((el) => (el.scrollTop = el.scrollHeight));
    const top = await panel.locator(".ms-scroll").evaluate((el) => el.scrollTop);
    await button("원문").click();
    const src = dialog.getByLabel("KICEDraw 원문");
    assert.match(await src.inputValue(), /@printWidthMm: 66\.25/);
    await button("디자인").click();
    await wait();
    assert.equal(await panel.locator(".ms-scroll").evaluate((el) => el.scrollTop), top);
    assert.equal(await button("요소").getAttribute("aria-expanded"), "false");
    await button("속성 찾기").click();
    await query.fill("각도");
    await query.press("Escape");
    assert(await panel.isVisible());
    assert(await focus(button("속성 찾기")));
    await checkPanel(panel);
  },
  async mathPanelList({page, wait, shot}) {
    const {dialog, panel, button, row, title} = await studio(page);
    await page.keyboard.press("Control+f");
    const search = panel.getByLabel("요소 검색", {exact: true});
    await search.fill("ㅅㅂ");
    assert.equal(await panel.locator(".ms-elements button").count(), 4);
    await search.press("Enter");
    assert.equal(await title.textContent(), "AB");
    await row("CA").click({modifiers: ["Control"]});
    assert.equal(await title.textContent(), "2개 선택");
    await button("점선").click();
    await wait(300);
    assert.equal(await button("점선").getAttribute("aria-pressed"), "true");
    await button("원문").click();
    const src = dialog.getByLabel("KICEDraw 원문");
    for (const key of ["CA", "AB"])
      assert.match(
        (await src.inputValue()).split("\n").find((a) => a.includes("Annotation(" + key + ",")),
        /lineDash=\[4,3\]/,
      );
    await button("디자인").click();
    await row("B").click();
    await row("C").click({modifiers: ["Shift"]});
    await row("C").click({button: "right"});
    await button("중점 만들기", dialog).click();
    await row("M").waitFor();
    await row("M").dblclick();
    await src.waitFor();
    assert.match(await src.evaluate((el) => el.value.slice(el.selectionStart, el.selectionEnd)), /M: MidPoint/);
    await button("디자인").click();
    await page.keyboard.press("Control+f");
    await search.fill("점");
    await search.press("ArrowDown");
    await wait();
    await shot("math-panel-list");
    await search.press("Escape");
    await search.waitFor({state: "hidden"});
    await checkPanel(panel);
  },
  async mathPanelNumber({page, wait, shot}) {
    const {dialog, panel, button, field, row, point} = await studio(page);
    await row("A").click();
    const x = field("점 X");
    const origin = await x.inputValue();
    const at = async () => (await point("A").boundingBox()).x;
    const before = await at();
    const scrub = panel.locator('.numeric-field[data-property-name="점 X"] .num-handle');
    await begin(page, scrub, 16);
    await wait(260);
    assert((await at()) > before + 10);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await wait();
    closeTo(await at(), before);
    assert(await button("작도 실행 취소", dialog).isDisabled());
    await begin(page, scrub, 17);
    await wait(740);
    await page.mouse.move((await scrub.boundingBox()).x + 47, (await scrub.boundingBox()).y + 13);
    await wait();
    await page.mouse.up();
    await wait(350);
    assert.notEqual(await x.inputValue(), origin);
    await button("작도 실행 취소", dialog).click();
    await wait();
    closeTo(await at(), before);
    assert.equal(await x.inputValue(), origin);
    assert(await button("작도 실행 취소", dialog).isDisabled());
    await button("라벨 오른쪽 아래").click();
    await wait(250);
    assert.equal(await button("라벨 오른쪽 아래").getAttribute("aria-pressed"), "true");
    await write(field("글자 크기 pt"), "7+3");
    await wait(260);
    closeTo(+(await field("글자 크기 pt").inputValue()), 10);
    await checkPanel(panel);
    await shot("math-panel-point");
  },
  async mathPanelVars({page, wait, shot}) {
    const {dialog, panel, button, field, point} = await studio(page, "figure=2028-SAMPLE-math_sample-Q17-F01");
    const slider = panel.getByRole("slider", {name: "a 슬라이더"});
    const b = await slider.boundingBox(),
      v = await field("a").inputValue(),
      p = async () => (await point("P").boundingBox()).x;
    const base = await p();
    await begin(page, slider, -b.width * 0.25);
    await wait(250);
    assert(Math.abs((await p()) - base) > 2);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await wait();
    assert.equal(await field("a").inputValue(), v);
    closeTo(await p(), base);
    assert(await button("작도 실행 취소", dialog).isDisabled());
    await write(field("a"), "1.875");
    await wait(300);
    assert.equal(await field("a").inputValue(), "1.875");
    closeTo((await slider.boundingBox()).width, b.width);
    await button("a 초기화").click();
    await wait(330);
    assert.equal(await field("a").inputValue(), v);
    closeTo(await p(), base);
    await shot("math-panel-vars");
    await checkPanel(panel);
  },
  async mathPanelPhone({page, wait, shot}) {
    await page.setViewportSize({width: 390, height: 844});
    const {dialog, panel, button, row, title} = await studio(page);
    await button("작도 속성 패널", dialog).click();
    await row("B").click();
    assert.equal(await title.textContent(), "B");
    await shot("math-panel-phone");
    for (const [width, height] of [
      [390, 844],
      [320, 660],
      [844, 390],
      [928, 655],
      [1360, 768],
    ]) {
      await page.setViewportSize({width, height});
      await wait();
      await checkPanel(panel);
      assert(await panel.isVisible());
      if (width === 844) await shot("math-panel-landscape");
    }
    await page.setViewportSize({width: 390, height: 844});
    await button("작도 패널 닫기").click();
    await panel.waitFor({state: "hidden"});
    await page.keyboard.press("Control+Shift+f");
    await panel.getByLabel("속성 검색", {exact: true}).fill("라벨");
    await page.keyboard.press("Escape");
    assert.equal(await title.textContent(), "B");
    await button("작도 패널 닫기").click();
  },
};
