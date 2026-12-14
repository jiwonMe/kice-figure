import assert from "node:assert/strict";
const grip = (p, name) => p.locator('g[data-gizmo="kitGrip"][aria-label="' + name + '"]');
const fields = (page) => page.getByRole("textbox", {name: "라벨 편집"});
const click = (page, key) => page.getByRole("button", {name: key, exact: true}).first().click();
export default {
  async kitChairs({page, wait, get, shot, drag, h}) {
    await page.goto("http://figure.test/?figure=2025-JUN-math_prob-Q27-F01");
    const chair = (i) => grip(page, "의자 " + i);
    await chair(1).locator("polygon.handle-target").waitFor();
    const initial = await get();
    await drag(h("의자 전체 크기"), -8, 0);
    const enlarged = await get();
    assert(enlarged.size > initial.size);
    for (const [i, q] of enlarged.items.entries()) {
      assert(Math.abs(q.size - (initial.items[i].size * enlarged.size) / initial.size) < 0.001);
    }
    await page.keyboard.press("ControlOrMeta+z");
    await wait(380);
    assert.deepEqual(await get(), initial);
    await chair(4).click();
    await page.getByText("등받이 뒤쪽입니다.", {exact: false}).waitFor();
    await chair(5).click({modifiers: ["Shift"]});
    await wait();
    assert.equal(await page.locator('[data-gizmo="kitGrip"].multi-chosen').count(), 2);
    await chair(5).click({button: "right"});
    await page.getByRole("menuitem", {name: "의자 180° 돌리기"}).click();
    await wait(380);
    const flipped = await get();
    for (const [i, item] of flipped.items.entries()) {
      if (i === 3 || i === 4) assert.equal(Math.abs(item.angle - initial.items[i].angle), 180);
      else assert.deepEqual(item, initial.items[i]);
    }
    await page.keyboard.press("ControlOrMeta+z");
    await wait(380);
    assert.deepEqual(await get(), initial);
    await chair(1).click();
    await wait(170);
    await shot("kit-chair-rotation");
    const rotate = h("의자 1 회전");
    const r = await rotate.boundingBox(),
      f = await h("의자 1 글자 크기").boundingBox();
    assert(Math.hypot(r.x + r.width / 2 - f.x - f.width / 2, r.y + r.height / 2 - f.y - f.height / 2) > 24);
    await page.keyboard.down("Shift");
    await drag(rotate, 32, -12);
    await page.keyboard.up("Shift");
    const moved = await get();
    assert.notEqual(moved.items[0].angle, initial.items[0].angle);
    assert.equal((moved.items[0].angle % 15) + 0, 0);
    await chair(2).dblclick();
    await fields(page).fill("9");
    await fields(page).press("Enter");
    await wait(280);
    assert.equal((await get()).items[1].text, "9");
    await chair(1).click();
    await chair(2).click({modifiers: ["Control"]});
    await chair(2).click({button: "right"});
    await page.getByRole("menuitem", {name: "선택한 항목 채우기"}).hover();
    await page.getByRole("menuitem", {name: "검정"}).click();
    await wait(230);
    const colored = await get();
    assert(colored.items.slice(0, 2).every((q) => q.shade === "ink"));
    assert(colored.items.slice(2).every((q) => !q.shade));
    await shot("kit-chair-multiple");
  },
  async kitNormal({page, insert, shot, wait, last}) {
    await insert("표준정규분포표");
    const n = page.locator(".canvas-properties").getByLabel("캔버스 z 간격");
    await n.waitFor({timeout: 16000});
    await shot("kit-normal");
    await n.fill("0.2");
    await n.press("Enter");
    await wait(270);
    const first = await last();
    assert.equal(first.rows[2].cells[0], "0.7");
    assert.equal(first.rows[2].cells[1], "0.258");
    await page.locator(".right").getByLabel("행별 z값").fill("0.1, 0.6, 1.5");
    await page.getByRole("button", {name: "확률 다시 계산", exact: true}).click();
    await wait(300);
    const changed = await last();
    assert.deepEqual(
      changed.rows.slice(1).map((q) => q.cells[1]),
      ["0.040", "0.226", "0.433"],
    );
    assert.equal(await page.locator(".drawing svg").getByText("$z$").count(), 0);
    await shot("kit-normal-recalculated");
  },
  async kitFormula({page, insert, shot, last, wait}) {
    await insert("숫자 카드");
    const part = grip(page, "카드 1");
    await part.dblclick();
    await fields(page).fill("$\\sqrt{2}$");
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () => document.querySelectorAll(".drawing .mark-path path").length > 12,
      {},
      {timeout: 12000},
    );
    await wait(420);
    const data = await last();
    assert.equal(data.items[0].text, "$\\sqrt{2}$");
    await shot("kit-formula");
    await part.dblclick();
    assert.equal(await fields(page).inputValue(), "$\\sqrt{2}$");
    await page.keyboard.press("Escape");
  },

  async kitMatrix({page, insert, shot, drag, last, wait, h}) {
    await insert("행·열 카드");
    await grip(page, "카드 1").waitFor();
    await shot("kit-matrix");
    await grip(page, "카드 1").dblclick();
    await fields(page).fill("1/2");
    await page.keyboard.press("Tab");
    await wait(320);
    await fields(page).fill("나");
    await page.keyboard.press("Enter");
    await wait();
    const edited = await last();
    assert.equal(edited.items[0].text, "1/2");
    assert.equal(edited.items[1].text, "나");
    await page.keyboard.press("Escape");
    await wait();
    await drag(h("가로 간격"), 14, 0);
    const larger = await last();
    assert(larger.gapX > edited.gapX);
    await grip(page, "열 추가·줄이기").click();
    await wait();
    assert.equal((await last()).items.length, 12);
    await grip(page, "행 추가·줄이기").click();
    await wait();
    assert.equal((await last()).items.length, 16);
    await grip(page, "카드 1").click();
    await shot("kit-selected");
    await drag(h("카드 1 회전"), 16, 4);
    const turn = await last();
    assert(turn.items[0].angle > 1);
    await drag(h("카드 1 크기"), 10, 9);
    assert((await last()).items[0].size > turn.size);
    await grip(page, "카드 1 뒤집기").click();
    await wait();
    assert((await last()).items[0].back);
  },
  async kitTiles({page, insert, shot, last, wait, drag, h}) {
    await insert("타일 배치");
    const t = (i) => grip(page, "타일 " + i);
    await t(1).click();
    await t(2).click({modifiers: ["Shift"]});
    await t(3).click({modifiers: ["Control"]});
    await wait();
    assert.equal(await page.locator('[data-gizmo="kitGrip"].multi-chosen').count(), 3);
    await drag(h("타일 1"), -31, -21);
    const moved = await last();
    for (const q of moved.items.slice(0, 3)) {
      assert(q.dx < 0 && q.dy < 0);
      assert.equal(q.dx, moved.items[0].dx);
    }
    assert.equal(moved.items[3].dx, undefined);
    await t(2).click({button: "right"});
    await page.getByRole("menuitem", {name: "선택한 항목 채우기"}).hover();
    await page.getByRole("menuitem", {name: "검정"}).click();
    await wait();
    const colored = await last();
    assert(colored.items.slice(0, 3).every((a) => a.shade === "ink"));
    await page.keyboard.press("Control+d");
    await wait(280);
    assert.equal((await last()).items.length, 19);
    await page.keyboard.press("Control+z");
    await wait();
    assert.equal((await last()).items.length, 16);
    await shot("kit-tiles");
  },
  async kitContainer({page, insert, shot, last, wait, drag, h}) {
    await insert("공 주머니");
    await grip(page, "공 2").waitFor();
    await shot("kit-pouch");
    const before = await last();
    await drag(h("주머니 폭"), 21, 0);
    const width = await last();
    assert(width.width > before.width && width.size === before.size);
    await grip(page, "공 개수").click();
    await wait(250);
    assert.equal((await last()).items.length, 4);
    await drag(h("공 2"), -17, 6);
    const after = await last();
    assert(after.items[1].dx < 0);
    await click(page, "안에 맞춤");
    await wait();
    assert.equal((await last()).items[1].dx, undefined);
    await page.getByLabel("카드·공 데이터").fill("가\t나\n1\t2");
    await click(page, "배열에 적용");
    await wait();
    assert.deepEqual(
      (await last()).items.map((q) => q.text),
      ["가", "나", "1", "2"],
    );
    await shot("kit-pouch-text");
  },
  async kitRing({page, insert, shot, last, wait, drag, h}) {
    await insert("원탁 좌석");
    await grip(page, "좌석 1").waitFor();
    await shot("kit-ring");
    const m = await last();
    await drag(h("둘레 회전과 반지름"), 13, -15);
    const n = await last();
    assert(n.start !== -90 && n.radius !== m.radius);
    await drag(h("원형 배치 높이"), 0, -22);
    assert((await last()).squash < 1);
    await insert("동전 던지기");
    await grip(page, "동전 1").click();
    await grip(page, "동전 1 뒤집기").click();
    await wait();
    assert.equal((await last()).items[0].caption, "뒷면");
    await insert("주사위");
    await grip(page, "주사위 1").click();
    await grip(page, "윗면 눈").click();
    await wait();
    assert.deepEqual((await last()).faces, [2, 4, 5]);
  },
};
