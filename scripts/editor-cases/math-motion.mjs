import assert from "node:assert/strict";
const position = async (el) => {
  const {x, y, width, height} = await el.boundingBox();
  return [x + width / 2, y + height / 2];
};
const handles = (where) => (id) => where.locator('[data-mid="' + id + '"][data-part="point"]');
const moved = async (el, start, dx, dy, eps = 1.6) => {
  const [x, y] = await position(el);
  assert(Math.abs(x - start[0] - dx) < eps && Math.abs(y - start[1] - dy) < eps, JSON.stringify({start, x, y, dx, dy}));
};
export default {
  async mathGroupPhone({page, wait, shot}) {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto("http://figure.test/?math=mathCentroid");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const group = direct.getByRole("button", {name: "점 2개 이동 기준", exact: true});
    const menu = direct.locator('[data-slot="point-motion"]');
    const multiple = page.getByRole("menuitem", {name: "여러 점 선택", exact: true});
    const picking = direct.locator('[data-slot="pick-points"]');
    const entry = page.getByRole("menuitem", {name: /^M 이동 기준/});
    await h("M").tap();
    const before = await position(h("M"));
    const original = await menu.innerText();
    await menu.tap();
    await multiple.tap();
    await picking.waitFor();
    await h("N").tap();
    assert.match(await picking.innerText(), /점 2개/);
    await wait(200);
    await shot("math-tap-selection");
    const bar = await picking.boundingBox();
    const badge = await page.locator(".stage .size-button").first().boundingBox();
    assert(bar.height >= 36);
    for (const id of ["A", "B", "C", "M", "N", "G"]) {
      const [x, y] = await position(h(id));
      assert(
        bar.x > x + 14 || bar.x + bar.width < x - 14 || bar.y > y + 14 || bar.y + bar.height < y - 14,
        JSON.stringify({id, bar, x, y}),
      );
    }
    assert(
      bar.x >= badge.x + badge.width ||
        badge.x >= bar.x + bar.width ||
        bar.y >= badge.y + badge.height ||
        badge.y >= bar.y + bar.height,
      JSON.stringify({bar, badge}),
    );
    await picking.getByRole("button", {name: "선택 취소"}).tap();
    assert.equal(await menu.innerText(), original);
    await menu.tap();
    await multiple.tap();
    await h("N").tap();
    await h("M").tap();
    assert.match(await picking.innerText(), /점 1개/);
    await h("M").tap();
    await picking.getByRole("button", {name: "완료"}).tap();
    await group.tap();
    await entry.tap();
    const option = page.getByRole("menuitem", {name: "B만", exact: true});
    await option.waitFor();
    await wait(190);
    await shot("math-multi-phone");
    const sub = await option.boundingBox();
    assert(sub.x >= 0 && sub.x + sub.width <= 390 && sub.y > 0 && sub.y + sub.height <= 844, JSON.stringify(sub));
    await option.tap();
    await wait(160);
    await group.tap();
    assert.match(await entry.innerText(), /B$/);
    await moved(h("M"), before, 0, 0, 0.1);
  },
  async mathClippedPicker({page, wait, shot}) {
    await page.goto("http://figure.test/?math=mathCentroid");
    const direct = page.locator(".mc-direct");
    const anchor = handles(direct)("M");
    await anchor.click();
    const bar = direct.locator(".mc-motion-bar");
    await bar.waitFor();
    const viewport = await page.locator(".stage").boundingBox();
    await page.mouse.move(...(await position(anchor)));
    await page.mouse.wheel(0, -550);
    await wait(270);
    const verify = async (rx, ry) => {
      const [x, y] = await position(anchor);
      const px = viewport.x + rx,
        py = viewport.y + ry;
      await page.mouse.move(viewport.x + viewport.width * 0.4, viewport.y + viewport.height * 0.67);
      await page.mouse.wheel(x - px, y - py);
      await wait(240);
      const [nx, ny] = await position(anchor);
      const b = await bar.boundingBox();
      assert(Math.abs(nx - px) < 2 && Math.abs(ny - py) < 2, JSON.stringify({px, py, nx, ny}));
      assert(
        b.x >= viewport.x &&
          b.x + b.width <= viewport.x + viewport.width &&
          b.y >= viewport.y &&
          b.y + b.height <= viewport.y + viewport.height,
        JSON.stringify({b, viewport}),
      );
      assert(
        b.x > nx + 9 || b.x + b.width < nx - 9 || b.y > ny + 9 || b.y + b.height < ny - 9,
        JSON.stringify({b, nx, ny}),
      );
    };
    await verify(23, 22);
    await verify(viewport.width - 18, viewport.height - 28);
    await shot("math-clipped-picker");
    await bar.getByRole("button", {name: "M 좌표로 이동"}).click();
    await page.getByRole("dialog", {name: "M 위치 입력"}).waitFor();
  },
  async mathPickKeys({page, wait}) {
    await page.goto("http://figure.test/?math=mathCentroid");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const group = direct.getByRole("button", {name: "점 2개 이동 기준", exact: true});
    const multiple = page.getByRole("menuitem", {name: "여러 점 선택", exact: true});
    const picking = direct.locator('[data-slot="pick-points"]');
    await h("M").click();
    await page.keyboard.press("Shift+F10");
    await multiple.click();
    await picking.waitFor();
    await h("N").focus();
    await page.keyboard.press("Space");
    assert.match(await picking.innerText(), /점 2개/);
    await page.keyboard.press("Enter");
    await group.waitFor();
    await group.click();
    await multiple.click();
    await h("C").click();
    assert.match(await picking.innerText(), /점 3개/);
    await page.keyboard.press("Escape");
    await group.waitFor();
    await wait(100);
    for (const id of ["M", "N", "C"])
      assert.equal(await h(id).getAttribute("aria-pressed"), id === "C" ? "false" : "true");
  },
  async mathGroupDrives({page, get, wait, shot, drag}) {
    await page.goto("http://figure.test/?math=mathCentroid");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("M").click();
    await h("N").click({modifiers: ["Shift"]});
    const group = direct.getByRole("button", {name: "점 2개 이동 기준", exact: true});
    const entry = (id) => page.getByRole("menuitem", {name: new RegExp("^" + id + " 이동 기준")});
    const item = (name) => page.getByRole("menuitem", {name, exact: true});
    await group.click();
    await entry("M").hover();
    await item("B만").waitFor();
    await wait(190);
    await shot("math-multi-picker");
    await item("B만").click();
    await page.keyboard.press("Shift+F10");
    await entry("N").hover();
    await item("A만").click();
    await h("M").click({button: "right"});
    await entry("M").waitFor();
    assert.match(await entry("M").innerText(), /B$/);
    assert.match(await entry("N").innerText(), /A$/);
    await shot("math-multi-chosen");
    await item("기본 이동 기준으로").click();
    await group.click();
    assert.match(await entry("M").innerText(), /B · C/);
    await page.keyboard.press("Escape");
    const c = await position(h("C"));
    const before = (await get()).dsl;
    await drag(h("M"), 12, 7);
    await wait(450);
    const movedC = await position(h("C"));
    assert(movedC[0] > c[0] + 5 && movedC[1] > c[1] + 3);
    assert.notEqual((await get()).dsl, before);
  },
  async mathChosenDrivers({page, get, wait, shot, drag}) {
    await page.goto("http://figure.test/?math=mathCentroid");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const pick = async (id, name) => {
      await h(id).click({button: "right"});
      await page.getByRole("menuitem", {name, exact: true}).click();
      await wait(170);
    };
    await pick("M", "B만");
    await pick("N", "A만");
    const initial = (await get()).dsl;
    await h("M").click({modifiers: ["Shift"]});
    const points = ["A", "B", "C", "M", "N"];
    const [a, b, c, m, n] = await Promise.all(points.map((id) => position(h(id))));
    await h("M").hover();
    await direct.locator('[data-motion-guide="M"] [data-drives="B"]').waitFor();
    assert.equal(await direct.locator('[data-motion-guide="M"] [data-drives="C"]').count(), 0);
    await shot("math-paired-drivers");
    await drag(h("M"), 9, 7);
    await wait(480);
    await moved(h("M"), m, 9, 7);
    await moved(h("N"), n, 9, 7);
    await moved(h("A"), a, 18, 14);
    await moved(h("B"), b, 18, 14);
    await moved(h("C"), c, 0, 0, 0.15);
    const next = (await get()).dsl;
    const rest = (t) => t.replace(/^[AB]: FreePoint.*$/gm, "");
    assert.equal(rest(initial), rest(next));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(420);
    assert.equal((await get()).dsl, initial);
    await h("M").click();
    await direct.locator('[data-motion-guide="M"] [data-drives="B"]').waitFor();
    await page.keyboard.press("ArrowRight");
    await wait(370);
    await moved(h("B"), b, 2, 0, 0.5);
    await moved(h("C"), c, 0, 0, 0.15);
  },
  async mathNearPair({page, get, wait, shot}) {
    await page.goto("http://figure.test/?figure=2023-SEP-math_calc-Q27-F01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("calloutTip").waitFor();
    const original = (await get()).dsl;
    const a = await position(h("two2E")),
      b = await position(h("calloutTip"));
    const span = Math.hypot(a[0] - b[0], a[1] - b[1]);
    assert(span > 1 && span < 11, "centres: " + span);
    const active = async (id) => assert.equal(await h(id).getAttribute("aria-pressed"), "true", id);
    await page.mouse.click(...a);
    await active("two2E");
    await wait(200);
    await page.mouse.click(...b);
    await active("calloutTip");
    await wait(185);
    await page.keyboard.down("Alt");
    await page.mouse.click(...b);
    await active("two2E");
    await page.mouse.click(...b);
    await page.keyboard.up("Alt");
    await active("calloutTip");
    assert.equal((await get()).dsl, original);
    assert.equal(await direct.locator(".mc-inline").count(), 0);
    await shot("math-near-pair");
  },
  async mathStack({page, get, wait, shot, drag}) {
    await page.goto("http://figure.test/?math=CAL-09");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const mode = direct.locator('[data-slot="point-motion"]');
    await h("K").waitFor();
    const original = (await get()).dsl;
    const k = await position(h("K"));
    await page.mouse.click(...k, {button: "right"});
    const item = page.getByRole("menuitem", {name: "V · 자유점 선택", exact: true});
    await item.waitFor();
    await wait(270);
    await shot("math-stack-menu");
    await item.click();
    await wait(250);
    const active = async (id) => assert.equal(await h(id).getAttribute("aria-pressed"), "true", id);
    await active("V");
    assert.match(await mode.innerText(), /자유점 V/);
    await shot("math-stack-selected");
    await page.keyboard.press("Alt+ArrowDown");
    await active("K");
    await page.keyboard.down("Alt");
    await page.mouse.click(...k);
    await page.keyboard.up("Alt");
    await active("V");
    assert.equal((await get()).dsl, original);
    await drag(h("V"), -18, -28);
    await wait(450);
    await moved(h("V"), k, -18, -28);
    const next = (await get()).dsl,
      fixed = (t) => t.replace(/^V: FreePoint.*$/m, "");
    assert.equal(fixed(next), fixed(original));
    assert.notEqual(next, original);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(420);
    assert.equal((await get()).dsl, original);
    await page.locator(".mc-inspector .mc-primary").click();
    const studio = page.locator(".ms-dialog"),
      dots = handles(studio);
    await dots("K").waitFor();
    const stack = await position(dots("K"));
    await page.mouse.click(...stack, {button: "right"});
    await page.getByRole("menuitem", {name: "K · 수선의 발 선택", exact: true}).click();
    await wait(180);
    assert.equal(await dots("K").getAttribute("aria-pressed"), "true");
    await page.keyboard.press("Shift+F10");
    await item.waitFor();
    await item.click({modifiers: ["Shift"]});
    assert.equal(await dots("K").getAttribute("aria-pressed"), "true");
    assert.equal(await dots("V").getAttribute("aria-pressed"), "true");
  },
  async mathNearby({page, get, shot, wait, drag}) {
    await page.getByLabel("JSON 파일 열기").setInputFiles("test/math/fixtures/chord.kicedraw");
    const direct = page.locator(".mc-direct"),
      h = handles(direct),
      panel = direct.locator('[data-slot="math-nearby"]');
    const apply = panel.getByRole("button", {name: "가까운 위치 적용"});
    await h("A").click();
    await h("B").click({modifiers: ["Shift"]});
    const before = (await get()).dsl;
    const [a, b] = await Promise.all(["A", "B"].map((id) => position(h(id))));
    await drag(h("A"), 0, -128);
    await apply.waitFor();
    assert.equal((await get()).dsl, before);
    const preview = panel.getByRole("button", {name: "변경 미리보기"});
    await preview.click();
    await wait(150);
    const p = await position(h("A"));
    assert(p[1] < a[1] - 25 && p[1] > a[1] - 100);
    await moved(h("B"), b, 0, p[1] - a[1]);
    await shot("math-nearby-preview");
    await preview.click();
    await wait(110);
    await moved(h("A"), a, 0, 0);
    await page.keyboard.press("Escape");
    await panel.waitFor({state: "hidden"});
    await moved(h("A"), a, 0, 0);
    assert.equal((await get()).dsl, before);
    await drag(h("A"), 0, -128);
    await apply.waitFor();
    await apply.hover();
    await page.keyboard.press("Enter");
    await wait(360);
    await moved(h("A"), p, 0, 0);
    const after = (await get()).dsl;
    assert.notEqual(after, before);
    const clean = (t) => t.replace(/^[AB]: FreePoint.*$/gm, "");
    assert.equal(clean(after), clean(before));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(370);
    assert.equal((await get()).dsl, before);
  },
  async mathTrace({page, wait, get, shot}) {
    await page.goto("http://figure.test/?math=mathArea");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("Q").click({button: "right"});
    await page.getByRole("menuitem", {name: "직선의 기울기만", exact: true}).click();
    const tracks = direct.locator('[data-motion-locus="sampled"] [data-part="locus"]');
    await tracks.first().waitFor();
    await wait(230);
    const start = await position(h("Q"));
    const before = (await get()).dsl;
    const points = await tracks.evaluateAll((arr) =>
      arr.map((el) => {
        const v = el.getPointAtLength(el.getTotalLength() * 0.66).matrixTransform(el.getScreenCTM());
        const hit = document.elementFromPoint(v.x, v.y);
        return [v.x, v.y, hit?.getAttribute("data-part")];
      }),
    );
    const [x, y, part] = points.sort((a, b) => b[1] - a[1])[0];
    assert.equal(part, "locus", JSON.stringify(points));
    assert(y > start[1] + 25 && x > start[0]);
    await page.mouse.move(x, y);
    await wait(180);
    await shot("math-trace-curve");
    await page.mouse.click(x, y);
    await wait(500);
    await moved(h("Q"), [x, y], 0, 0, 1);
    const after = (await get()).dsl;
    const fixed = (s) => s.replace(/^@let: slope = .*$/m, "");
    assert.notEqual(before, after);
    assert.equal(fixed(before), fixed(after));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(440);
    await moved(h("Q"), start, 0, 0);
    assert.equal((await get()).dsl, before);
    await page.goto("http://figure.test/?math=mathFunction");
    await h("P").click();
    const graph = direct.locator("[data-motion-track=f] [data-part=locus]");
    await graph.waitFor();
    const [x1, y1] = await graph.evaluate((el) => {
      const p = el.getPointAtLength(el.getTotalLength() * 0.28).matrixTransform(el.getScreenCTM());
      return [p.x, p.y];
    });
    await page.mouse.click(x1, y1);
    await wait(490);
    await moved(h("P"), [x1, y1], 0, 0, 1);
    await page.keyboard.down("Control");
    await graph.waitFor({state: "hidden"});
    assert.equal(
      (await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.getAttribute("data-part"), [x1, y1 + 14])) ===
        "locus",
      false,
    );
    await page.keyboard.up("Control");
  },
  async mathGraphDrag({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?math=mathFunction");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("P").click();
    await direct.locator('[data-motion-track="f"]').waitFor();
    const dsl = (await get()).dsl;
    const [p, x, y] = await Promise.all(["P", "H", "K"].map((id) => position(h(id))));
    await drag(h("P"), 0, -48);
    await wait(370);
    const [px, py] = await position(h("P"));
    assert(px > p[0] + 9 && py < p[1] - 23 && py > p[1] - 48, JSON.stringify({p, px, py}));
    await moved(h("H"), x, px - p[0], 0);
    await moved(h("K"), y, 0, py - p[1]);
    const next = (await get()).dsl;
    assert.equal(next.replace(/P: PointOnPath.*\n/, ""), dsl.replace(/P: PointOnPath.*\n/, ""));
    await shot("math-graph-projection");
    await page.keyboard.press("ControlOrMeta+z");
    await wait(340);
    assert.equal((await get()).dsl, dsl);
    await moved(h("P"), p, 0, 0);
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
  async mathSlider({page, get, drag, wait, shot}) {
    await page.getByLabel("JSON 파일 열기").setInputFiles("test/math/fixtures/projected-slider.kicedraw");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const menu = (name) => page.getByRole("menuitem", {name, exact: true});
    await h("T").waitFor();
    const initial = (await get()).dsl;
    const [a, b, p, t] = await Promise.all(["A", "B", "P", "T"].map((id) => position(h(id))));
    await h("T").click({button: "right"});
    await menu("A · B 평행이동").waitFor();
    await wait(360);
    assert.equal(await menu("P만").count(), 0);
    await shot("math-slider-options");
    await menu("A · B 평행이동").click();
    for (const id of ["A", "B"]) await direct.locator('[data-motion-guide="T"] [data-drives="' + id + '"]').waitFor();
    await shot("math-slider-translate");
    await drag(h("T"), 10, -31);
    await wait(350);
    for (const [id, start] of Object.entries({A: a, B: b, P: p, T: t})) await moved(h(id), start, 0, -31);
    assert((await get()).dsl.includes("P: PointOnPath(AB,t=0.25)"));
    await h("T").click({button: "right"});
    await menu("A 이동").click();
    await drag(h("T"), -9, 18);
    await wait(400);
    await moved(h("T"), t, 0, -13);
    await moved(h("A"), a, 0, -7);
    await moved(h("B"), b, 0, -31);
    await moved(h("P"), p, 0, -13);
    await shot("math-slider-pin");
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press("ControlOrMeta+z");
      await wait(320);
    }
    assert.equal((await get()).dsl, initial);
    await h("P").click({button: "right"});
    await menu("A · B 평행이동").click();
    await drag(h("P"), 28, 13);
    await wait(320);
    for (const [id, start] of Object.entries({A: a, B: b, P: p})) await moved(h(id), start, 28, 13);
    await moved(h("T"), t, 0, 13);
    assert((await get()).dsl.includes("P: PointOnPath(AB,t=0.25)"));
  },
  async mathSupport({page, get, drag, wait, shot}) {
    await page.goto("http://figure.test/?math=mathSemicircle");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const menu = (name) => page.getByRole("menuitem", {name, exact: true});
    await h("P").waitFor();
    const before = (await get()).dsl;
    const [p, o, a] = await Promise.all(["P", "O", "A"].map((k) => position(h(k))));
    await h("P").click({button: "right"});
    await menu("A 이동").waitFor();
    await wait(180);
    await shot("math-angle-modes");
    await menu("A 이동").click();
    await direct.locator('[data-motion-guide="P"] [data-drives="A"]').waitFor();
    assert.equal(await direct.locator('[data-motion-guide="P"] circle[stroke-dasharray]').count(), 0);
    await shot("math-angle-locked");
    await drag(h("P"), 18, 12);
    await wait(450);
    await moved(h("P"), p, 18, 12);
    await moved(h("O"), o, 0, 0);
    const changed = (await get()).dsl;
    assert.notEqual(changed, before);
    assert.equal(changed.replace(/^A: FreePoint.*$/m, before.match(/^A: FreePoint.*$/m)[0]), before);
    const shifted = await position(h("A"));
    assert(Math.hypot(shifted[0] - a[0], shifted[1] - a[1]) > 18);
    await h("P").focus();
    await page.keyboard.press("Shift+F10");
    await menu("회전각 조절").click();
    await direct.locator('[data-motion-guide="P"] circle[stroke-dasharray]').waitFor();
    await page.keyboard.down("Shift");
    await drag(h("P"), 23, -4);
    await page.keyboard.up("Shift");
    await wait(300);
    const turned = (await get()).dsl;
    assert.notEqual(turned, changed);
    assert.equal(turned.replace(/^P: RotatePoint.*$/m, changed.match(/^P: RotatePoint.*$/m)[0]), changed);
    assert.equal(+turned.match(/P: RotatePoint\(.*angle=([-\d.]+)/)[1] % 15, 0);
    await moved(h("A"), shifted, 0, 0);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(300);
    assert.equal((await get()).dsl, changed);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(350);
    assert.equal((await get()).dsl, before);
  },
  async mathSecondary({page, get, wait}) {
    await page.goto("http://figure.test/?math=mathCylinder");
    const direct = page.locator(".mc-direct");
    const b = handles(direct)("B");
    await b.waitFor();
    const initial = await get();
    const [x, y] = await position(b);
    await page.mouse.move(x, y);
    await page.mouse.down({button: "right"});
    const rename = page.getByRole("menuitem", {name: "라벨 편집", exact: true});
    await rename.waitFor();
    await wait(180);
    // The menu can open above the point, under the held mouse button.
    // Releasing that same button must never invoke a command.
    await page.mouse.move(...(await position(rename)));
    await page.mouse.up({button: "right"});
    await wait(140);
    assert.equal(await direct.locator(".mc-inline").count(), 0);
    assert(await rename.isVisible());
    await rename.click();
    await direct.locator(".mc-inline").waitFor();
    await page.keyboard.press("Escape");
    await wait(210);
    assert.deepEqual(await get(), initial);
  },
  async mathLink({page, get, drag, wait, shot}) {
    await page.goto("http://figure.test/?math=TRI-05");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("A").waitFor();
    const dsl = (await get()).dsl;
    const [a, b] = await Promise.all(["A", "B"].map((id) => position(h(id))));
    await h("A").click({button: "right"});
    const link = page.getByRole("menuitem", {name: "g의 0.55 연결", exact: true});
    await link.waitFor();
    await wait(180);
    await shot("math-link-coefficient");
    await link.click();
    await direct.locator('[data-mid="A"][data-motion="linked"]').waitFor();
    await moved(h("A"), a, 0, 0, 0.1);
    await moved(h("B"), b, 0, 0, 0.1);
    const joined = (await get()).dsl;
    assert(joined.includes("@let: coef_g = 0.55"));
    await drag(h("A"), 14, -11);
    await wait(410);
    const [x, y] = await position(h("A"));
    assert(x > a[0] + 6 && y < a[1] - 5);
    await moved(h("B"), b, a[0] - x, y - a[1], 0.3);
    const changed = (await get()).dsl;
    assert.notEqual(changed, joined);
    assert.equal(changed.replace(/^@let: coef_g = .*$/m, "@let: coef_g = 0.55"), joined);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(310);
    assert.equal((await get()).dsl, joined);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(310);
    assert.equal((await get()).dsl, dsl);
    await page.locator(".mc-inspector .mc-primary").click();
    const modal = page.locator(".ms-dialog");
    await handles(modal)("B").click();
    await page.keyboard.press("Shift+F10");
    await link.click();
    await modal.locator('[data-mid="B"][data-motion="linked"]').waitFor();
    await modal.getByRole("button", {name: "적용", exact: true}).click();
    await modal.waitFor({state: "hidden"});
    assert.equal((await get()).dsl, joined);
  },
  async mathCoefficients({page, drag, get, wait, shot}) {
    await page.goto("http://figure.test/?figure=2023-CSAT-math_prob-Q28-F01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("P").waitFor();
    const a = await get();
    const [start, base, left] = await Promise.all(["P", "B", "C"].map((id) => position(h(id))));
    await drag(h("P"), 17, -6);
    await wait(490);
    await moved(h("P"), start, 17, -6);
    await moved(h("B"), base, 17, 0);
    await moved(h("C"), left, 0, -6);
    const b = await get();
    assert.notEqual(a.dsl, b.dsl);
    assert.match(b.dsl, /@let: c = 2\/a/);
    await shot("math-density-peak");
    await page.goto("http://figure.test/?math=mathArea");
    await h("Q").waitFor();
    const q = await position(h("Q"));
    await drag(h("Q"), -19, 26);
    await wait(420);
    await moved(h("Q"), q, -19, 26);
    const c = await get();
    await h("Q").click({button: "right"});
    const slope = page.getByRole("menuitem", {name: "직선의 기울기만", exact: true});
    await slope.waitFor();
    await wait(210);
    await shot("math-area-drivers");
    await slope.click();
    await wait(180);
    await drag(h("Q"), 8, 28);
    await wait(420);
    const d = await get();
    assert.notEqual(c.dsl, d.dsl);
    const fixed = (s) => s.replace(/^@let: slope = .*$/m, "");
    assert.equal(fixed(c.dsl), fixed(d.dsl));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(350);
    assert.deepEqual(await get(), c);
  },
  async mathMargins({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?figure=2026-SEP-math_geo-Q28-F01");
    const sheet = page.locator(".mc-direct");
    const o = handles(sheet)("O");
    await o.waitFor();
    const start = await position(o);
    const before = await get();
    const panel = sheet.locator('[data-slot="math-margin"]');
    const apply = panel.getByRole("button", {name: "여백 늘리고 적용"});
    await drag(o, 28, 20);
    await apply.waitFor();
    assert.deepEqual(await get(), before);
    await apply.hover();
    await wait(160);
    assert((await position(o))[0] > start[0] + 13);
    await shot("math-margin-preview");
    await page.keyboard.press("Escape");
    await panel.waitFor({state: "detached"});
    await moved(o, start, 0, 0);
    assert.deepEqual(await get(), before);
    await drag(o, 28, 20);
    await apply.click();
    await wait(380);
    const after = await get();
    const unchanged = ({dsl, ...mark}) => ({...mark, dsl: dsl.replace(/^(@frame:|@let: origin[XY] =).*$/gm, "")});
    assert.deepEqual(unchanged(after), unchanged(before));
    const span = (dsl) => Number(dsl.match(/^@frame: .*?width=([\d.]+)/m)[1]);
    assert(Math.abs(span(after.dsl) / span(before.dsl) - 1.2) < 1e-6);
    await moved(o, start, 28 / 1.2, 20 / 1.2);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(360);
    assert.deepEqual(await get(), before);
    await page.locator(".mc-inspector .mc-primary").click();
    const modal = page.locator(".ms-dialog");
    const rim = modal.locator('[data-mid="sphere"][data-part="radius"]');
    const p = await position(rim);
    const undo = modal.getByRole("button", {name: "작도 실행 취소", exact: true});
    await modal.getByRole("button", {name: "여백 늘리기", exact: true}).click();
    await wait(350);
    assert((await position(rim))[0] < p[0] - 15);
    await undo.click();
    await wait(320);
    await moved(rim, p, 0, 0);
    await drag(rim, 18, 0);
    await modal.getByRole("button", {name: "여백 늘리고 적용"}).click();
    await wait(320);
    await undo.click();
    await wait(320);
    await moved(rim, p, 0, 0);
  },
  async mathUnmarked({page, get, drag, wait, shot}) {
    await page.goto("http://figure.test/?figure=2023-CSAT-math_geo-Q30-F01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("B").waitFor();
    for (const k of "ABCDPQR") await h(k).waitFor();
    assert.equal(await h("O").count(), 0);
    await h("B").hover();
    await direct.locator('[data-motion-track="front"]').waitFor();
    await wait(220);
    await shot("math-tetrahedron-controls");
    const before = (await get()).dsl,
      apex = await position(h("A"));
    await drag(h("B"), 28, -10);
    await wait(340);
    const after = (await get()).dsl;
    assert.notEqual(after, before);
    assert.equal(after.replace(/^@let: turn = .*$/m, "@let: turn = 16.91"), before);
    await moved(h("A"), apex, 0, 0);
    await drag(h("Q"), 5, 24);
    await wait(360);
    const shrunk = (await get()).dsl;
    assert.notEqual(shrunk, after);
    assert.equal(shrunk.replace(/^@let: radius = .*$/m, "@let: radius = 6"), after);
    assert(shrunk.includes("Q: Division(A, C,"));
  },
  async mathLoci({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?math=mathLoci");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("P").waitFor();
    await h("P").hover();
    await direct.locator('[data-motion-track="locusP"]').waitFor();
    assert.equal(await direct.locator('[data-mid="locusP"]').count(), 0);
    const q = await position(h("Q")),
      p = await position(h("P"));
    const a = await get();
    await drag(h("P"), 41, 12);
    await wait(415);
    const b = await get();
    const withoutP = (s) => s.replace(/^P: PointOnPath.*$/m, "");
    assert.notEqual(b.dsl, a.dsl);
    assert.equal(withoutP(a.dsl), withoutP(b.dsl));
    await moved(h("Q"), q, 0, 0);
    const reached = await position(h("P"));
    assert(reached[0] > p[0] + 25);
    await shot("math-hidden-locus");
    await h("Q").click();
    await wait(215);
    await direct.locator('[data-motion-track="locusQ"]').waitFor();
    assert.equal(await direct.locator('[data-motion-track="locusP"]').count(), 0);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(325);
    assert.equal((await get()).dsl, a.dsl);
  },
  async mathSphere({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?math=mathSphere");
    const direct = page.locator(".mc-direct");
    const tool = (part) => direct.locator('[data-mid="sphere"][data-part="' + part + '"]');
    const radius = tool("radius");
    await radius.waitFor();
    const start = (await get()).dsl;
    await drag(radius, -35, 0);
    await wait(365);
    const size = (await get()).dsl;
    assert.notEqual(start, size);
    assert.equal(size.replace(/^@let: radius = .*$/m, "@let: radius = 3"), start);
    const focus = tool("lightFocus"),
      reach = tool("lightRadius");
    await focus.waitFor();
    const f = await position(focus);
    await drag(focus, -17, 19);
    await wait(350);
    await moved(focus, f, -17, 19);
    const lit = (await get()).dsl;
    assert.notEqual(size, lit);
    assert.equal(lit.replace(/^# light glow: .*$/m, "# light glow: 0.35 0.4 0.51"), size);
    await drag(reach, -40, 0);
    await wait(370);
    const narrow = (await get()).dsl;
    assert.notEqual(narrow, lit);
    await shot("math-sphere-light");
    await page.keyboard.press("ControlOrMeta+z");
    await wait(340);
    assert.equal((await get()).dsl, lit);
    const label = direct.locator('[data-mid="S"][data-part="label"]');
    const a = await position(label);
    await drag(label, 16, 5);
    await wait(390);
    await moved(label, a, 16, 5);
    assert.match((await get()).dsl, /originX\+[\d.]+\*radius\+[\d.]+\+\(/);
  },
  async mathCylinder({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?math=mathCylinder");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("B").click();
    await direct.locator('[data-motion-track="nearRim"]').waitFor();
    await direct.locator('[data-motion-track="farRim"]').waitFor();
    await wait(280);
    const before = (await get()).dsl;
    const [a, b, c, o] = await Promise.all(["A", "B", "C", "O"].map((id) => position(h(id))));
    await shot("math-cylinder-track");
    await drag(h("B"), -27, 9);
    await wait(350);
    const after = (await get()).dsl;
    assert.notEqual(after, before);
    assert.equal(after.replace(/^@let: turn = .*$/m, "@let: turn = -42"), before);
    const [x, y] = await position(h("B"));
    await moved(h("O"), o, 0, 0);
    await moved(h("A"), a, b[0] - x, b[1] - y);
    await moved(h("C"), c, x - b[0], y - b[1]);
    await h("B").click({button: "right"});
    await page.getByRole("menuitem", {name: "밑면 반지름만", exact: true}).click();
    await wait(185);
    await direct.locator("[data-motion-track]").waitFor({state: "detached"});
    await drag(h("B"), -16, -4);
    await wait(350);
    const radial = (await get()).dsl;
    assert.notEqual(after, radial);
    assert.equal(radial.replace(/^@let: radius = .*$/m, "@let: radius = 3"), after);
  },
  async mathCorner({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?figure=2026-JUN-math_geo-Q30-F01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("D").waitFor();
    const [a, b, c, d] = await Promise.all(["A", "B", "C", "D"].map((id) => position(h(id))));
    await drag(h("D"), -36, 24);
    await wait(340);
    await moved(h("D"), d, -36, 24);
    await moved(h("A"), a, 0, 24);
    await moved(h("C"), c, -36, 0);
    await moved(h("B"), b, 0, 0);
    const before = await get();
    await h("D").click({button: "right"});
    const base = page.getByRole("menuitem", {name: "너비만", exact: true});
    await base.waitFor();
    assert(Number(await base.locator(".mc-variable").textContent()) < 8);
    await wait(230);
    await shot("math-corner-inputs");
    await base.click();
    await wait(200);
    await drag(h("D"), -27, -14);
    await wait(280);
    await moved(h("D"), d, -63, 24);
    await moved(h("C"), c, -63, 0);
    await moved(h("B"), b, 0, 0);
    const sameExceptBase = (dsl) => dsl.replace(/^@let: base = .*$/m, "");
    assert.equal(sameExceptBase(before.dsl), sameExceptBase((await get()).dsl));
  },
  async mathPointKeys({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?math=mathCentroid");
    const direct = page.locator(".mc-direct");
    const h = handles(direct);
    await h("M").click();
    await wait(245);
    const m = await get();
    await page.keyboard.press("Shift+ArrowRight");
    await wait(420);
    let a = await get();
    assert.notEqual(m.dsl, a.dsl);
    assert.equal(m.x, a.x);
    assert.equal(m.y, a.y);
    const b = await position(h("B"));
    const c = await position(h("C"));
    await h("B").click({modifiers: ["Shift"]});
    await drag(h("M"), 23, -26);
    await wait(330);
    await shot("math-linked-pair");
    await moved(h("B"), b, 23, -26);
    await moved(h("C"), c, 23, -26);
    const before = (await get()).dsl;
    const [x, y] = await position(h("M"));
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y + 20, {steps: 4});
    await wait(180);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await wait();
    assert.equal((await get()).dsl, before);
  },
  async mathLocalMotion({page, get, drag, shot, wait}) {
    const code = `@version: "1.1.0"
@frame: x=-5, y=-4, width=10, height=8
@printWidthMm: 65
O: FreePoint(0,0)
U: FreePoint(-3,0)
P: Point3D(O, x=2, y=1, z=1)
V: VectorOffset(U, ux=0, uy=1, offset=1.6)
D: Division(U, O, m=2, n=1, kind=external)
a: Segment(O -> P)
b: Segment(U -> V)
---annotations---
av: Annotation(V, visible=true, pointSize=3)
ap: Annotation(P, visible=true, pointSize=3)
ad: Annotation(D, visible=true, pointSize=3)`;
    await page
      .getByLabel("JSON 파일 열기")
      .setInputFiles({name: "입력점.dsl", mimeType: "text/plain", buffer: Buffer.from(code)});
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const tool = (k) => direct.locator('[data-part="' + k + '"]');
    await h("P").waitFor();
    const p = await position(h("P"));
    await h("P").click();
    await tool("depth").waitFor();
    await shot("math-space-drivers");
    await drag(tool("depth"), 20, -20);
    await moved(h("P"), p, 20, -20);
    const next = await get();
    assert.match(next.dsl, /Point3D\(O, x=2, y=1\.\d+, z=1\)/);
    await h("V").click();
    await wait();
    await tool("direction").waitFor();
    const v = await position(h("V"));
    await drag(h("V"), 26, -30);
    await moved(h("V"), v, 0, -30);
    await shot("math-offset-drivers");
    await drag(tool("direction"), 45, 0);
    const after = await get();
    assert(!after.dsl.includes("ux=0, uy=1"));
    assert.match(after.dsl, /VectorOffset\(U, ux=/);
    const d = await position(h("D"));
    await drag(h("D"), -29, 17);
    await moved(h("D"), d, -29, 0);
    assert((await get()).dsl.includes("kind=external"));
  },
  async mathInvariant({page, drag, wait, get, shot}) {
    await page.goto("http://figure.test/?figure=2027-CSAT-math_common-Q14-F01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("P").click();
    await direct.locator('[data-mid="P"][data-motion="fixed"]').waitFor();
    const p = await position(h("P"));
    const q = await position(h("Q"));
    const original = (await get()).dsl;
    await h("R").click();
    await wait(360);
    await shot("math-invariant-drivers");
    await drag(h("R"), -8, -16);
    await wait(420);
    const dsl = (await get()).dsl;
    assert.notEqual(dsl, original);
    assert.equal(dsl.replace(/^@let: q = .*$/m, "@let: q = -1"), original);
    await moved(h("P"), p, 0, 0, 0.1);
    await moved(h("Q"), q, 0, 0, 0.1);
  },
  async mathFoot({page, drag, get, wait, shot}) {
    await page.goto("http://figure.test/?math=mathTriangle");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("H").waitFor();
    const [A, B, C, H] = await Promise.all(["A", "B", "C", "H"].map((id) => position(h(id))));
    await h("H").hover();
    await direct.locator('[data-motion-guide="H"]').waitFor();
    await drag(h("H"), 37, 17);
    await wait(220);
    await shot("math-constraint-foot");
    await moved(h("A"), A, 37, 0);
    await moved(h("H"), H, 37, 0);
    await moved(h("B"), B, 0, 0);
    await moved(h("C"), C, 0, 0);
    assert((await get()).dsl.includes("Projection(A onto B -> C)"));
    await page.keyboard.press("Control+z");
    await wait();
    await moved(h("H"), H, 0, 0);
  },
  async mathParents({page, drag, get, wait, shot}) {
    await page.goto("http://figure.test/?math=mathCentroid");
    const h = handles(page.locator(".mc-direct"));
    await h("M").waitFor();
    const [B, C, M] = await Promise.all(["B", "C", "M"].map((id) => position(h(id))));
    await drag(h("M"), -22, -19);
    await wait();
    await moved(h("M"), M, -22, -19);
    await moved(h("B"), B, -22, -19);
    await moved(h("C"), C, -22, -19);
    await h("M").click({button: "right"});
    await page.getByRole("menuitem", {name: "B만", exact: true}).waitFor();
    await wait(230);
    await shot("math-constraint-parents");
    await page.getByRole("menuitem", {name: "B만", exact: true}).click();
    const [x, y] = await position(h("M"));
    assert.equal(
      await page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.closest("[data-mid]")?.getAttribute("data-mid"),
        [x, y],
      ),
      "M",
    );
    await drag(h("M"), 19, -6);
    await wait();
    await moved(h("M"), M, -3, -25);
    await moved(h("B"), B, 16, -31);
    await moved(h("C"), C, -22, -19);
    assert((await get()).dsl.includes("MidPoint(B, C)"));
  },
  async mathParameterDrag({page, drag, get, wait, shot}) {
    await page.goto("http://figure.test/?figure=2028-SAMPLE-math_sample-Q17-F01");
    const h = handles(page.locator(".mc-direct"));
    await h("P").waitFor();
    const before = (await get()).dsl;
    await drag(h("P"), -12, 56);
    await wait(650);
    const after = (await get()).dsl;
    const input = (dsl) => dsl.replace(/^@let: a = .*$/m, "");
    assert.equal(input(after), input(before));
    const a = Number(after.match(/^@let: a = (.*)$/m)?.[1]);
    assert(a < 1.99 && a > 1.4, String(a));
    await h("P").hover();
    await wait(520);
    await shot("math-constraint-expression");
    await page.locator(".mc-inspector .mc-primary").click();
    const modal = page.locator(".ms-dialog");
    const P = handles(modal)("P");
    await P.waitFor();
    await wait(290);
    const p = await position(P);
    await drag(P, -12, 51);
    await wait(520);
    await shot("math-constraint-studio");
    assert((await position(P))[1] > p[1] + 18);
    await modal.getByRole("button", {name: "작도 실행 취소", exact: true}).click();
    await wait(350);
    await moved(P, p, 0, 0);
  },
};
