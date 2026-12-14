import assert from "node:assert/strict";
const press = (p, name) => p.getByRole("button", {name, exact: true}).first().click();
const menu = (p, name) => p.getByRole("menuitem", {name, exact: true}).first().click();
const near = (a, b, t = 0.001) => assert.ok(Math.abs(a - b) < t, a + " ≠ " + b);
async function center(el) {
  const {x, y, width, height} = await el.boundingBox();
  return {x: x + width / 2, y: y + height / 2};
}
async function pathPoint(el, t = 0.5) {
  return el.evaluate((s, t) => {
    const {x, y} = s.getPointAtLength(s.getTotalLength() * t).matrixTransform(s.getScreenCTM());
    return {x, y};
  }, t);
}
const label = (page) => page.getByRole("textbox", {name: "라벨 편집"});
const bar = (page) => page.locator(".profile-ink");
export default {
  async profileBlank({page, fresh, insert, wait, shot, last, h, drag}) {
    await fresh();
    await insert("빈 지형 단면");
    await h("A 지점").waitFor();
    await shot("profile-empty");
    const a = await center(h("A 지점")),
      b = await center(h("B 지점")),
      w = b.x - a.x;
    await press(bar(page), "지점 찍기");
    await page.keyboard.down("Shift");
    await page.mouse.click(a.x + w * 0.31, a.y - w * 0.32);
    await wait(360);
    await page.mouse.move(a.x + w * 0.68, a.y - w * 0.24);
    await wait();
    await shot("profile-create");
    await page.mouse.click(a.x + w * 0.68, a.y - w * 0.24);
    await page.keyboard.up("Shift");
    await press(bar(page), "완료");
    await wait();
    const placed = await last();
    assert.deepEqual(
      placed.points.map((p) => p.id),
      ["A", "C", "D", "B"],
    );
    await h("C 지점").click();
    await h("D 지점").click({modifiers: ["ControlOrMeta"]});
    await wait();
    await shot("profile-multi");
    assert.equal(await page.locator('[data-gizmo="profileGrip"].multi-chosen').count(), 2);
    await drag(h("D 지점"), -9, 19);
    const moved = await last();
    const d = moved.points[1].at - placed.points[1].at;
    assert.ok(d < 0);
    near(d, moved.points[2].at - placed.points[2].at);
    near(
      moved.points[1].elevation - placed.points[1].elevation,
      moved.points[2].elevation - placed.points[2].elevation,
    );
    await h("D 지점").click({button: "right"});
    await menu(page, "마지막 지점에 고도 맞추기");
    await wait();
    const aligned = await last();
    near(aligned.points[1].elevation, aligned.points[2].elevation);
    await press(bar(page), "높이 치수선");
    await wait();
    const n = await last();
    assert.equal(n.points.filter((s) => s.measure?.kind === "dimension").length, 2);
    await page.keyboard.press("ControlOrMeta+z");
    await wait();
    assert.equal((await last()).points.filter((s) => s.measure).length, 0);
  },
  async profileSite({page, fresh, insert, h, drag, last, shot, wait}) {
    await fresh();
    await insert("산을 넘는 바람");
    await h("B 지점").waitFor();
    await shot("profile-hill");
    await h("B 지점").click();
    await shot("profile-peak");
    const start = await last();
    await drag(h("B 지점"), -12, 24);
    const m = await last();
    assert.ok(m.points[1].elevation < start.points[1].elevation);
    assert.ok(m.points[1].at < start.points[1].at);
    await drag(h("B 왼쪽 기울기"), 8, 12);
    assert.ok((await last()).points[1].incoming.rise > 0);
    await h("B 지점").click({button: "right"});
    await menu(page, "지점에 고도선 연결");
    await wait();
    const height = (await last()).points[1].elevation;
    await drag(h("고도선 1"), 0, 14);
    const changed = await last();
    assert.equal(changed.levels[0].site, "B");
    assert.ok(changed.points[1].elevation < height);
    assert.equal(Number.isInteger(changed.points[1].elevation), true);
    await h("B 높이 라벨", ".part-outline").dblclick();
    await label(page).waitFor();
    assert.equal(await label(page).inputValue(), "{고도} m");
    await label(page).fill("H = {고도} m");
    await page.keyboard.press("ControlOrMeta+Enter");
    await wait(310);
    assert.equal((await last()).points[1].measure.label.text, "H = {고도} m");
    await shot("profile-dimension");
  },
  async profileWind({page, wait, h, drag, shot, get}) {
    await page.goto("http://figure.test/?figure=2025-CSAT-earth2-Q19-F01");
    const pick = page.locator(".pf-hit.pf-wind");
    await pick.first().waitFor();
    assert.equal(await pick.count(), 9);
    const before = await get();
    const q = await pathPoint(pick.nth(3));
    await page.mouse.click(q.x, q.y);
    await wait();
    await shot("profile-wind");
    await drag(h("바람 4 간격"), 0, -11);
    const next = await get();
    assert.ok(next.points[0].arrows[3].gap > before.points[0].arrows[3].gap);
    assert.deepEqual(next.points[0].arrows[0], before.points[0].arrows[0]);
    await drag(h("바람 4 머리"), -12, 8);
    assert.notEqual((await get()).points[0].arrows[3].start, next.points[0].arrows[3].start);
    await press(bar(page), "풍향 반전");
    await wait();
    assert.equal((await get()).wind.direction, "right");
    const line = page.locator(".pf-hit.pf-slope").first();
    const target = await pathPoint(line, 0.41);
    await page.mouse.dblclick(target.x, target.y);
    await wait(340);
    assert.equal((await get()).points.length, 6);
    assert.equal(await pick.count(), 9);
  },
  async profileSheet({page, fresh, insert, wait, h, last, shot}) {
    await fresh();
    await insert("flatProfile");
    await press(page, "데이터");
    await press(page, "시트 확대");
    const entry = page.locator('[role="dialog"].sheet-dialog').getByLabel("A1 이름");
    await entry.click();
    await entry.evaluate((el) => {
      const t = new DataTransfer();
      t.setData("text/plain", "가\t5%\t0\t30℃\n나\t32%\t1240m\t\n다\t58%\t430\t\n라\t79%\t1610\t\n마\t97%\t0\t32℃");
      el.dispatchEvent(new ClipboardEvent("paste", {clipboardData: t, bubbles: true, cancelable: true}));
    });
    await wait(420);
    await shot("profile-sheet");
    await page.keyboard.press("Escape");
    await wait();
    const made = await last();
    assert.deepEqual(
      made.points.map((p) => p.elevation),
      [0, 1240, 430, 1610, 0],
    );
    await press(page, "속성");
    const a = await center(h("A 지점")),
      c = await center(h("C 지점"));
    await press(bar(page), "바람 그리기");
    await page.mouse.move(a.x + 8, a.y - 5);
    await page.mouse.down();
    await page.mouse.move(c.x - 14, c.y - 9, {steps: 9});
    await wait();
    await shot("profile-brush");
    await page.mouse.up();
    await wait(340);
    const wind = await last();
    assert.equal(wind.wind.direction, "right");
    assert.equal(wind.points[0].arrows[0].endSite, "B");
    assert.equal(await page.locator(".pf-hit.pf-wind").count(), 1);
    await h("A 관측값 라벨", ".part-outline").dblclick();
    await label(page).fill("31℃");
    await page.keyboard.press("ControlOrMeta+Enter");
    await wait(320);
    assert.equal((await last()).points[0].note.text, "31℃");
    await shot("profile-painted");
  },
};
