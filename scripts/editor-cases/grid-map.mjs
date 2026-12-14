import assert from "node:assert/strict";
const grip = (p, label) => p.locator('g[data-gizmo="gridGrip"][aria-label="' + label + '"]');
const cell = (p, i, r, c) => grip(p, i + "번 지도 " + r + "행 " + c + "열");
const editing = (p) => p.getByRole("textbox", {name: "라벨 편집"});
const press = (p, label) => p.getByRole("button", {name: label, exact: true}).first().click();
const count = async (p) => p.locator('[data-gizmo="gridGrip"].multi-chosen').count();
async function sweep(page, start, end) {
  const a = await start.boundingBox(),
    b = await end.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, {steps: 7});
  await page.mouse.up();
}
export default {
  async gridSymbols({page, fresh, insert, last, wait, shot, h, drag}) {
    await fresh();
    await insert("격자 지도 비교");
    const a = cell(page, 2, 1, 2);
    await a.waitFor();
    await shot("grid-gallery");
    await a.click({button: "right"});
    await page.getByRole("menuitem", {name: "모든 지도에 기준점"}).click();
    await wait(360);
    const before = await last();
    assert.equal(before.panels.length, 3);
    assert.deepEqual(before.targets.at(-1), {c: 1.5, r: 0.5});
    await h("기준점 반지름").waitFor();
    await drag(h("기준점 반지름"), 6, 0);
    assert((await last()).targetRadius > 5);
    await page.keyboard.press("Delete");
    await wait(320);
    assert.deepEqual((await last()).targets, [{c: 2, r: 2}]);
    await grip(page, "1번 지도 제목").dblclick();
    await editing(page).fill("(가) 해발 고도");
    await page.keyboard.press("Enter");
    await wait();
    assert.equal((await last()).panels[0].title, "(가) 해발 고도");
    await drag(h("제목 글자 크기"), 0, -3);
    assert((await last()).titleSize > before.titleSize);
    await page.keyboard.press("Escape");
    await wait();
    await drag(h("축척 위치"), 0, 6);
    assert((await last()).scale.offset > 8);
  },
  async gridPaint({page, fresh, insert, last, wait, shot}) {
    await fresh();
    await insert("빈 격자 지도");
    const a = cell(page, 1, 1, 1);
    const b = cell(page, 1, 3, 2);
    await sweep(page, a, b);
    await wait();
    assert.equal(await count(page), 6);
    await page.locator(".grid-batch").getByRole("button", {name: "사선 채우기"}).click();
    await wait();
    await page.locator(".grid-batch").getByRole("button", {name: "A부터"}).click();
    await wait();
    const p = (await last()).panels[0];
    assert.deepEqual(
      p.fills,
      Array.from({length: 3}, () => ["hatch", "hatch"]),
    );
    assert.deepEqual(p.values, [
      ["A", "B"],
      ["C", "D"],
      ["E", "F"],
    ]);
    await shot("grid-paint");
    await b.click({button: "right"});
    await page.getByRole("menuitem", {name: "칸 내용만 지우기"}).click();
    await wait();
    const q = (await last()).panels[0];
    assert.equal(q.values.length, 0);
    assert.deepEqual(q.fills, p.fills);
    await a.click();
    await press(page, "선택 지도 복제");
    await wait();
    assert.equal((await last()).panels.length, 2);
    await a.click({button: "right"});
    await page.getByRole("menuitem", {name: "다른 지도의 같은 칸 선택"}).click();
    await wait();
    assert.equal(await count(page), 2);
    await page.locator(".grid-batch").getByRole("button", {name: "검정 채우기"}).click();
    await wait();
    assert.deepEqual(
      (await last()).panels.map((p) => p.fills[0][0]),
      ["black", "black"],
    );
  },
  async gridInk({page, fresh, insert, last, wait, shot, drag, h}) {
    await fresh();
    await insert("빈 격자 지도");
    const a = cell(page, 1, 1, 1);
    await a.waitFor();
    const box = await a.boundingBox();
    const at = (c, r, click = true) =>
      page.mouse[click ? "click" : "move"](box.x + c * box.width, box.y + r * box.height);
    const tool = (name) => page.locator(".grid-ink").getByRole("button", {name, exact: true}).click();
    await tool("칠하기");
    await tool("가로줄 채우기");
    await at(1.4, 2.5, false);
    await page.mouse.down();
    await at(2.4, 3.4, false);
    await shot("grid-brush");
    await page.mouse.up();
    await wait();
    assert.deepEqual((await last()).panels[0].fills, [[], [], ["", "lines", "lines"], ["", "lines", "lines"]]);
    await tool("분포점");
    await at(1.2, 1.2);
    await wait();
    await at(1.6, 1.74);
    await wait();
    assert.equal((await last()).panels[0].dots.length, 2);
    await tool("기준점");
    await at(3.01, 1.97);
    await wait();
    assert.deepEqual((await last()).targets, [{c: 3, r: 2}]);
    await tool("등고선");
    await at(0.01, 2.52);
    await at(1.5, 2.3);
    await at(3.5, 3.6);
    await at(4.985, 3.72);
    await page.keyboard.press("Enter");
    await wait(360);
    const mark = await last();
    assert.equal(mark.panels[0].contours[0].knots.length, 4);
    const key = "1번 지도 등고선 L1 제어점 2";
    await h(key).waitFor();
    await shot("grid-contours");
    await drag(h(key), 4, -20);
    const updated = await last();
    assert(updated.panels[0].contours[0].knots[1].y < mark.panels[0].contours[0].knots[1].y);
    await tool("도로");
    await at(2.98, 1.4);
    await wait();
    assert.deepEqual((await last()).road, {axis: "x", at: 3});
  },
  async gridSheet({page, fresh, insert, last, wait, shot, drag, h}) {
    await fresh();
    await insert("빈 격자 지도");
    await press(page, "데이터");
    await press(page, "시트 확대");
    const dialog = page.locator('[role="dialog"].sheet-dialog');
    await dialog.getByLabel("B2 B").click();
    await dialog.getByLabel("B2 B").evaluate((e) => {
      const t = new DataTransfer();
      t.setData("text/plain", "100\t200\n300\t400");
      e.dispatchEvent(new ClipboardEvent("paste", {clipboardData: t, bubbles: true, cancelable: true}));
    });
    await wait(360);
    await shot("grid-sheet");
    await page.keyboard.press("Escape");
    await wait();
    const p = (await last()).panels[0];
    assert.deepEqual(p.values, [[], ["", "100", "200"], ["", "300", "400"]]);
    await press(page, "속성");
    await press(page, "빈 지도 추가");
    await wait();
    let m = await last();
    assert.deepEqual(
      m.panels.map((q) => q.values?.[2]?.[2]),
      ["400", undefined],
    );
    await press(page, "앞으로 이동");
    await wait();
    assert.equal((await last()).panels[1].values[2][2], "400");
    await page.keyboard.press("Escape");
    await wait();
    await drag(h("열 수 조절"), 110, 0);
    m = await last();
    assert(m.columns > 5);
    assert.equal(m.panels[1].values[2][2], "400");
    await page.keyboard.press("ControlOrMeta+z");
    await wait();
    assert.equal((await last()).columns, 5);
  },
  async gridCells({page, fresh, insert, wait, shot, last}) {
    await fresh();
    await insert("빈 격자 지도");
    const a = cell(page, 1, 2, 2),
      b = cell(page, 1, 3, 3);
    await a.waitFor();
    await shot("grid-blank");
    await a.dblclick();
    await editing(page).fill("42");
    await page.keyboard.press("Tab");
    await wait(300);
    assert.equal(await editing(page).inputValue(), "");
    await editing(page).fill("A");
    await page.keyboard.press("Enter");
    await wait();
    assert.deepEqual((await last()).panels[0].values, [[], ["", "42", "A"]]);
    await b.click();
    await page.keyboard.press("8");
    await editing(page).waitFor();
    assert.equal(await editing(page).inputValue(), "8");
    await page.keyboard.press("Escape");
    await sweep(page, a, b);
    await wait();
    assert.equal(await count(page), 4);
    await cell(page, 1, 1, 1).click({modifiers: ["Shift"]});
    await cell(page, 1, 4, 4).click({modifiers: ["ControlOrMeta"]});
    await wait();
    assert.equal(await count(page), 6);
    await shot("grid-range");
    await page.keyboard.press("Delete");
    await wait();
    assert.equal((await last()).panels[0].values?.length ?? 0, 0);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(360);
    assert.equal((await last()).panels[0].values[1][2], "A");
    await cell(page, 1, 5, 4).click();
    await page.evaluate(() => {
      const t = new DataTransfer();
      t.setData("text/plain", "11\t12\t13\n14\t15\t16\n");
      window.dispatchEvent(new ClipboardEvent("paste", {clipboardData: t, bubbles: true, cancelable: true}));
    });
    await wait(330);
    const m = await last();
    assert.deepEqual([m.rows, m.columns], [6, 6]);
    assert.equal(m.panels[0].values[5][5], "16");
  },
  async gridShared({page, wait, get, drag, h, shot}) {
    await page.goto("http://figure.test/?figure=2027-SEP-hangukji-Q04-F01");
    await grip(page, "공통 기준점 1").first().waitFor();
    await shot("grid-drone");
    assert.equal(await grip(page, "공통 기준점 1").count(), 3);
    await drag(grip(page, "공통 기준점 1").nth(1).locator(".handle-target"), 35, -12);
    let m = await get();
    assert(m.targets[0].c > 2);
    assert.equal(m.targets.length, 1);
    const pts = await grip(page, "공통 기준점 1").evaluateAll((list) => list.map((e) => e.getBoundingClientRect().top));
    assert(pts.every((v) => Math.abs(v - pts[0]) < 0.01));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(340);
    assert.deepEqual((await get()).targets, [{c: 2, r: 2}]);
    await drag(h("1번 지도 분포점 1"), 16, 2);
    m = await get();
    assert(m.panels[0].dots[0].c > 0.25);
    assert.equal(m.panels[0].dots.length, 16);
    assert.deepEqual(m.targets, [{c: 2, r: 2}]);
    await cell(page, 2, 2, 3).dblclick();
    await editing(page).fill("㉠");
    await page.keyboard.press("Enter");
    await wait();
    assert.equal((await get()).panels[1].values[1][2], "㉠");
  },
  async gridRoad({page, wait, get, drag, h, shot}) {
    await page.goto("http://figure.test/?figure=2023-JUN-hangukji-Q01-F01");
    await h("공통 도로 위치").waitFor();
    await shot("grid-roads");
    const a = await get();
    await drag(h("공통 도로 위치"), -44, 0);
    const b = await get();
    assert(b.road.at < 4);
    assert.deepEqual(b.panels, a.panels);
    await drag(h("도로 너비"), 6, 0);
    assert((await get()).road.width > a.road.width);
    await page.keyboard.press("Escape");
    await wait();
    await drag(h("가로 칸 크기"), 35, 0);
    let m = await get();
    assert(m.cellWidth > a.cellWidth);
    assert.equal(m.cellHeight, a.cellHeight);
    await cell(page, 1, 1, 1).dblclick();
    await editing(page).fill("81");
    await page.keyboard.press("Enter");
    await wait();
    m = await get();
    assert.deepEqual(m.panels[0].values[0], [81, 33, 32, 33, 34]);
    assert.equal(m.panels[1].values[0][0], 20);
  },
};
