import assert from "node:assert/strict";
const end = "경로 1 도착지",
  via = "경로 1 경유지 1";
const press = (p, name) => p.getByRole("button", {name, exact: true}).first().click();
const menu = (p, name) => p.getByRole("menuitem", {name, exact: true}).first().click();
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.001, a + " ≠ " + b);
async function edit(page, el, text, before) {
  await el.dblclick();
  const box = page.getByRole("textbox", {name: "라벨 편집"});
  await box.waitFor();
  assert.equal(await box.inputValue(), before);
  await box.fill(text);
  await page.keyboard.press("ControlOrMeta+Enter");
  await box.waitFor({state: "hidden"});
  await page.waitForTimeout(280);
}
export default {
  async sectionLegend({page, fresh, insert, h, wait, shot, last, drag}) {
    await fresh();
    await insert("측선 범례");
    const pad = h("범례 좌우 여백");
    await pad.waitFor({timeout: 4300});
    const m = await last();
    assert.equal(m.rows[0].stops.length, 2);
    await shot("section-key");
    await drag(pad, 23, 0);
    assert((await last()).line.frame.paddingX > m.line.frame.paddingX);
    const target = page
      .getByRole("button", {name: /경로 1 지점명 시점/})
      .first()
      .locator(".part-outline")
      .first();
    await edit(page, target, "시점", "시점\n또는\n종점");
    assert.equal((await last()).rows[0].stops[0].caption.text, "시점");
    await page.getByText("측선 점선", {exact: true}).locator("..").getByText("On", {exact: true}).click();
    await wait(300);
    assert.equal((await last()).line.dash.length, 2);
    await shot("section-key-edit");
  },
  async routeHub({page, fresh, insert, h, wait, shot, last, drag}) {
    await fresh();
    await insert("공통 도착지 경로");
    const hub = h("공통 도착지");
    await hub.waitFor({timeout: 3600});
    await shot("strip-hub");
    await press(page, "원형 지점");
    await wait(140);
    assert.equal((await last()).hub.squareStops, false);
    await press(page, "네모 지점");
    await wait(140);
    const initial = await last();
    assert.equal(initial.rows.length, 3);
    await edit(page, hub, "광주", "도착");
    assert.equal((await last()).hub.label.text, "광주");
    await drag(hub, 37, 22);
    const pivot = await last();
    assert.ok(pivot.hub.dy > 0 && pivot.hub.reach > 0);
    assert.deepEqual(pivot.rows, initial.rows);
    await hub.click();
    await wait(160);
    await drag(h("화살촉과 원 간격"), 0, 8);
    await drag(h("공통 도착지 반지름"), 7, 0);
    const resized = await last();
    assert.ok(resized.hub.radius && resized.hub.gap);
    await drag(h("경로 1 합류점"), -18, 0);
    const bent = await last();
    assert.ok(bent.width < resized.width);
    near(bent.width + bent.hub.reach, resized.width + resized.hub.reach);
    await shot("strip-bend");
    await hub.click({button: "right"});
    await menu(page, "도착지 분리");
    await wait(250);
    const separate = await last();
    assert.equal(separate.hub, undefined);
    assert.ok(separate.rows.every((r) => r.stops.at(-1).label.text === "광주"));
    await press(page, "도착지 하나로 모으기");
    await wait(250);
    assert.equal((await last()).hub.label.text, "광주");
    await page.keyboard.press("ControlOrMeta+z");
    await wait(220);
    assert.deepEqual((await last()).rows, separate.rows);
  },
  async routeBlank({page, fresh, insert, h, drag, last, shot, wait}) {
    await fresh();
    await insert("빈 이동 경로");
    await h(end).waitFor();
    await shot("strip-new");
    const initial = await last();
    assert.equal(initial.type, "routeStrip");
    await drag(h(end), 42, 0);
    const wide = await last();
    assert.ok(wide.width > initial.width);
    near(wide.x, initial.x);
    await edit(page, h(end), "서울", "도착");
    await h("경로 1 구간 1에 경유지 추가").click();
    await wait(330);
    await h(via).waitFor();
    const m = await last();
    assert.deepEqual(
      m.rows[0].stops.slice(1).map((s) => s.distance.text),
      ["15 km", "15 km"],
    );
    assert.equal(m.rows[0].stops[2].label.text, "서울");
    await drag(h(via), 27, 5);
    const moved = await last();
    assert.ok(moved.rows[0].stops[1].at > 0.5);
    await shot("strip-via");
    await drag(h(via + " 반지름"), 0, 7);
    const big = await last();
    assert.ok(big.rows[0].stops[1].radius > 15);
    await edit(page, h("경로 1 지점명 경유지", ".part-outline"), "영천", "경유지");
    await edit(page, h("경로 1 구간 1"), "18 km", "15 km");
    await shot("strip-edited");
    const named = await last();
    assert.equal(named.rows[0].stops[1].caption.text, "영천");
    assert.equal(named.rows[0].stops[1].distance.text, "18 km");
    await h(via).click({button: "right"});
    await menu(page, "경유지 삭제");
    await wait(250);
    const removed = await last();
    assert.equal(removed.rows[0].stops.length, 2);
    assert.equal(removed.rows[0].stops[1].distance.text, "33 km");
    await page.keyboard.press("ControlOrMeta+z");
    await wait();
    assert.deepEqual((await last()).rows, named.rows);
  },
  async routeCompare({page, fresh, insert, h, wait, shot, last, drag}) {
    await fresh();
    await insert("이동 경로 비교");
    const b = "경로 2 경유지 1",
      c = "경로 3 경유지 1";
    await h(via).waitFor();
    await shot("strip-many");
    await h(via).click();
    await h(b).click({modifiers: ["ControlOrMeta"]});
    await h(c).click({modifiers: ["Shift"]});
    await wait();
    const selected = page.locator('[data-gizmo="routeGrip"].multi-chosen');
    assert.equal(await selected.count(), 3);
    await shot("strip-selected");
    await page.keyboard.press("ArrowRight");
    await wait();
    assert.ok((await last()).rows.every((r) => r.stops[1].at > 1 / 3));
    await page.keyboard.press("ControlOrMeta+z");
    await wait();
    await drag(h(c), -15, 8);
    const moved = await last();
    const at = moved.rows[0].stops[1].at;
    assert.ok(at < 1 / 3);
    for (const r of moved.rows) near(r.stops[1].at, at);
    await h(c).click({button: "right"});
    await menu(page, "지점명을 아래로");
    await wait();
    assert.ok((await last()).rows.every((r) => r.stops[1].below));
    await h(c).click();
    await h(b).click({button: "right"});
    await menu(page, "거리 비례로 배치");
    await wait(230);
    const spaced = await last();
    assert.equal(spaced.rows[1].spacing, "distance");
    assert.ok(spaced.rows[1].stops.every((q) => q.at == null));
    await h(via).click({button: "right"});
    await menu(page, "경로 방향 반전");
    await wait(320);
    const reversed = await last();
    assert.equal(reversed.rows[0].reverse, true);
    assert.ok(!reversed.rows[1].reverse);
    await drag(h("전체 경로 간격"), 0, 8);
    assert.ok((await last()).rowGap > reversed.rowGap);
    await shot("strip-reverse");
  },
  async routeSheet({page, fresh, insert, wait, last, shot, h, drag}) {
    await fresh();
    await insert("빈 이동 경로");
    await press(page, "데이터");
    await press(page, "시트 확대");
    const entry = page.locator('[role="dialog"].sheet-dialog').getByLabel("A1 지점명");
    await entry.click();
    await entry.evaluate((el) => {
      const t = new DataTransfer();
      t.setData("text/plain", "대구\t\t0\n북대구 나들목\t7.2km\t30%\n영천 휴게소\t57km\t62%\n(나)\t33km\t100%");
      el.dispatchEvent(new ClipboardEvent("paste", {clipboardData: t, bubbles: true, cancelable: true}));
    });
    await wait(370);
    await shot("strip-sheet");
    await page.keyboard.press("Escape");
    await wait();
    const m = await last();
    assert.equal(m.rows[0].stops.length, 4);
    assert.equal(m.rows[0].stops[2].caption.text, "영천 휴게소");
    await press(page, "속성");
    await page
      .getByRole("button", {name: /글자에 맞게 폭 넓히기/})
      .first()
      .click();
    await wait();
    await drag(h("경로 1 화살촉 폭"), 0, -7);
    await drag(h("경로 1 화살촉 길이"), -7, 0);
    await drag(h("경로 1 화살표 두께"), 0, 3);
    await shot("strip-arrows");
    const next = await last();
    assert.ok(next.width > m.width);
    assert.ok(next.headWidth > 44 && next.headLength > 21 && next.height < 31);
  },
  async routeQuestion({page, h, wait, shot, json}) {
    await page.goto("http://figure.test/?figure=2024-JUN-hangukji-Q16-F01");
    await page.locator(".insert-trigger").waitFor();
    await page.getByText("경유지와 구간 거리", {exact: true}).first().click();
    await h(via).waitFor();
    await shot("strip-exam");
    await h(via).click({button: "right"});
    await menu(page, "같은 열 경유지 선택");
    await wait();
    assert.equal(await page.locator('[data-gizmo="routeGrip"].multi-chosen').count(), 3);
    await page.keyboard.press("ArrowRight");
    await wait();
    const m = (await json()).marks[1];
    assert.ok(m.rows[0].stops[1].at > 0.2941);
    assert.equal(m.rows[1].stops[2].at, 0.6324);
    await h("경로 2 이동", ".rs-lift .handle-target").click();
    await page.keyboard.press("ControlOrMeta+d");
    await wait(300);
    assert.equal((await json()).marks[1].rows.length, 4);
  },
};
