import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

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
  async mathToolMenu({page, wait, shot}) {
    const {dialog, button, row, title} = await studio(page);
    const lookup = dialog.getByRole("combobox", {name: "작도 도구 검색"});
    await page.keyboard.press("/");
    await lookup.fill("ㅅㅅㅇㅂ");
    const item = (key) => dialog.locator('.ms-tool-menu [data-mtool="' + key + '"]');
    await item("foot").waitFor();
    await lookup.press("Enter");
    await lookup.waitFor({state: "hidden"});
    assert.equal(await dialog.locator("nav [data-mtool=foot]").getAttribute("aria-pressed"), "true");
    await page.keyboard.press("Escape");
    await row("A").click();
    await row("B").click({modifiers: ["Shift"]});
    await button("선택으로 작도").click();
    await item("midpoint").waitFor();
    assert.equal(await item("intersect").count(), 0);
    await shot("math-tool-choices");
    await lookup.fill("중점");
    await lookup.press("Enter");
    await row("M").waitFor();
    assert.equal(await title.innerText(), "M");
    await button("작도 실행 취소", dialog).click();
    await row("M").waitFor({state: "hidden"});
    await page.keyboard.press("Control+k");
    await lookup.fill("circle");
    await item("circle").waitFor();
    await wait();
    await shot("math-tool-query");
    await lookup.press("Shift+Enter");
    await wait(300);
    await button("원문").click();
    const dsl = await dialog.getByLabel("KICEDraw 원문").inputValue();
    assert.match(dsl, /Circle\(.*center=A, through=B/);
    assert.doesNotMatch(dsl, /MidPoint/);
    await button("디자인").click();
    await button("점 도구 더 보기", dialog).click();
    await lookup.press("Escape");
    await lookup.waitFor({state: "hidden"});
    assert(await dialog.isVisible());
    await button("도구 찾기", dialog).click();
    await lookup.fill("zz-no-tool");
    await lookup.press("Enter");
    assert(await lookup.isVisible());
    await lookup.fill("함수");
    await lookup.press("Enter");
    await dialog.getByLabel("함수식", {exact: true}).waitFor();
  },
  async mathPanelAids({page, wait, shot}) {
    const {dialog, panel, button, row} = await studio(page);
    const bar = dialog.getByRole("group", {name: "작도 보조 도구"});
    const option = (name) => panel.getByRole("switch", {name, exact: true});
    const toggle = (name) => button(name, bar);
    const check = async (name, on) => {
      assert.equal(await toggle(name).getAttribute("aria-pressed"), String(on));
      assert.equal(await option(name).getAttribute("aria-checked"), String(on));
    };
    await panel.locator("[data-section-trigger]").filter({hasText: "작도 보조"}).click();
    await check("작도 격자", false);
    await toggle("격자에 맞추기").click();
    await check("작도 격자", true);
    await check("격자에 맞추기", true);
    const grid = dialog.locator(".mc-surface pattern").first();
    const spacing = await grid.getAttribute("width");
    await option("격자에 맞추기").click();
    await check("격자에 맞추기", false);
    await check("작도 격자", true);
    assert.equal(await grid.getAttribute("width"), spacing);
    await toggle("새 점 이름 표시").click();
    await check("새 점 이름 표시", false);
    await option("연속 작도").click();
    await check("연속 작도", true);
    await shot("math-panel-aids");
    await option("격자에 맞추기").click();
    await option("작도 격자").click();
    await check("격자에 맞추기", false);
    await grid.waitFor({state: "detached"});
    await row("A").click();
    await row("B").click({modifiers: ["Control"]});
    await button("도구 찾기", dialog).click();
    await dialog.getByRole("combobox", {name: "작도 도구 검색"}).fill("중점");
    await dialog.getByRole("menuitem", {name: "선택으로 중점 만들기"}).click();
    await row("M").waitFor();
    await wait();
    await checkPanel(panel);
  },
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
    assert.equal(await panel.locator(".num-handle").getByText("인쇄 폭 mm", {exact: true}).count(), 1);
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
    await button("속성 찾기").and(page.locator(":focus")).waitFor();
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
  async mathPanelRestore({page, wait, shot}) {
    const {dialog, panel, row, title, button, field} = await studio(page, "math=mathCuboid");
    const trigger = button("설정 복원");
    const menu = page.getByRole("menu", {name: "설정 복원 범위", exact: true});
    const reset = (name) => menu.getByRole("menuitem", {name: name + " 복원", exact: true});
    await row("AB").click();
    await row("DH").click({modifiers: ["Shift"]});
    assert.equal(await title.textContent(), "2개 선택");
    const thickness = field("선 굵기"),
      print = field("인쇄 폭 mm");
    const initial = await thickness.getAttribute("aria-valuetext");
    assert.match(initial, /혼합.+1.06.+2.08/);
    const mm = await print.inputValue();
    await write(thickness, "4");
    await wait(320);
    await button("실선").click();
    await wait(300);
    await write(print, "94");
    await wait(300);
    await title.click({button: "right"});
    await menu.waitFor();
    await reset("선 굵기와 점선").waitFor();
    assert.equal(await menu.getByRole("menuitem").count(), 2);
    await wait();
    await shot("math-panel-restore");
    await reset("선 굵기와 점선").click();
    await menu.waitFor({state: "hidden"});
    await wait(320);
    assert.equal(await thickness.getAttribute("aria-valuetext"), initial);
    assert.equal(await print.inputValue(), "94");
    await button("작도 실행 취소", dialog).click();
    await wait(360);
    assert.equal(await thickness.inputValue(), "4");
    assert.equal(await button("실선").getAttribute("aria-pressed"), "true");
    await trigger.click();
    await reset("인쇄와 수식").click();
    await wait(320);
    assert.equal(await print.inputValue(), mm);
    assert.equal(await thickness.inputValue(), "4");
    await trigger.click();
    await menu.waitFor();
    assert.equal(await menu.getByRole("menuitem").count(), 1);
    await page.keyboard.press("Escape");
    await menu.waitFor({state: "hidden"});
    assert.equal(await title.textContent(), "2개 선택");
    await checkPanel(panel);
  },
  async mathPanelLabels({page, wait, shot}) {
    const {dialog, panel, row, field, button} = await studio(page);
    await row("AB").click();
    const label = dialog.locator('[data-mid="AB"][data-part="label"]');
    const text = panel.getByRole("textbox", {name: "라벨", exact: true});
    const auto = panel.getByRole("switch", {name: "선분 길이 자동 표시"});
    await write(text, "7");
    await label.waitFor();
    await field("라벨 간격").waitFor();
    assert.equal(await auto.count(), 0);
    await write(field("라벨 간격"), "25/2");
    await wait(260);
    assert.equal(await field("라벨 간격").inputValue(), "12.5");
    await text.fill("8");
    await text.press("Escape");
    assert.equal(await text.inputValue(), "7");
    await write(text, "");
    await label.waitFor({state: "detached"});
    await auto.click();
    await label.waitFor();
    await field("라벨 간격").scrollIntoViewIfNeeded();
    assert.equal(await auto.getAttribute("aria-checked"), "true");
    await shot("math-panel-measure");
    await label.dblclick();
    const input = dialog.locator(".mc-inline");
    await input.waitFor();
    await write(input, "$a$");
    await auto.waitFor({state: "detached"});
    assert.equal(await text.inputValue(), "$a$");
    await checkPanel(panel);
    await button("작도 실행 취소", dialog).click();
    await auto.waitFor();
    assert.equal(await auto.getAttribute("aria-checked"), "true");
    await auto.click();
    await label.waitFor({state: "detached"});
  },
  async mathPanelAxisNames({page, wait, drag, shot}) {
    const {panel, dialog, title, button} = await studio(page, "math=mathAxes");
    const part = (id, type) => dialog.locator('[data-mid="' + id + '"][data-part="' + type + '"]');
    const input = (name) => panel.getByRole("textbox", {name, exact: true});
    await button("좌표축 범위와 이름").click();
    const nativeY = await part("yLabel", "axisLabel").boundingBox();
    await drag(part("yLabel", "axisLabel"), -18, 17);
    await part("axis_yLabel", "label").waitFor();
    const yName = input("세로축 이름");
    assert.equal(await yName.inputValue(), "$y$");
    const y = part("axis_yLabel", "label");
    const center = async () => {
      const b = await y.boundingBox();
      return [b.x + b.width / 2, b.y + b.height / 2];
    };
    const [x0, y0] = await center();
    closeTo(x0, nativeY.x + nativeY.width / 2 - 18);
    closeTo(y0, nativeY.y + nativeY.height / 2 + 17);
    await write(yName, "$v$");
    await wait(320);
    assert.equal(await yName.inputValue(), "$v$");
    const [x1, y1] = await center();
    closeTo(x0, x1);
    closeTo(y0, y1);
    assert.equal(await part("yLabel", "axisLabel").count(), 0);
    await write(input("가로축 이름"), "$t_1$");
    await part("axis_xLabel", "label").waitFor();
    const toggle = panel.getByRole("switch", {name: "원점과 축 이름"});
    await toggle.click();
    await y.waitFor({state: "detached"});
    await toggle.click();
    await y.waitFor();
    assert.equal(await yName.inputValue(), "$v$");
    await input("원점 이름").scrollIntoViewIfNeeded();
    await wait();
    await checkPanel(panel);
    await shot("math-panel-axis-names");
    await button("세로축 이름 위치 편집").click();
    assert.equal(await title.textContent(), "axis_yLabel");
    await wait();
    assert(await focus(panel.getByRole("spinbutton", {name: "글자 X"})));
    assert.equal(await input("내용").inputValue(), "$v$");
  },
  async mathPanelInline({page, wait, shot}) {
    const {dialog, panel, button, row} = await studio(page, "math=mathVector");
    const body = dialog.locator('[data-mid="OA"][data-part="body"]').first();
    const label = dialog.locator('[data-mid="OA"][data-part="label"]');
    const input = dialog.getByLabel("작도 라벨 수정");
    const text = panel.getByRole("textbox", {name: "라벨", exact: true});
    const center = async (el) => {
      const b = await el.boundingBox();
      return {x: b.x + b.width / 2, y: b.y + b.height / 2};
    };
    await body.waitFor();
    const middle = await center(body);
    await page.mouse.dblclick(middle.x, middle.y);
    await input.waitFor();
    closeTo((await center(input)).x, middle.x);
    closeTo((await center(input)).y, middle.y);
    await write(input, "$v$");
    await label.waitFor();
    assert.equal(await text.inputValue(), "$v$");
    await row("OA").click({button: "right"});
    await dialog
      .locator(".ms-context")
      .getByRole("button", {name: /라벨 편집/})
      .click();
    await input.fill("cancel");
    await input.press("Escape");
    await input.waitFor({state: "hidden"});
    assert.equal(await text.inputValue(), "$v$");
    await row("AC").click();
    await page.keyboard.press("F2");
    await input.fill("$a+b$");
    await shot("math-panel-inline");
    await input.press("Enter");
    await dialog.locator('[data-mid="AC"][data-part="label"]').waitFor();
    assert.equal(await text.inputValue(), "$a+b$");
    await button("작도 실행 취소", dialog).click();
    await wait(300);
    assert.equal(await text.inputValue(), "");
    await checkPanel(panel);
  },
  async mathPanelFill({page, wait, shot}) {
    const {dialog, panel, row, field, button} = await studio(page, "math=mathArea");
    await row("shade").click();
    const opacity = field("불투명도");
    assert.equal(await opacity.inputValue(), "16");
    await opacity.press("ArrowUp");
    await opacity.press("Enter");
    await wait(330);
    assert.equal(await opacity.inputValue(), "17");
    await button("빗금").click();
    const angle = field("빗금 각도"),
      spacing = field("빗금 간격");
    await angle.waitFor();
    assert.equal(await angle.inputValue(), "45");
    assert.equal(await spacing.inputValue(), "6");
    await write(spacing, "9/2");
    await wait(300);
    assert.equal(await spacing.inputValue(), "4.5");
    await write(opacity, "50%");
    await wait(320);
    assert.equal(await opacity.inputValue(), "50");
    const dial = panel.locator(".angle-surface").first();
    await dial.scrollIntoViewIfNeeded();
    const r = await dial.boundingBox();
    await page.mouse.move(r.x + r.width - 2, r.y + r.height / 2);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height - 2, {steps: 5});
    assert.notEqual(await angle.inputValue(), "45");
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await wait();
    assert.equal(await angle.inputValue(), "45");
    await write(angle, "135");
    await wait(320);
    await checkPanel(panel);
    await shot("math-panel-fill");
    await button("원문").click();
    const s = await dialog.getByLabel("KICEDraw 원문").inputValue();
    assert.match(s, /patternAngle=135/);
    assert.match(s, /patternSpacing=4\.5/);
    assert.match(s, /fillOpacity=0\.5/);
    assert.match(s, /seedX=\$\{midX\}/);
  },
  async mathPanelMultiFill({page, wait}) {
    const {dialog, row, button, field} = await studio(page, "math=mathArea");
    const code = dialog.getByLabel("KICEDraw 원문");
    await button("원문").click();
    await code.fill(
      (await code.inputValue()) +
        "\nsecond: FillRegion(seedX=4.5, seedY=1, visible=true, fillColor=0, fillOpacity=0.72)",
    );
    await button("원문 적용").click();
    await wait(370);
    await button("디자인").click();
    await row("shade").click();
    await row("second").click({modifiers: ["Shift"]});
    const alpha = field("불투명도");
    assert.equal(await alpha.getAttribute("aria-valuetext"), "혼합 · 16 – 72%");
    await alpha.press("ArrowUp");
    await wait(300);
    assert.equal(await alpha.getAttribute("aria-valuetext"), "혼합 · 17 – 73%");
    await write(alpha, "32%");
    await wait(300);
    assert.equal(await alpha.getAttribute("aria-valuetext"), "32%");
    await button("원문").click();
    assert.equal((await code.inputValue()).match(/fillOpacity=0\.32/g)?.length, 2);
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
  async mathPanelFocus({page, wait}) {
    const {dialog, panel, row, title, button} = await studio(page);
    await row("A").click();
    const input = panel.getByRole("textbox", {name: "라벨", exact: true});
    await input.fill("Z");
    // Clicking a second item often happens before the first label has finished rendering.
    await row("B").evaluate((el) => {
      document.activeElement.blur();
      el.click();
    });
    await wait(350);
    assert.equal(await title.textContent(), "B");
    await row("A").click();
    assert.equal(await input.inputValue(), "Z");
    await button("함수", dialog).click();
    await button("모든 섹션 접기").click();
    await button("함수", dialog).click();
    await wait();
    const formula = panel.getByLabel("함수식", {exact: true});
    assert(await formula.isVisible());
    assert(await focus(formula));
    await formula.fill("2*x+1");
    await button("요소").click();
    await row("B").click({button: "right"});
    await dialog.locator(".ms-confirm").waitFor();
    assert.equal(await dialog.locator(".ms-context").count(), 0);
    await button("함수 변경 버리기", dialog).click();
    await dialog.locator(".ms-context").waitFor();
    assert.equal(await title.textContent(), "B");
  },
  async mathPanelConstants({page, wait, shot}) {
    const {dialog, panel, button, field} = await studio(page, "math=mathAxes");
    await button("함수", dialog).click();
    const expression = panel.getByLabel("함수식", {exact: true});
    await write(expression, "2*x+2");
    const connect = button("상수를 변수로 만들기");
    await connect.waitFor();
    const graph = dialog.locator("[data-mid=f][data-part=body]").first();
    const path = () => graph.getAttribute("d");
    const before = await path();
    await expression.fill("2*x+3");
    await expression.fill("2*x+2");
    await connect.click();
    const menu = page.getByRole("menu", {name: "변수로 바꿀 숫자"});
    await menu.waitFor();
    assert.equal(await menu.getByRole("menuitem").count(), 2);
    const term = menu.getByRole("menuitem", {name: "2번째 상수 2 연결"});
    await term.hover();
    await wait();
    await shot("math-panel-constants");
    await term.click();
    await menu.waitFor({state: "hidden"});
    const v = field("f의 상수 2");
    await v.waitFor();
    await wait(200);
    assert(await focus(v));
    assert.equal(await path(), before);
    assert.equal(await expression.inputValue(), "2*x+(${coef_f2})");
    await write(v, "1");
    await wait(360);
    assert.notEqual(await path(), before);
    await expression.focus();
    await expression.evaluate((el) => el.setSelectionRange(0, 1));
    await panel.getByRole("combobox", {name: "기존 변수 넣기"}).click();
    const search = page.getByRole("searchbox", {name: "기존 변수 넣기 검색"});
    await search.fill("상수 2");
    await search.press("Enter");
    await dialog.locator(".ms-trial[data-preview=true]").waitFor();
    assert.equal(await expression.inputValue(), "(${coef_f2})*x+(${coef_f2})");
    assert(await focus(expression));
    await shot("math-panel-bind");
    await expression.press("Enter");
    await dialog.locator(".ms-trial").waitFor({state: "hidden"});
    await button("원문").click();
    const src = await panel.getByLabel("KICEDraw 원문").inputValue();
    assert.equal(src.split("@let: coef_f2 = 1").length, 2);
    assert.equal(src.split("${coef_f2}").length, 3);
    await button("디자인").click();
    await button("작도 실행 취소", dialog).click();
    await wait(300);
    assert.equal(await expression.inputValue(), "2*x+(${coef_f2})");
    await checkPanel(panel);
  },
  async mathPanelLinks({page, wait, shot}) {
    const {panel, button, row, field} = await studio(page, "math=mathLimits");
    await row("f").click();
    const link = button("구간의 경계 변수로 이동");
    const end = panel.getByLabel("정의역 끝", {exact: true});
    assert.equal(await end.inputValue(), "1.5");
    await button("문제의 변수").click();
    await link.click();
    await wait();
    const split = field("구간의 경계");
    assert(await focus(split));
    await write(split, "1.7");
    await wait(360);
    assert.equal(await end.inputValue(), "1.7");
    await row("g").click();
    assert.equal(await panel.getByLabel("정의역 시작", {exact: true}).inputValue(), "1.7");
    await button("원문").click();
    const code = panel.getByLabel("KICEDraw 원문");
    assert.equal((await code.inputValue()).split("${split}").length, 3);
    const second = await studio(page, "math=CAL-03");
    await second.row("f").click();
    const left = second.button("왼쪽 근 변수로 이동");
    const right = second.button("오른쪽 근 변수로 이동");
    await left.waitFor();
    await right.waitFor();
    const first = second.panel.getByLabel("정의역 시작", {exact: true});
    assert.match(await first.inputValue(), /^≈ -[0-9]/);
    const previous = await first.inputValue();
    const expression = second.panel.getByLabel("함수식", {exact: true});
    const layout = await expression.evaluate((node) => [
      node.clientHeight,
      node.scrollHeight,
      node.scrollWidth - node.clientWidth,
    ]);
    assert(layout[0] > 25 && layout[1] <= layout[0] + 1 && layout[2] <= 1, JSON.stringify(layout));
    await shot("math-panel-links");
    await right.click();
    await wait();
    const root = second.field("오른쪽 근");
    assert(await focus(root));
    await write(root, "2.25");
    await wait(430);
    assert.notEqual(await first.inputValue(), previous);
    await second.button("원문").click();
    assert((await code.inputValue()).includes("xMin=${middle-span}, xMax=${middle+span}"));
  },
  async mathGraphSwitch({page, wait}) {
    const {panel, dialog, button, title} = await studio(page, "math=mathLimits");
    await button("함수", dialog).click();
    const formula = panel.getByLabel("함수식", {exact: true});
    assert.equal(await formula.inputValue(), "");
    const path = dialog.locator("[data-mid=f][data-part=body]").first();
    const [x, y] = await path.evaluate((el) => {
      const p = el.getPointAtLength(0.35 * el.getTotalLength()).matrixTransform(el.getScreenCTM());
      return [p.x, p.y];
    });
    await page.mouse.click(x, y);
    await wait();
    assert.equal(await title.textContent(), "f");
    assert.equal(await formula.count(), 1);
    assert.equal(await formula.inputValue(), "x/2+2");
    await formula.fill("sin(");
    await panel.getByRole("alert").first().waitFor();
    assert(await button("함수 수정").isDisabled());
    await formula.press("Escape");
    assert.equal(await formula.inputValue(), "x/2+2");
    await button("함수", dialog).click();
    await formula.fill("sin(x)");
    await dialog.locator(".ms-trial[data-preview=true]").waitFor();
    await formula.press("Escape");
    assert.equal(await dialog.locator(".ms-trial").count(), 0);
    assert(await button("작도 실행 취소", dialog).isDisabled());
  },
  async mathPanelFormula({page, wait, shot}) {
    const {dialog, panel, row, button} = await studio(page, "math=mathLimits");
    const formula = panel.getByLabel("함수식", {exact: true});
    const start = panel.getByLabel("정의역 시작", {exact: true});
    const end = panel.getByLabel("정의역 끝", {exact: true});
    const preview = dialog.locator(".ms-trial[data-preview=true]");
    const path = dialog.locator("[data-mid=f][data-part=body]").first();
    await row("f").click();
    assert(await start.isEditable());
    assert(!(await end.isEditable()));
    const original = await path.getAttribute("d");
    await start.fill("2");
    await panel.getByRole("alert").waitFor();
    assert(await button("함수 수정").isDisabled());
    await start.fill("-7/2");
    await formula.fill("y = x/3 + 2");
    await button("끝점 닫힌 점").click();
    await preview.waitFor();
    await wait();
    await shot("math-panel-formula");
    await checkPanel(panel);
    const next = await path.getAttribute("d");
    assert.notEqual(next, original);
    await button("디자인").click();
    await row("g").click();
    const confirm = dialog.locator(".ms-confirm");
    await confirm.waitFor();
    await button("취소", confirm).click();
    await button("함수 수정").click();
    await preview.waitFor({state: "hidden"});
    await wait();
    await button("원문").click();
    const code = panel.getByLabel("KICEDraw 원문");
    assert.match(await code.inputValue(), /f: Function\("x\/3 \+ 2", xMin=-3\.5, xMax=\$\{split\}, endMark="closed"\)/);
    await button("디자인").click();
    await button("작도 실행 취소", dialog).click();
    await wait(280);
    assert.equal(await path.getAttribute("d"), original);
    await row("g").click();
    assert(!(await start.isEditable()));
    assert(await end.isEditable());
    await end.fill("π");
    await preview.waitFor();
    await end.press("Escape");
    await preview.waitFor({state: "hidden"});
    assert.equal(await end.inputValue(), "3.6");
  },
  async mathFunctionDirect({page, wait, get, shot}) {
    const {dialog, panel, button} = await studio(page);
    await button("함수", dialog).click();
    const input = panel.getByLabel("함수식", {exact: true});
    await input.fill("sin(x)");
    await panel.getByLabel("정의역 시작", {exact: true}).fill("-π/2");
    await panel.getByLabel("정의역 끝", {exact: true}).fill("π");
    await button("시작점 열린 점").click();
    await dialog.locator(".ms-trial[data-preview=true]").waitFor();
    await wait();
    await shot("math-function-direct");
    await button("적용", dialog).click();
    await dialog.waitFor({state: "hidden"});
    const dsl = (await get()).dsl;
    assert.match(dsl, /Function\("sin\(x\)", xMin=-1\.570796, xMax=3\.141593, startMark="open"/);
  },
  async mathPanelSource({page, wait, shot}) {
    const {dialog, panel, button, row, point} = await studio(page);
    await row("H").dblclick();
    const code = panel.getByLabel("KICEDraw 원문");
    const text = await code.inputValue();
    const selected = () => code.evaluate((el) => el.value.slice(el.selectionStart, el.selectionEnd));
    assert.match(await selected(), /Projection\(A onto B/);
    await code.press("Control+f");
    const query = panel.getByRole("searchbox", {name: "원문 검색"});
    await query.fill("Segment");
    const pos = () => code.evaluate((el) => el.selectionStart);
    const a = await pos();
    assert.equal(await selected(), "Segment");
    await query.press("Enter");
    assert((await pos()) > a);
    await query.press("Shift+Enter");
    assert.equal(await pos(), a);
    await query.fill(":10");
    assert.match(await selected(), /Projection/);
    await shot("math-panel-code-find");
    await query.press("Escape");
    assert(await focus(code));
    const invalid = text + "\n" + "# padding\n".repeat(40) + "bad: Segment(A -> noSuchPoint)";
    await code.fill(invalid);
    await button("디자인").click();
    const confirm = dialog.locator(".ms-confirm");
    await button("취소", confirm).click();
    assert.equal(await code.inputValue(), invalid);
    await code.press("Control+Enter");
    const problem = panel.getByRole("alert");
    await problem.waitFor();
    await shot("math-panel-code-error");
    await button("해당 줄").click();
    await wait();
    assert.match(await selected(), /noSuchPoint/);
    assert(await code.evaluate((el) => el.scrollTop > 0));
    assert(await point("A").isVisible());
    await button("되돌리기").click();
    assert.equal(await code.inputValue(), text);
    await problem.waitFor({state: "hidden"});
    await code.fill(text.replace("-0.8, 4.3", "-0.5, 4.3"));
    await code.press("Control+Enter");
    await panel.getByText("적용됨", {exact: true}).waitFor();
    await button("디자인").click();
    await button("원문").click();
    assert.match(await code.inputValue(), /-0\.5, 4\.3/);
    await checkPanel(panel);
    await page.setViewportSize({width: 320, height: 660});
    await wait();
    await button("원문 찾기").click();
    await query.fill("label");
    await checkPanel(panel);
    await shot("math-panel-code-phone");
  },
  async mathPanelExamples({page, wait, shot}) {
    const {dialog, panel, button, point} = await studio(page);
    await button("예제").click();
    const query = panel.getByRole("searchbox", {name: "작도 예제 검색"});
    await page.keyboard.press("Control+f");
    await wait();
    assert(await focus(query));
    await query.fill("ㅍㅁㅅ");
    const items = panel.locator(".ms-sample");
    await items.filter({hasText: "포물선"}).first().waitFor();
    await query.press("Escape");
    assert.equal(await query.inputValue(), "");
    await button("기출").click();
    await items.nth(5).waitFor();
    const year = panel.getByRole("combobox", {name: "기출 학년도"});
    await year.click();
    const choice = page.locator("[data-select-popup]").getByRole("searchbox");
    await choice.fill("2028");
    await choice.press("Enter");
    await wait();
    assert.equal(await year.getAttribute("data-value"), "2028");
    assert((await items.count()) >= 3);
    assert((await items.allTextContents()).every((t) => t.includes("2028")));
    await shot("math-panel-papers");
    await items
      .first()
      .getByRole("button", {name: /미리보기/})
      .click();
    await page.keyboard.press("ArrowRight");
    await wait();
    assert.match(await panel.locator(".ms-example-detail").innerText(), /19번/);
    await page.keyboard.press("Escape");
    await query.fill("19번");
    await query.press("Shift+Enter");
    const detail = panel.locator(".ms-example-detail");
    await detail.waitFor();
    await detail.locator("img").evaluate((el) => el.decode());
    assert.match(await detail.innerText(), /19번/);
    assert(await focus(button("작도판에서 열기")));
    assert(await point("B").isVisible());
    await shot("math-panel-zoom");
    await page.keyboard.press("Escape");
    await detail.waitFor({state: "hidden"});
    await button("디자인").click();
    await button("예제").click();
    assert.equal(await query.inputValue(), "19번");
    await query.press("Enter");
    await dialog.locator("[data-mid=omega]").first().waitFor();
    await button("작도 실행 취소", dialog).click();
    await point("B").waitFor();
    await dialog.locator("[data-mid=omega]").first().waitFor({state: "detached"});
    await checkPanel(panel);
  },
  async mathExamplesRecovery({page, wait}) {
    const {panel, button} = await studio(page);
    await page.route("**/library/index.json", (route) => route.fulfill({status: 200, body: "{}"}), {times: 1});
    await button("예제").click();
    await button("기출").click();
    await button("다시 시도").click();
    await panel.locator(".ms-sample").nth(3).waitFor();
    const query = panel.getByRole("searchbox", {name: "작도 예제 검색"});
    await query.fill("not-a-sample");
    await button("모든 예제 보기").click();
    await wait();
    assert.equal(await query.inputValue(), "");
    await checkPanel(panel);
  },
  async mathPanelIdentity({page, wait, shot}) {
    const {panel, dialog, row, title, button} = await studio(page, "math=mathLoci");
    const heading = panel.locator(".ms-identity");
    const kind = heading.locator("small");
    const icon = heading.locator("svg[data-kind]");
    await dialog.getByRole("separator", {name: "작도 패널 너비"}).press("Home");
    await row("xStart").click();
    await wait();
    assert.equal(await title.innerText(), "xStart");
    assert.equal(await kind.innerText(), "수식으로 정한 점");
    for (const el of [title, kind]) {
      const fits = await el.evaluate((node) => node.scrollWidth <= node.clientWidth + 1);
      assert(fits, await el.innerText());
    }
    assert.equal(await icon.getAttribute("data-kind"), "bound");
    await checkPanel(panel);
    await shot("math-panel-identity");
    await button("원문").click();
    await dialog.getByLabel("KICEDraw 원문").fill(await readFile("test/math/fixtures/relations.kicedraw", "utf8"));
    await button("원문 적용").click();
    await wait(370);
    await button("디자인").click();
    for (const [id, description, type] of [
      ["D", "조건이 있는 점", "bound"],
      ["B", "자유점", "free"],
    ]) {
      await row(id).click();
      assert.equal(await title.innerText(), id);
      assert.equal(await kind.innerText(), description);
      assert.equal(await icon.getAttribute("data-kind"), type);
      assert.equal(await row(id).locator("svg[data-kind]").getAttribute("data-kind"), type);
    }
    await checkPanel(panel);
  },
  async mathPanelNarrow({page, wait, shot}) {
    const {panel, dialog, row, title, button} = await studio(page, "math=mathLimits");
    const splitter = dialog.getByRole("separator", {name: "작도 패널 너비"});
    await splitter.press("Home");
    await row("f").click();
    await wait();
    await checkPanel(panel);
    const group = panel.locator(".ms-function-ends");
    const widths = await group
      .getByRole("button")
      .evaluateAll((els) => els.map((el) => el.scrollWidth - el.clientWidth));
    assert(widths.length === 6 && widths.every((w) => w <= 1), JSON.stringify(widths));
    await shot("math-panel-narrow");
    await row("P").click();
    await wait();
    await checkPanel(panel);
    assert((await title.boundingBox()).width >= 7);
    await button("예제").click();
    await button("기출").click();
    await wait();
    await checkPanel(panel);
    await button("원문").click();
    await splitter.press("Home");
    await wait();
    await checkPanel(panel);
  },
  async mathPanelResize({page, wait, shot}) {
    const {dialog, panel, button, row} = await studio(page);
    await row("B").click();
    await row("B").press("ArrowDown");
    assert(await focus(row("C")));
    await row("C").press("Shift+F10");
    await dialog.locator(".ms-context").waitFor();
    await page.keyboard.press("Escape");
    await dialog.locator(".ms-context").waitFor({state: "detached"});
    await row("B").click();
    const width = async () => (await panel.boundingBox()).width;
    const splitter = dialog.getByRole("separator", {name: "작도 패널 너비"});
    const old = await width();
    await begin(page, splitter, -60);
    await wait();
    closeTo(await width(), old + 60);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await wait();
    closeTo(await width(), old);
    await begin(page, splitter, -60);
    await page.mouse.up();
    await wait();
    closeTo(await width(), old + 60);
    await button("원문").click();
    await splitter.press("End");
    await wait();
    assert((await width()) > old + 80);
    await button("디자인").click();
    await wait();
    closeTo(await width(), old + 60);
    await splitter.press("Shift+ArrowLeft");
    await wait();
    closeTo(await width(), old + 70);
    assert.equal(await panel.getByRole("spinbutton", {name: "점 X", exact: true}).inputValue(), "-3.3");
    await shot("math-panel-wide");
    await splitter.dblclick();
    await wait();
    closeTo(await width(), old);
    await button("원문").click();
    await splitter.press("Enter");
    await checkPanel(panel);
  },
  async mathSheetResize({page, wait, shot}) {
    await page.setViewportSize({width: 390, height: 844});
    const {dialog, panel, button, row, point, title, field} = await studio(page);
    await button("작도 속성 패널", dialog).tap();
    await row("B").tap();
    const splitter = dialog.getByRole("separator", {name: "작도 패널 높이"});
    await wait();
    const size = async () => (await panel.boundingBox()).height;
    const orig = await size();
    const box = await splitter.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y - 40, {steps: 5});
    await page.mouse.up();
    await wait();
    assert((await size()) > orig + 30);
    await shot("math-panel-sheet");
    await splitter.press("Enter");
    await wait();
    closeTo(await size(), orig);
    await point("A").tap();
    assert.equal(await title.textContent(), "A");
    const start = await point("A").boundingBox();
    await write(field("점 X"), "2");
    await wait(340);
    assert((await point("A").boundingBox()).x > start.x + 18);
    assert(await panel.isVisible());
    await button("설정 복원").tap();
    const restore = page.getByRole("menuitem", {name: "위치 복원", exact: true});
    await restore.waitFor();
    await wait();
    const action = await restore.boundingBox();
    assert(action.x >= 0 && action.x + action.width <= 390 && action.height >= 38);
    await shot("math-panel-touch-restore");
    await restore.tap();
    await restore.waitFor({state: "hidden"});
    await wait(350);
    closeTo((await point("A").boundingBox()).x, start.x);
    await button("작도 실행 취소", dialog).tap();
    await wait(310);
    assert((await point("A").boundingBox()).x > start.x + 18);
    await button("여러 요소 선택").tap();
    await row("B").tap();
    assert.equal(await title.textContent(), "2개 선택");
    await row("A").tap();
    assert.equal(await title.textContent(), "B");
    await row("C").tap();
    await row("A").tap();
    await wait();
    const floating = await dialog.locator(".mc-motion-bar").boundingBox();
    const paper = await dialog.locator(".mc-surface").boundingBox();
    assert(floating.y >= paper.y + paper.height && floating.y + floating.height <= (await splitter.boundingBox()).y);
    await shot("math-panel-multi-touch");
    assert.equal(await title.textContent(), "3개 선택");
    await button("여러 요소 선택").tap();
    await button("도구 찾기", dialog).tap();
    const tools = dialog.getByRole("combobox", {name: "작도 도구 검색"});
    await tools.fill("중점");
    const item = dialog.locator(".ms-tool-menu [data-mtool=midpoint]");
    await item.tap();
    await panel.waitFor({state: "hidden"});
    await checkPanel(dialog);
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
      const layout = await dialog
        .locator(".ms-options")
        .evaluate((el) => [el.scrollWidth - el.clientWidth, el.clientHeight]);
      assert(layout[0] <= 1 && layout[1] < 53, [width, height, layout].join(" / "));
      const drawing = await dialog.locator(".mc-surface").boundingBox();
      const side = await panel.boundingBox();
      assert(drawing.width >= 120 && drawing.height >= 80, JSON.stringify({width, drawing}));
      assert(
        drawing.x + drawing.width <= side.x || drawing.y + drawing.height <= side.y,
        JSON.stringify({width, drawing, side}),
      );
      if (width <= 900) {
        const bar = await dialog.locator(".mc-motion-bar").boundingBox();
        const area = await dialog.locator(".km-area").boundingBox();
        assert(
          bar.y >= drawing.y + drawing.height && bar.y + bar.height <= area.y + area.height + 1,
          JSON.stringify({width, bar, drawing, area}),
        );
      }
      if (width === 844) await shot("math-panel-landscape");
      if (width === 320) await shot("math-panel-small");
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
