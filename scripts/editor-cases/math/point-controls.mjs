import assert from "node:assert/strict";
import {handles, position, moved} from "./points.mjs";

export default {
  async mathSavedDrive({page, drag, get, wait, shot}) {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto("http://figure.test/?math=mathArea");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("Q").click();
    const open = async () => {
      await direct.getByRole("button", {name: /^Q 이동 기준/}).click();
      await page.getByRole("menuitem", {name: "드래그 설정", exact: true}).click();
    };
    await open();
    const panel = page.getByRole("dialog", {name: "Q 드래그 설정"});
    const btn = (name) => panel.getByRole("button", {name, exact: true});
    await btn("포물선의 x절편").click();
    assert.equal(await btn("직선의 기울기").getAttribute("aria-pressed"), "true");
    await wait(350);
    const bounds = await panel.boundingBox();
    assert(
      bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= 390 && bounds.y + bounds.height <= 844,
      JSON.stringify(bounds),
    );
    await shot("math-drag-phone");
    await btn("설정 저장").click();
    await panel.waitFor({state: "hidden"});
    await wait(460);
    await page.setViewportSize({width: 1400, height: 950});
    const saved = (await get()).dsl;
    assert.match(saved, /# drag Q: \[@slope\]/);
    await page.locator(".file-tab.active[data-status=saved]").waitFor();
    await page.goto("http://figure.test/");
    await page.locator(".insert-trigger").waitFor();
    await wait(350);
    assert.equal((await get()).dsl, saved);
    if (!(await direct.isVisible())) await page.locator(".paper svg").first().click();
    await h("Q").click();
    await open();
    assert.equal(await btn("포물선의 x절편").getAttribute("aria-pressed"), "false");
    await page.keyboard.press("Escape");
    await panel.waitFor({state: "hidden"});
    await drag(h("Q"), -10, -26);
    await wait(430);
    const after = (await get()).dsl;
    assert.notEqual(after, saved);
    assert.equal(after.replace(/^@let: slope = .+$/m, "@let: slope = 0.5"), saved);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(300);
    assert.equal((await get()).dsl, saved);
  },
  async mathPickInputs({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?math=mathCentroid");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("G").waitFor();
    const initial = (await get()).dsl;
    const open = async () => {
      await h("G").click({button: "right"});
      await page.getByRole("menuitem", {name: "드래그 설정", exact: true}).click();
      await panel.waitFor();
    };
    const panel = page.getByRole("dialog", {name: "G 드래그 설정", exact: true});
    const btn = (name) => panel.getByRole("button", {name, exact: true});
    await open();
    await btn("전체 해제").click();
    assert(await btn("설정 저장").isDisabled());
    await btn("B X").click();
    await btn("C X").click();
    await btn("C X").hover();
    await wait(340);
    await shot("math-pick-inputs");
    assert.equal(await direct.locator('[data-slot="point-spotlight"]').textContent(), "C");
    await page.keyboard.press("Escape");
    await panel.waitFor({state: "hidden"});
    assert.equal((await get()).dsl, initial);
    await open();
    await btn("A 좌표 모두").click();
    await btn("B Y").click();
    await btn("C Y").click();
    await btn("설정 저장").click();
    await panel.waitFor({state: "hidden"});
    await wait(400);
    const saved = (await get()).dsl;
    assert.equal(saved.replace(/^# drag G: \[B\.x, C\.x\]\n/m, ""), initial);
    assert.notEqual(saved, initial);
    const [a, b, c, g] = await Promise.all(["A", "B", "C", "G"].map((id) => position(h(id))));
    await drag(h("G"), 18, 13);
    await wait(410);
    await moved(h("G"), g, 18, 0);
    await moved(h("A"), a, 0, 0, 0.1);
    await moved(h("B"), b, 27, 0);
    await moved(h("C"), c, 27, 0);
    await shot("math-pick-horizontal");
    await page.keyboard.press("ControlOrMeta+z");
    await wait(310);
    assert.equal((await get()).dsl, saved);
    await open();
    assert.equal(await btn("C X").getAttribute("aria-pressed"), "true");
    await btn("원래대로").click();
    await wait(310);
    assert.equal((await get()).dsl, initial);
  },
  async mathPickAxis({page, drag, get, wait, shot}) {
    await page.goto("http://figure.test/?math=mathTriangle");
    const h = handles(page.locator(".mc-direct"));
    await h("A").click();
    const p = await position(h("A")),
      initial = (await get()).dsl;
    await page.keyboard.press("Shift+F10");
    await page.getByRole("menuitem", {name: "드래그 설정", exact: true}).click();
    const panel = page.getByRole("dialog", {name: "A 드래그 설정", exact: true});
    await panel.getByRole("button", {name: "A X", exact: true}).click();
    await panel.getByRole("button", {name: "설정 저장", exact: true}).click();
    await wait(400);
    const after = (await get()).dsl;
    assert.match(after, /# drag A: \[A.y\]/);
    await h("A").click();
    await page.locator('[data-motion-guide="A"] [data-motion-locus]').waitFor();
    await drag(h("A"), 29, 17);
    await wait(400);
    await moved(h("A"), p, 0, 17);
    await shot("math-single-axis");
    for (const dsl of [after, initial]) {
      await page.keyboard.press("ControlOrMeta+z");
      await wait(260);
      assert.equal((await get()).dsl, dsl);
    }
  },
  async mathTargetPhone({page, wait, shot}) {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto("http://figure.test/?math=mathSemicircle");
    const direct = page.locator(".mc-direct");
    const h = handles(direct);
    await h("P").click();
    const key = direct.getByRole("button", {name: "P 좌표로 이동", exact: true});
    await key.waitFor();
    await wait(210);
    const box = await key.boundingBox();
    assert(box.x >= 0 && box.x + box.width <= 390);
    const mode = direct.locator('[data-slot="point-motion"]');
    assert.match(await mode.innerText(), /114°/);
    await key.click();
    const dialog = page.getByRole("dialog", {name: "P 위치 입력"});
    const x = dialog.getByLabel("P 목표 X");
    await x.fill("0");
    await dialog.getByText("(0, 3)").waitFor();
    await wait(160);
    const panel = await dialog.boundingBox();
    assert(panel.x >= 0 && panel.x + panel.width <= 390 && panel.y > 0 && panel.y + panel.height <= 844);
    assert.match(await mode.innerText(), /90°/);
    await shot("math-position-phone");
    await dialog.getByRole("button", {name: "적용", exact: true}).click();
    await dialog.waitFor({state: "hidden"});
    await wait(330);
    const [px, py] = await position(h("P")),
      [ox, oy] = await position(h("O"));
    assert(Math.abs(px - ox) < 0.2 && oy > py + 20);
    assert.match(await mode.innerText(), /90°/);
  },
  async mathControlRatio({page, get, wait, shot}) {
    await page.goto("http://figure.test/?math=VEC-01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const dialog = page.getByRole("dialog", {name: "M 위치 입력"});
    const start = (await get()).dsl;
    await h("M").click({button: "right"});
    await page.getByRole("menuitem", {name: "연결값 조절", exact: true}).click();
    const m = dialog.getByRole("textbox", {name: "비율 m"});
    const n = dialog.getByRole("textbox", {name: "비율 n"});
    assert.equal(await m.inputValue(), "2");
    assert.equal(await n.inputValue(), "1");
    await n.fill("3");
    await dialog.getByText(/이동할 위치/).waitFor();
    await shot("math-ratio-input");
    await dialog.getByRole("button", {name: "적용", exact: true}).click();
    await dialog.waitFor({state: "hidden"});
    await wait(320);
    const next = (await get()).dsl;
    assert.notEqual(next, start);
    assert.match(next, /M: Division\(.+m=2, n=3/);
    assert.deepEqual(
      next.split("\n").filter((l) => !l.startsWith("M:")),
      start.split("\n").filter((l) => !l.startsWith("M:")),
    );
  },
  async mathControlSpace({page, get, wait, shot}) {
    await page.goto("http://figure.test/?math=SPC-01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const dialog = page.getByRole("dialog", {name: "B 위치 입력"});
    const start = (await get()).dsl;
    await h("B").click();
    await direct.getByRole("button", {name: "B 연결값 조절"}).click();
    const depth = dialog.getByRole("textbox", {name: "깊이 Y"});
    await depth.fill("1/4");
    await dialog.getByText(/이동할 위치/).waitFor();
    await shot("math-space-depth");
    await dialog.getByRole("button", {name: "적용", exact: true}).click();
    await dialog.waitFor({state: "hidden"});
    await wait(320);
    const next = (await get()).dsl;
    assert.notEqual(next, start);
    assert.match(next, /B: Point3D\(.+x=4, y=0.25, z=0/);
  },
  async mathControlDelta({page, get, wait, shot}) {
    await page.getByLabel("JSON 파일 열기").setInputFiles("test/math/fixtures/projected-slider.kicedraw");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const dialog = page.getByRole("dialog", {name: "T 위치 입력"});
    await h("T").click({button: "right"});
    await page.getByRole("menuitem", {name: "A · B 평행이동", exact: true}).click();
    await wait(300);
    await h("T").click({button: "right"});
    await page.getByRole("menuitem", {name: "연결값 조절", exact: true}).click();
    const delta = dialog.getByRole("textbox", {name: "이동량 ΔY"});
    assert.equal(await delta.inputValue(), "0");
    assert.equal(await dialog.getByRole("textbox").count(), 1);
    await delta.fill("-1/2");
    await dialog.getByText("(0, 1.5)").waitFor();
    await shot("math-delta-input");
    await delta.press("Enter");
    await dialog.waitFor({state: "hidden"});
    await wait(240);
    assert.match((await get()).dsl, /A: FreePoint\(1, 1\.5\)\nB: FreePoint\(5, 1\.5\)/);
  },
  async mathControlValues({page, get, wait, shot, drag}) {
    await page.goto("http://figure.test/?math=mathSemicircle");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const open = async (id) => {
      await h(id).click({button: "right"});
      await page.getByRole("menuitem", {name: "연결값 조절", exact: true}).click();
      await dialog.waitFor();
    };
    const dialog = page.getByRole("dialog", {name: "P 위치 입력"});
    const button = (name) => dialog.getByRole("button", {name, exact: true});
    const angle = dialog.getByRole("textbox", {name: "회전각", exact: true});
    const before = (await get()).dsl;
    const p = await position(h("P"));
    await open("P");
    assert.equal(await angle.inputValue(), "114");
    await angle.fill("180/2");
    await dialog.getByText("(0, 3)").waitFor();
    await shot("math-angle-field");
    await button("좌표").click();
    await dialog.getByLabel("P 목표 X").waitFor();
    await button("연결값").click();
    assert.equal(await angle.inputValue(), "180/2");
    await page.keyboard.press("Escape");
    await dialog.waitFor({state: "hidden"});
    await moved(h("P"), p, 0, 0, 0.2);
    assert.equal((await get()).dsl, before);
    await open("P");
    await drag(dialog.locator(".mc-parameter-grip"), -48, 0);
    assert.equal(await angle.inputValue(), "90");
    await dialog.getByText("(0, 3)").waitFor();
    await angle.press("ArrowUp");
    assert.equal(await angle.inputValue(), "91");
    await angle.fill("1/0");
    await dialog.getByText(/숫자나 계산식/).waitFor();
    assert(await button("적용").isDisabled());
    await angle.fill("45*2");
    await angle.press("Enter");
    await dialog.waitFor({state: "hidden"});
    await wait(240);
    const after = (await get()).dsl;
    assert.equal(after, before.replace("angle=114", "angle=90"));
    await page.keyboard.press("Control+z");
    await wait(330);
    assert.equal((await get()).dsl, before);
  },
  async mathControlDrivers({page, wait, get, shot}) {
    await page.goto("http://figure.test/?math=mathArea");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const menu = (name) => page.getByRole("menuitem", {name, exact: true});
    const dialog = page.getByRole("dialog", {name: "Q 위치 입력"});
    const before = (await get()).dsl;
    await h("Q").click({button: "right"});
    await menu("직선의 기울기만").click();
    await wait(210);
    await direct.getByRole("button", {name: "Q 좌표로 이동"}).click();
    await dialog.getByRole("button", {name: "연결값", exact: true}).click();
    const input = dialog.getByRole("textbox", {name: "직선의 기울기"});
    await input.fill("2/5");
    assert.equal(await dialog.getByRole("textbox").count(), 1);
    await dialog.getByText(/이동할 위치/).waitFor();
    await shot("math-slope-input");
    await dialog.getByRole("button", {name: "적용", exact: true}).click();
    await dialog.waitFor({state: "hidden"});
    await wait(310);
    assert.equal((await get()).dsl, before.replace("@let: slope = 0.5", "@let: slope = 0.4"));
  },
  async mathSupersededEnter({page, wait, get}) {
    await page.goto("http://figure.test/?math=mathFunction");
    const direct = page.locator(".mc-direct");
    const h = handles(direct);
    const prior = await get();
    await h("P").click();
    await direct.getByRole("button", {name: "P 좌표로 이동"}).click();
    const panel = page.getByRole("dialog", {name: "P 위치 입력"});
    const x = panel.getByLabel("P 목표 X");
    await x.fill("2");
    // Keep the second keystroke on the same event loop turn as the submit.
    // A late response to either calculation must not commit the new text.
    await x.evaluate((input) => {
      input.form.requestSubmit();
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(input, "1.5");
      input.dispatchEvent(new InputEvent("input", {bubbles: true}));
    });
    await panel.getByText("(1.5, 1.75)").waitFor();
    await wait(200);
    assert(await panel.isVisible());
    await x.press("Escape");
    await panel.waitFor({state: "hidden"});
    assert.equal((await get()).dsl, prior.dsl);
  },
  async mathTargets({page, get, wait, shot}) {
    await page.goto("http://figure.test/?math=mathFunction");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const btn = (where, name) => where.getByRole("button", {name, exact: true});
    const dialog = (id) => page.getByRole("dialog", {name: id + " 위치 입력", exact: true});
    const target = dialog("P");
    const input = (id, key) => dialog(id).getByLabel(id + " 목표 " + key);
    const x = input("P", "X"),
      y = input("P", "Y");
    await h("P").click();
    const before = (await get()).dsl;
    // Opening the JSON editor would dismiss the coordinate popover.
    const ink = () => page.locator(".drawing [data-layer='0']").first().innerHTML();
    const originalInk = await ink();
    const start = await position(h("P"));
    await btn(direct, "P 좌표로 이동").click();
    await x.waitFor();
    await x.fill("3/2");
    await target.getByText("(1.5, 1.75)").waitFor();
    assert.equal(await y.getAttribute("placeholder"), "1.75");
    const provisional = await position(h("P"));
    assert(Math.abs(provisional[0] - start[0]) > 20);
    assert.equal(await ink(), originalInk);
    await shot("math-position-exact");
    await x.press("Escape");
    await target.waitFor({state: "hidden"});
    await wait(200);
    await moved(h("P"), start, 0, 0);
    assert.equal((await get()).dsl, before);
    await h("P").click({button: "right"});
    await page.getByRole("menuitem", {name: "좌표로 이동", exact: true}).click();
    await x.fill("1/0");
    await target.getByText(/X에 숫자/).waitFor();
    assert(await btn(target, "적용").isDisabled());
    await x.fill("3/2");
    await x.press("Enter");
    await target.waitFor({state: "hidden"});
    await wait(340);
    await moved(h("P"), provisional, 0, 0);
    const changed = (await get()).dsl;
    const nextInk = await ink();
    assert.notEqual(nextInk, originalInk);
    assert.notEqual(changed, before);
    assert.equal(changed.replace(/P: PointOnPath.*$/m, before.match(/P: PointOnPath.*$/m)[0]), before);
    await btn(direct, "P 좌표로 이동").click();
    await x.fill("1.5");
    await y.fill("4");
    await y.press("Enter");
    const approx = btn(target, "가까운 위치 적용");
    await approx.waitFor();
    await wait(130);
    await shot("math-position-closest");
    assert.equal(await ink(), nextInk);
    const nearest = await position(h("P"));
    await approx.click();
    await target.waitFor({state: "hidden"});
    await wait(400);
    await moved(h("P"), nearest, 0, 0);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(380);
    assert.equal((await get()).dsl, changed);
    await h("H").click();
    await btn(direct, "H 좌표로 이동").click();
    assert(await input("H", "Y").isDisabled());
    await input("H", "X").fill("2.25");
    await dialog("H").getByText("(2.25, 0)").waitFor();
    await shot("math-position-axis");
    await btn(dialog("H"), "취소").click();
    await dialog("H").waitFor({state: "hidden"});
    assert.equal((await get()).dsl, changed);
    await page.locator(".mc-inspector .mc-primary").click();
    const studio = page.locator(".ms-dialog");
    await handles(studio)("P").click();
    await btn(studio, "P 좌표로 이동").click();
    await y.fill("4");
    await target.getByText("(3, 4)").waitFor();
    await btn(target, "적용").click();
    await target.waitFor({state: "hidden"});
    await wait(300);
    assert.equal(await ink(), nextInk);
    await btn(studio, "적용").click();
    await studio.waitFor({state: "hidden"});
    await wait(360);
    assert.notEqual((await get()).dsl, changed);
  },
};
