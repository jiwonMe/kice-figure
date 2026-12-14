import assert from "node:assert/strict";
const press = (p, name) => p.getByRole("button", {name, exact: true}).first().click();
const item = (p, name) => p.getByRole("menuitem", {name, exact: true}).first().click();
const field = (p) => p.getByRole("textbox", {name: "라벨 편집"});
const chosen = (p) => p.locator('[data-gizmo="seismicGrip"].multi-chosen').count();
const near = (a, b, tol = 0.001) => assert.ok(Math.abs(a - b) < tol, a + " ≠ " + b);
async function center(el) {
  const {x, y, width, height} = await el.boundingBox();
  return {x: x + width / 2, y: y + height / 2};
}
export default {
  async quakeMap({page, fresh, insert, wait, shot, last, h, drag}) {
    await fresh();
    await insert("세 관측소와 진앙");
    await h("진앙 위치").waitFor();
    const start = await last();
    await shot("quake-triple");
    await drag(h("진앙 위치"), -17, 16);
    const next = await last();
    for (const [i, s] of next.stations.entries()) {
      const o = start.stations[i];
      near(s.x, o.x);
      near(s.y, o.y);
      assert.notEqual(s.distance, o.distance);
    }
    const centerX = await center(h("진앙 위치"));
    await shot("quake-depth");
    await drag(h("진원 깊이"), 0, 12);
    const after = await last();
    after.stations.forEach((s, i) => assert.ok(s.distance > next.stations[i].distance));
    const post = await center(h("진앙 위치"));
    near(post.x, centerX.x, 1);
    near(post.y, centerX.y, 1);
    await page.keyboard.press("Escape");
    await wait();
    await drag(h("A 진원 거리"), -6, 1);
    const s = await last();
    assert.ok(s.stations[0].distance > after.stations[0].distance);
    assert.equal(s.stations[1].distance, after.stations[1].distance);
  },
  async quakeSection({page, fresh, insert, wait, shot, last, h, drag}) {
    await fresh();
    await insert("진원 단면");
    await h("진원 위치").waitFor();
    await shot("quake-section");
    const m = await last();
    await drag(h("지진파 각도"), 0, 11);
    const q = await last();
    near(q.distance, m.distance);
    assert.ok(q.angle > m.angle);
    await drag(h("진원 위치"), 14, -13);
    const next = await last();
    assert.notEqual(next.angle, q.angle);
    assert.notEqual(next.distance, q.distance);
    await shot("quake-source");
    await drag(h("진원 깊이"), 0, -7);
    const after = await last();
    const dx = (s) => s.distance * Math.cos((s.angle * Math.PI) / 180);
    near(dx(next), dx(after));
    assert.ok(after.distance < next.distance);
    await page.keyboard.down("Shift");
    await drag(h("진원 위치"), -6, -15);
    await page.keyboard.up("Shift");
    near((await last()).distance, after.distance);
    await wait();
  },
  async quakePair({page, fresh, insert, wait, shot, last, h, drag}) {
    await fresh();
    await insert("두 거리 원과 공통현");
    await h("수선의 발").waitFor();
    const p = await center(h("두 원의 교점"));
    await drag(h("수선의 발"), 20, -12);
    const a = await center(h("두 원의 교점"));
    near(a.x - p.x, 20, 2);
    near(a.y, p.y, 1);
    await drag(h("두 원의 교점"), 9, -13);
    await shot("quake-chord");
    await h("A 관측소").click();
    await h("B 관측소").click({modifiers: ["Shift"]});
    await wait();
    assert.equal(await chosen(page), 2);
    const before = (await last()).stations;
    await drag(h("A 관측소"), -12, 14);
    const [first, second] = (await last()).stations;
    near(first.x - before[0].x, second.x - before[1].x);
    near(first.y - before[0].y, second.y - before[1].y);
    assert.ok(first.y > before[0].y);
    await shot("quake-multiple");
  },
  async quakeInk({page, fresh, insert, wait, shot, last, h, drag}) {
    await fresh();
    await insert("관측소 배치");
    const a = await center(h("A 관측소"));
    const bar = page.locator(".quake-ink");
    await press(bar, "관측소 찍기");
    await page.keyboard.down("Shift");
    await page.mouse.click(a.x - 102, a.y + 81);
    await wait(260);
    await page.mouse.click(a.x + 116, a.y + 76);
    await page.keyboard.up("Shift");
    await press(bar, "관측 도구 완료");
    await wait();
    const placed = await last();
    assert.equal(placed.stations.length, 3);
    await press(bar, "진앙 찾기");
    await h("진앙 위치").waitFor();
    await shot("quake-start");
    const original = await last();
    await press(bar, "도판 안에 맞추기");
    await wait();
    const inside = await last();
    for (const [i, s] of inside.stations.entries()) {
      const r = s.distance * inside.kmScale;
      near(s.distance, original.stations[i].distance);
      assert.ok(Math.min(s.x, s.y, inside.width - s.x, inside.height - s.y) > r);
    }
    await shot("quake-fitted");
    const linked = await last();
    assert.deepEqual(linked.construction.stations, ["A", "B", "C"]);
    await h("B 관측소").click({button: "right"});
    await item(page, "관측 정보 상자 추가");
    await h("B 관측 정보").waitFor();
    const before = await last();
    assert.ok(before.stations[1].card.text.includes("{거리}"));
    await drag(h("B 관측 정보"), 15, 12);
    const after = await last();
    assert.ok(after.stations[1].card.dx > before.stations[1].card.dx);
    await h("B 관측소").click();
    await h("C 관측소").click({modifiers: ["ControlOrMeta"]});
    await wait();
    assert.equal(await chosen(page), 2);
    await h("C 관측소").click({button: "right"});
    await item(page, "두 관측소로 공통현 작도");
    await wait();
    assert.deepEqual((await last()).construction.stations, ["B", "C"]);
    await h("수선의 발").waitFor();
  },
  async quakeDraw({page, fresh, insert, wait, shot, last, h}) {
    await fresh();
    await insert("seismicStations");
    const a = await center(h("A 관측소")),
      bar = page.locator(".quake-ink");
    await press(bar, "거리 원 그리기");
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(a.x, a.y - 79, {steps: 7});
    await shot("quake-drawing");
    await page.mouse.up();
    await wait();
    let m = await last();
    assert.equal(m.stations.length, 1);
    const s = m.stations[0];
    assert.ok(s.distance > 0);
    near(s.bearing, 90, 1);
    await press(bar, "거리 원 그리기");
    await page.mouse.move(a.x + 85, a.y);
    await page.mouse.down();
    await page.mouse.move(a.x + 130, a.y + 66, {steps: 7});
    await page.mouse.up();
    await wait();
    m = await last();
    assert.equal(m.stations.length, 2);
    assert.ok(m.stations[1].distance > 0);
    await press(bar, "공통현 작도");
    await h("두 원의 교점").waitFor();
    await h("A 관측소").click();
    await page.keyboard.press("ControlOrMeta+d");
    await wait();
    const next = await last();
    assert.equal(next.stations.length, 3);
    assert.deepEqual(next.construction.stations, ["A", "B"]);
    await page.keyboard.press("Delete");
    await wait();
    assert.equal((await last()).stations.length, 2);
    await page.mouse.click(a.x - 100, a.y - 95, {button: "right"});
    await item(page, "여기에 관측소 추가");
    await wait();
    const c = (await last()).stations[2];
    assert.ok(c.x < s.x && c.y < s.y);
  },
  async quakeSheet({page, fresh, insert, wait, shot, last, h}) {
    await fresh();
    await insert("seismicStations");
    await press(page, "데이터");
    await press(page, "시트 확대");
    const dialog = page.locator('[role="dialog"].sheet-dialog');
    const entry = dialog.getByLabel("A1 이름");
    await entry.click();
    await entry.evaluate((e) => {
      const t = new DataTransfer();
      t.setData("text/plain", "서울\t70\t180\t31km\t125°\n대전\t218\t174\t34\t20\n인천\t130\t75\t21\t90");
      e.dispatchEvent(new ClipboardEvent("paste", {clipboardData: t, bubbles: true, cancelable: true}));
    });
    await wait(420);
    await shot("quake-sheet");
    await page.keyboard.press("Escape");
    await wait();
    const m = await last();
    assert.equal(m.stations.length, 3);
    assert.deepEqual(
      m.stations.map((s) => s.label.text),
      ["서울", "대전", "인천"],
    );
    assert.deepEqual(
      m.stations.map((s) => s.distance),
      [31, 34, 21],
    );
    await press(page, "속성");
    await press(page.locator(".quake-ink"), "진앙 찾기");
    await h("진앙 위치").waitFor();
    await shot("quake-named");
  },
  async quakeNotes({page, wait, h, drag, shot, get}) {
    await page.goto("http://figure.test/?figure=2025-JUN-earth2-Q13-F01");
    await h("B 관측 정보").waitFor();
    await shot("quake-information");
    await h("B 관측 정보").dblclick();
    await field(page).waitFor();
    const raw = await field(page).inputValue();
    assert.ok(raw.includes("{거리}"));
    await field(page).fill(raw.replace("10km", "11km").replace("10 km", "11 km"));
    await page.keyboard.press("ControlOrMeta+Enter");
    await wait(300);
    const m = await get();
    assert.match(m.stations[1].card.text, /11/);
    await drag(h("B 진원 거리"), 0, -9);
    await wait();
    const next = await get();
    assert.ok(next.stations[1].distance > 36);
    assert.match(next.stations[1].card.text, /\{거리\}/);
    await h("A 관측소 라벨", ".part-outline").dblclick();
    await field(page).fill("가");
    await page.keyboard.press("Enter");
    await wait();
    assert.equal((await get()).stations[0].label.text, "가");
  },
  async quakeCandidates({page, wait, h, drag, shot, get}) {
    await page.goto("http://figure.test/?figure=2024-SEP-earth2-Q11-F01");
    await h("1번 진앙 후보").waitFor();
    const a = await center(h("1번 진앙 후보")),
      b = await center(h("2번 진앙 후보"));
    await drag(h("2번 진앙 후보"), 14, 4);
    const u = await center(h("1번 진앙 후보")),
      v = await center(h("2번 진앙 후보"));
    near(a.x + b.x, u.x + v.x, 1);
    near(a.y + b.y, u.y + v.y, 1);
    near(v.x - b.x, 14, 1);
    assert.ok((await get()).candidates.distance > 20);
    await page.keyboard.down("Alt");
    const before = await get();
    await drag(h("1번 진앙 후보"), 20, 12);
    await page.keyboard.up("Alt");
    const after = await get();
    near(after.candidates.distance, before.candidates.distance);
    assert.notEqual(after.candidates.bearing, before.candidates.bearing);
    await shot("quake-candidates");
  },
};
