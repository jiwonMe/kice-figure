import assert from "node:assert/strict";
import {readChoices, selectChoice} from "./select.mjs";

const button = (page, name) => page.getByRole("button", {name, exact: true});
const studio = (page) => page.locator(".map-studio");
const input = (page, name) => studio(page).getByLabel(name, {exact: true});
async function color(page, name, hex) {
  await input(page, name).click();
  const code = page.locator(".paint-picker").getByLabel("색상 코드");
  await code.fill(hex);
  await code.press("Enter");
  await code.waitFor({state: "hidden"});
}
const startMap = async (page, kind = "한국 지도") => {
  await button(page, kind).first().click();
  await studio(page).locator(".ms-sheet").waitFor();
  await page.waitForTimeout(360);
};
const choose = (page, name, opts) => button(studio(page), name).first().click(opts);
const item = (page, id) =>
  studio(page)
    .locator('[data-place="' + id + '"] button')
    .first();
const zone = (page, id) => studio(page).locator('[data-region-id="' + id + '"]');
async function pickZone(page, id, key, button = "left", target = zone(page, id)) {
  const [x, y] = await target.evaluate((el) => {
    const box = el.getBoundingClientRect();
    for (let j = 0; j < 13; j++)
      for (let i = 0; i < 13; i++) {
        const u = box.left + box.width * (0.5 + Math.cos(i * 0.48) * j * 0.038);
        const v = box.top + box.height * (0.5 + Math.sin(i * 0.48) * j * 0.038);
        if (document.elementFromPoint(u, v) === el) return [u, v];
      }
    throw Error("No selectable point in " + el.dataset.regionId);
  });
  if (key) await page.keyboard.down(key);
  await page.mouse.click(x, y, {button});
  if (key) await page.keyboard.up(key);
}
async function pickFrontier(page, id, key, button = "left") {
  const edge = studio(page)
    .locator('[data-border="' + id + '"]')
    .first();
  const pos = await edge.evaluate((el) => {
    const length = el.getTotalLength(),
      ctm = el.getScreenCTM();
    for (let j = 0; j <= 60; j++) {
      const p = el.getPointAtLength(length * (0.5 + ((j % 2 === 0 ? 1 : -1) * j) / 121)).matrixTransform(ctm);
      if (document.elementFromPoint(p.x, p.y) === el) return [p.x, p.y];
    }
    throw Error("국경선을 누를 위치가 없습니다. " + el.dataset.border);
  });
  if (key) await page.keyboard.down(key);
  await page.mouse.click(...pos, {button});
  if (key) await page.keyboard.up(key);
}
const label = (page, id) => studio(page).locator('.ms-label-hit[data-key="' + id + '"]');
const find = async (page, query, modifier) => {
  const field = input(page, "지명 검색");
  await field.fill(query);
  await field.press(modifier ? modifier + "+Enter" : "Enter");
  await field.fill("");
  await field.blur();
};
const result = async (page, name = "지도 추가") => {
  await choose(page, name);
  await studio(page).waitFor({state: "hidden"});
  await page.waitForTimeout(450);
};
export default {
  async mapPaint({page, get, wait, shot, drag, h}) {
    await startMap(page);
    const st = studio(page);
    await choose(page, "지역 색칠");
    await pickZone(page, "11");
    await pickZone(page, "41");
    const total = (i) => st.locator(".mp-count").nth(i).innerText();
    assert.equal(await total(0), "2");
    await page.keyboard.press("2");
    await pickZone(page, "51");
    assert.equal(await total(1), "1");
    await page.keyboard.press("f");
    await pickZone(page, "11");
    await pickZone(page, "28");
    assert.equal(await total(0), "3");
    await pickZone(page, "28", "Shift");
    assert.equal(await total(0), "2");
    await page.keyboard.press("Control+z");
    await wait();
    assert.equal(await total(0), "3");
    await input(page, "분류 이름 1").fill("수도권");
    await input(page, "분류 이름 1").blur();
    await input(page, "분류 이름 2").fill("강원권");
    await input(page, "분류 이름 2").blur();
    await choose(page, "수도권 분류 선택");
    await page.keyboard.press("c");
    const code = page.locator(".paint-picker").getByLabel("색상 코드");
    await code.fill("#AABBCC99");
    await code.press("Enter");
    assert.equal(await code.getAttribute("aria-invalid"), "true");
    await code.press("Escape");
    await code.waitFor({state: "hidden"});
    assert(await st.isVisible());
    await color(page, "분류 색", "#a8bfff");
    await choose(page, "평행선 무늬");
    await input(page, "지도에 분류 범례 표시").check();
    await wait();
    await shot("map-paint");
    await choose(page, "범례");
    await input(page, "분류 범례 제목").fill("조사 지역");
    await input(page, "분류 범례 제목").blur();
    await input(page, "미분류 지역 표시").check();
    const move = st.locator("[data-ms=categoryLegend]");
    await drag(move, -10, -35);
    await drag(st.locator("[data-ms=categorySize]"), 13, 13);
    await shot("map-category-key");
    await result(page);
    const m = await get();
    assert.equal(m.categories.groups[0].pattern.kind, "hatch");
    assert.equal(m.categories.legend.title, "조사 지역");
    assert.equal(m.categories.groups[0].fill, "#a8bfff");
    assert.equal(m.regions.filter((r) => r.category === m.categories.groups[0].id).length, 3);
    assert(m.categories.legend.fontSize > m.fontSize * 0.8);
    await drag(h("분류 범례 크기"), 10, 10);
    assert((await get()).categories.legend.fontSize > m.categories.legend.fontSize);
    const q = await page.locator(".drawing text").filter({hasText: "수도권"}).first().boundingBox();
    await page.mouse.dblclick(q.x + q.width / 2, q.y + q.height / 2);
    const edit = page.getByRole("textbox", {name: "라벨 편집"});
    await edit.fill("수도권 세 지역");
    await edit.press("Control+Enter");
    await wait();
    assert.equal((await get()).categories.groups[0].text, "수도권 세 지역");
    await shot("map-paint-result");
  },
  async mapPaintMotion({page, get, wait, shot}) {
    await startMap(page);
    await choose(page, "지역 색칠");
    const st = studio(page);
    const total = () => st.locator(".mp-count").first().innerText().then(Number);
    const b = await st.locator(".ms-sheet").boundingBox();
    const at = (x, y) => [b.x + b.width * x, b.y + b.height * y];
    await page.mouse.move(...at(0.5, 0.22));
    await page.mouse.down();
    await page.mouse.move(...at(0.55, 0.73), {steps: 12});
    await page.mouse.up();
    const n = await total();
    assert(n >= 3);
    await page.keyboard.press("Control+z");
    await wait();
    assert.equal(await total(), 0);
    await page.keyboard.down("Control");
    await page.mouse.move(...at(0.45, 0.23), {steps: 12});
    await page.keyboard.up("Control");
    await wait();
    assert((await total()) >= 3);
    await page.keyboard.press("Control+z");
    await page.keyboard.press("r");
    await page.mouse.move(...at(0.13, 0.08));
    await page.mouse.down();
    await page.mouse.move(...at(0.73, 0.48), {steps: 7});
    await shot("paint-rectangle");
    await page.mouse.up();
    assert((await total()) >= 3);
    await page.keyboard.press("Control+z");
    await page.keyboard.press("p");
    for (const xy of [
      [0.1, 0.1],
      [0.9, 0.1],
      [0.9, 0.7],
      [0.1, 0.7],
    ])
      await page.mouse.click(...at(...xy));
    await page.keyboard.press("Escape");
    assert.equal(await total(), 0);
    for (const xy of [
      [0.1, 0.1],
      [0.9, 0.1],
      [0.9, 0.7],
      [0.1, 0.7],
    ])
      await page.mouse.click(...at(...xy));
    await page.mouse.click(...at(0.1, 0.7), {button: "right"});
    await wait();
    assert.equal(await page.getByRole("menuitem").count(), 0);
    assert((await total()) > 6);
    await result(page);
    assert((await get()).regions.length > 6);
  },
  async mapProvinceMotion({page, wait, shot, get, json}) {
    await startMap(page, "세계 지도");
    await choose(page, "세계 주·도 켜기");
    const st = studio(page);
    await zone(page, "KR-11").waitFor({state: "attached"});
    const sheet = st.locator(".ms-sheet");
    const rect = await sheet.boundingBox();
    await page.mouse.move(rect.x + rect.width * 0.42, rect.y + rect.height * 0.38);
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -198);
    await wait(1100);
    assert((await st.locator("[data-region-id]").count()) < 4515);
    const ids = await st.locator("[data-region-id]").count();
    assert(ids > 0);
    await shot("map-province-zoom");
    await choose(page, "자료 붙여넣기");
    const d = page.locator(".ms-paste");
    await d.locator("textarea").fill("지역\t값\t기호\nKR-11\t25\tA\nJP-13\t34\tB\nCN-SC\t16\tC");
    await wait(100);
    await page.keyboard.press("Control+Enter");
    await d.waitFor({state: "hidden"});
    await wait();
    await result(page);
    const m = await get();
    assert.deepEqual(
      m.divisions.regions.map((r) => r.id),
      ["KR-11", "JP-13", "CN-SC"],
    );
    assert(m.classes);
    await wait(1000);
    await page.reload();
    await page.locator(".drawing svg path").first().waitFor({state: "attached"});
    assert.deepEqual((await json()).marks[0].divisions.regions, m.divisions.regions);
  },
  async mapProvinceMobile({page, wait, shot}) {
    await startMap(page, "세계 지도");
    await page.setViewportSize({width: 390, height: 802});
    await wait(300);
    await choose(page, "지역");
    await choose(page, "세계 주·도 켜기");
    await choose(page, "주·도 표시 국가 선택");
    const dlg = page.locator(".mc-picker");
    await button(dlg, "북미 3국").click();
    await shot("map-province-small");
    assert(await dlg.evaluate((d) => d.scrollWidth <= d.clientWidth + 1 && d.scrollHeight <= d.clientHeight + 1));
    await button(dlg, "범위 적용").click();
    await wait();
    assert(await studio(page).evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    await shot("map-province-small-panel");
  },
  async mapProvinces({page, wait, shot, get}) {
    await startMap(page, "세계 지도");
    const st = studio(page);
    const time = Date.now();
    await choose(page, "세계 주·도 켜기");
    await zone(page, "KR-11").waitFor({state: "attached"});
    const n = await st.locator("[data-region-id]").count();
    console.log("세계 주·도", n, Date.now() - time);
    assert.equal(n, 4515);
    assert((await st.locator(".ms-places .ms-place").count()) < 100);
    await shot("map-provinces");
    await choose(page, "지역 색칠");
    await choose(page, "국가 전체");
    await pickZone(page, "US-TX");
    const totals = () => st.locator(".mp-count").allTextContents();
    assert.deepEqual(await totals(), ["51", "0", "0", "0"]);
    await choose(page, "(나) 분류 선택");
    await button(st.getByRole("group", {name: "색칠 단위"}), "주·도").click();
    await find(page, "US-CA");
    assert.deepEqual(await totals(), ["50", "1", "0", "0"]);
    await input(page, "지명 검색").fill("대한민국");
    await wait();
    await choose(page, "결과 칠하기");
    assert.deepEqual(await totals(), ["50", "18", "0", "0"]);
    await input(page, "지명 검색").fill("");
    await choose(page, "주·도 표시 국가 선택");
    const dlg = page.locator(".mc-picker");
    await button(dlg, "모두 해제").click();
    for (const name of ["대한민국", "중국", "일본"]) {
      await dlg.getByLabel("주·도 국가 검색").fill(name);
      await button(dlg, name).click();
    }
    await dlg.getByLabel("주·도 국가 검색").fill("");
    await dlg.getByLabel("도곽 맞춤").check();
    await shot("map-countries");
    await button(dlg, "범위 적용").click();
    await wait(480);
    assert.equal(await st.locator("[data-region-id]").count(), 95);
    assert.deepEqual(await totals(), ["0", "17", "0", "0"]);
    await pickZone(page, "CN-SC");
    await find(page, "JP-13");
    await shot("map-east-provinces");
    assert.deepEqual(await totals(), ["0", "19", "0", "0"]);
    await choose(page, "지도 실행 취소");
    await wait();
    assert.deepEqual(await totals(), ["0", "18", "0", "0"]);
    await choose(page, "지도 다시 실행");
    await result(page);
    const m = await get();
    assert.equal(m.divisions.country, "world");
    assert.deepEqual(m.divisions.countries, ["156", "392", "410"]);
    assert.equal(m.divisions.regions.length, 70);
    assert.equal(m.divisions.regions.find((r) => r.id === "US-CA").category, "g2");
    assert.equal(m.divisions.regions.find((r) => r.id === "JP-13").category, "g2");
  },
  async mapPaintWorld({page, wait, shot, get}) {
    await startMap(page, "세계 지도");
    const st = studio(page);
    await choose(page, "지역 색칠");
    const totals = () => st.locator(".mp-count").allTextContents();
    await pickZone(page, "076");
    await input(page, "빈 곳만 칠하기").check();
    await choose(page, "(나) 분류 선택");
    await pickZone(page, "076");
    assert.equal(await zone(page, "076").getAttribute("data-protected"), "true");
    await pickZone(page, "156");
    assert.deepEqual(await totals(), ["1", "1", "0", "0"]);
    await pickZone(page, "156", undefined, "right");
    await page.getByRole("menuitem", {name: "색칠만 지우기"}).click();
    await wait();
    assert.deepEqual(await totals(), ["1", "0", "0", "0"]);
    await pickZone(page, "076", undefined, "right");
    await page.getByRole("menuitem", {name: "이 지역의 색과 무늬 가져오기"}).click();
    await wait();
    await pickZone(page, "156");
    assert.deepEqual(await totals(), ["2", "0", "0", "0"]);
    const field = input(page, "분류 이름 1");
    await field.focus();
    await field.press("Alt+ArrowDown");
    await wait();
    assert.deepEqual(await totals(), ["0", "2", "0", "0"]);
    await input(page, "분류 이름 2").press("Enter");
    await st.locator(".mp-panel summary").filter({hasText: "분류 전체 색상"}).click();
    await choose(page, "색 구분");
    await shot("map-paint-world");
    await input(page, "지도에 분류 범례 표시").check();
    await result(page);
    const a = await get();
    assert(a.countries.every((r) => r.category === "g1"));
    assert.equal(a.categories.groups[1].id, "g1");
    assert.equal(a.categories.groups[1].fill, "#efb442");
    assert(a.categories.legend);
  },
  async mapLens({page, wait, shot, get, drag, h}) {
    await startMap(page);
    const st = studio(page);
    const grip = (k) => st.locator('[data-ms="lens' + k + '"][data-key="0"]').first();
    await pickZone(page, "11", undefined, "right");
    await page.getByRole("menuitem", {name: "원형 확대도 만들기"}).click();
    await grip("Pan").waitFor({timeout: 4000});
    await st.locator("[data-map-layer] g[clip-path]").first().waitFor({state: "attached"});
    const inside = (id) => st.locator('[data-lens-region="' + id + '"]');
    await pickZone(page, "11", undefined, "left", inside("11"));
    await pickZone(page, "41", "Shift", "left", inside("41"));
    assert.equal(await st.locator("[data-lens-region][data-active]").count(), 2);
    await choose(page, "지도 선택 해제");
    await drag(grip("Radius"), 12, 12);
    await drag(grip("Zoom"), 12, -14);
    await drag(grip("Pan"), 7, -5);
    const pp = await grip("Pan").boundingBox();
    await page.mouse.move(pp.x + pp.width * 0.65, pp.y + pp.height * 0.5);
    await page.mouse.wheel(0, -84);
    await wait(300);
    await selectChoice(input(page, "확대도 연결선"), {label: "가운데 한 줄"});
    await input(page, "점선 테두리").uncheck();
    await shot("map-lens");
    await page.mouse.click(pp.x + pp.width / 2, pp.y + pp.height / 2, {button: "right"});
    await page.getByRole("menuitem", {name: "확대도만 삭제"}).click();
    await grip("Pan").waitFor({state: "detached"});
    await page.keyboard.press("Control+z");
    await grip("Pan").waitFor();
    await choose(page, "확대도 만들기");
    const b = await st.locator(".ms-sheet").boundingBox();
    await page.mouse.click(b.x + b.width * 0.61, b.y + b.height * 0.6);
    await wait(180);
    assert.equal(await st.locator('circle[data-ms="lensPan"]').count(), 2);
    await choose(page, "원형 확대도 삭제");
    await result(page);
    const before = (await get()).lenses;
    assert.equal(before.length, 1);
    assert.equal(before[0].links, "center");
    assert(!before[0].dash && before[0].zoom > 2);
    await drag(h("원형 확대도 1 · 창 이동"), -16, 18);
    await drag(h("원형 확대도 1 · 원본 위치"), 8, 5);
    const after = (await get()).lenses[0];
    assert.notEqual(after.lon, before[0].lon);
    assert(after.x < before[0].x && after.y > before[0].y);
    await shot("map-lens-result");
  },
  async mapDistrict({page, wait, shot, get, drag, json}) {
    await startMap(page);
    const st = studio(page);
    await selectChoice(input(page, "지도 범위"), {label: "수도권"});
    await wait(250);
    await pickZone(page, "11", undefined, "right");
    await page.getByRole("menuitem", {name: "시군구 확대도 만들기"}).click();
    const district = (id) => st.locator('path[data-ms="district"][data-key="' + id + '"]');
    await district("11710").waitFor();
    assert.equal(await st.locator('path[data-ms="district"]').count(), 25);
    await input(page, "한강 표시").check();
    await st.locator("[data-map-layer] g[clip-path] > path").first().waitFor({state: "attached"});
    await input(page, "본지도에 확대 범위 표시").check();
    await input(page,"본지도에도 시군구 경계 표시").check();
    await drag(st.locator('[data-ms="districtDock"]'),-2,-22);
    const bend = st.locator('[data-ms="districtBend"]');
    await drag(bend, 2, 14);
    await drag(st.locator('[data-ms="corner"][data-key="district"]'), -14, -9);
    await pickZone(page, "11710", undefined, "left", district("11710"));
    await pickZone(page, "11680", "Shift", "left", district("11680"));
    await choose(page, "확대도 음영 2");
    await choose(page, "기호 넣기");
    await wait(120);
    await shot("map-district");
    const label = st.locator('rect[data-ms="district"][data-key="11710"]');
    await label.dblclick({force: true});
    const field = input(page, "확대도 기호 편집");
    await field.fill("㉠");
    await field.press("Enter");
    await selectChoice(input(page, "확대도 지역 선택"), "11140");
    await choose(page, "확대도 음영 3");
    await page.keyboard.press("Control+z");
    await result(page);
    const map = await get(),
      d = map.districtView;
    assert.ok(d.sourceFrame && d.bend !== 0.16 && d.sourceBoundaries && d.dock);
    assert.equal(d.regions.length, 2);
    assert.equal(d.regions.find((r) => r.id === "11710").label, "㉠");
    assert.ok(d.regions.every((r) => r.fill === "#c4c4c4"));
    assert.equal(d.rivers.ids[0], "1000010");
    assert.equal(map.regions.length, 0);
    const saved = (await json()).marks;
    await page.reload();
    await page.locator(".stage svg").first().waitFor({state: "attached"});
    assert.deepEqual((await json()).marks, saved);
  },
  async mapWindCreate({page, wait, get, drag, shot}) {
    await startMap(page);
    const st = studio(page),
      box = await st.locator(".ms-sheet").boundingBox();
    await choose(page, "지점 찍기");
    for (const [x, y] of [
      [0.32, 0.32],
      [0.72, 0.67],
    ]) {
      await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
      await wait(210);
    }
    await page.keyboard.press("Escape");
    const pin = (i) => st.locator('[data-ms="point"][data-key="pin:' + i + '"]').first();
    await pin(0).click();
    await pin(1).click({modifiers: ["Control"]});
    await pin(1).click({button: "right"});
    await page.getByRole("menuitem", {name: "풍향도 추가", exact: true}).click();
    const panel = st.locator(".ms-wind-panel");
    await panel.locator(".ms-wind-table summary").click();
    const table = input(page, "풍향별 관측 비율 표");
    await table.fill("15 0 0");
    await table.press("Control+Enter");
    await panel.getByRole("alert").waitFor();
    const a = [12, 5, 6, 7, 16, 12, 10, 17],
      b = [3, 3, 5, 8, 20, 16, 12, 9];
    await table.fill([a, b].map((r) => r.join("\t")).join("\n"));
    await table.press("Control+Enter");
    await wait(230);
    await input(page, "풍향 범례").check();
    const leg = st.locator('[data-ms="windKey"]');
    await leg.waitFor();
    await leg.dblclick();
    const caption = input(page, "풍향 범례 문구");
    await caption.fill("봄철 관측\n빈도(%)");
    await caption.press("Enter");
    await wait(200);
    const tip = (i) => st.locator('[data-ms="windValue"][data-key="pin:' + i + '"][data-tip="0"] .handle-target');
    await tip(0).hover();
    await shot("wind-multiple");
    await page.keyboard.down("Shift");
    await drag(tip(0), 3, -11);
    await page.keyboard.up("Shift");
    await result(page);
    const next = await get();
    assert.equal(next.windStyle.legend.label, "봄철 관측\n빈도(%)");
    const [left, right] = next.pins.map((p) => p.windRose.values);
    assert(left[0] > a[0] && Number.isInteger(left[0]));
    assert.equal(left[0] - a[0], right[0] - b[0]);
    assert.deepEqual(left.slice(1), a.slice(1));
    assert.deepEqual(right.slice(1), b.slice(1));
    await wait(800);
    await page.reload();
    await button(page, "지도 편집").first().waitFor();
    assert.deepEqual(await get(), next);
  },
  async mapWindPanel({page, wait, shot, get, drag}) {
    await page.goto("http://figure.test/?figure=2026-JUN-hangukji-Q02-F01");
    await button(page, "지도 편집").first().click();
    const st = studio(page),
      pin = st.locator('[data-ms="point"][data-key="pin:0"]').first();
    await pin.click();
    const tip = (i) => st.locator('[data-ms="windValue"][data-key="pin:0"][data-tip="' + i + '"] .handle-target');
    await tip(0).hover();
    await wait(200);
    await shot("wind-inspector");
    await tip(0).dblclick();
    const number = input(page, "북풍 관측 비율");
    await number.fill("10.5%");
    await number.press("Enter");
    await wait(240);
    const panel = st.locator(".ms-wind-panel");
    const sum = await panel.locator(".ms-wind-total").innerText();
    await page.keyboard.down("Alt");
    await drag(tip(6), 11, 13);
    await page.keyboard.up("Alt");
    assert.equal(await panel.locator(".ms-wind-total").innerText(), sum);
    await selectChoice(input(page, "풍향 방위 수"), "8");
    await wait(190);
    assert.equal(await st.locator('[data-ms="windValue"]').count(), 8);
    assert.equal(await panel.locator(".ms-wind-total").innerText(), sum);
    await result(page, "적용");
    assert.equal((await get()).pins[0].windRose.values.length, 8);
  },
  async mapWindPaper({page, get, shot, h, wait, drag, fresh, insert}) {
    await fresh();
    await insert("풍향 관측 지도");
    await wait(320);
    const before = await get();
    assert.equal(before.pins[0].windRose.values.length, 16);
    await shot("wind-preset");
    const grip = h("지점 1 풍향도 반경");
    await drag(grip, 15, 18);
    assert((await get()).pins[0].windRose.radius > before.windStyle.radius);
    await drag(h("풍향 범례"), -15, 8);
    const next = await get();
    assert(next.windStyle.legend.x < before.windStyle.legend.x);
    assert.equal(next.pins[0].lon, before.pins[0].lon);
    await shot("wind-plate");
  },
  async mapPiePaper({page, get, h, wait, drag, shot}) {
    await page.goto("http://figure.test/?figure=2027-CSAT-hangukji-Q09-F01");
    const guide = (id, part) => h("지점 " + id + " " + part);
    const edge = guide(1, "A · B 경계");
    await edge.waitFor();
    await wait(410);
    const before = await get();
    await shot("map-composition-grips");
    await page.keyboard.down("Shift");
    await drag(edge, -19, -20);
    await page.keyboard.up("Shift");
    await wait(300);
    const after = await get();
    const [a, b, c, d] = after.pins[0].pie.slices;
    assert.notEqual(a.value, 60);
    assert.equal(a.value % 5, 0);
    assert.equal(a.value + b.value, 93.5);
    assert.equal(c.value, 5.9);
    assert.equal(d.value, 0.6);
    assert.deepEqual(after.pins.slice(1), before.pins.slice(1));
    await drag(guide(2, "원그래프 반경"), -11, -13);
    assert((await get()).pins[1].pie.radius < before.pieStyle.radius);
    await drag(guide(3, "공통 안쪽 비율"), 6, 0);
    assert((await get()).pieStyle.hole > before.pieStyle.hole);
    await drag(guide(1, "원그래프 회전"), 17, 0);
    assert((await get()).pins[0].pie.start > 0);
    await drag(guide(3, "원그래프"), -13, -7);
    const moved = await get();
    assert(moved.pins[2].pie.dx < before.pins[2].pie.dx);
    assert.equal(moved.pins[2].lon, before.pins[2].lon);
    await drag(h("구성비 범례"), -12, 6);
    assert((await get()).pieStyle.legend.x < before.pieStyle.legend.x);
    await shot("map-composition-changed");
    await guide(1, "원그래프").dblclick();
    const inline = page.getByRole("textbox", {name: "라벨 편집"});
    await inline.fill("출항량");
    await inline.press("Enter");
    await wait(320);
    assert.equal((await get()).pins[0].pie.center.text, "출항량");
  },
  async mapPieCreate({page, wait, get, drag, shot}) {
    await startMap(page);
    const st = studio(page),
      b = await st.locator(".ms-sheet").boundingBox();
    await choose(page, "지점 찍기");
    for (const [x, y] of [
      [0.36, 0.31],
      [0.65, 0.53],
      [0.4, 0.71],
    ]) {
      await page.mouse.click(b.x + b.width * x, b.y + b.height * y);
      await wait(150);
    }
    await page.keyboard.press("Escape");
    const site = (i) => st.locator('[data-ms="point"][data-key="pin:' + i + '"]').first();
    await site(0).click();
    await site(2).click({modifiers: ["Control"]});
    await site(1).click({modifiers: ["Shift"]});
    await site(2).click({button: "right"});
    await page.getByRole("menuitem", {name: "구성비 원그래프 추가"}).click();
    const ring = (i) => st.locator('[data-ms="pie"][data-key="pin:' + i + '"] .handle-target');
    await ring(0).waitFor();
    await wait(240);
    const drawing = st.locator("[data-map-layer]");
    assert.equal(await drawing.getByText("40.0", {exact: true}).count(), 3);
    await shot("map-composition-new");
    await st.locator(".ms-pie-data summary").click();
    const table = input(page, "지점별 구성비 자료");
    await table.fill("27\t72");
    await table.press("Control+Enter");
    await st.locator(".ms-pie-data [role=alert]").waitFor();
    await table.fill("40\t10\t50\n60\t40\t0\n9\t11\t80");
    await table.press("Control+Enter");
    await wait(200);
    await input(page, "공통 범례").check();
    await wait(240);
    const legend = st.locator('[data-ms="pieKey"][data-tip="1"]');
    const right = async () => {
      const r = await legend.boundingBox();
      return r.x + r.width;
    };
    const edge = await right();
    const move = (await ring(2).boundingBox()).x;
    await drag(ring(0), 13, -2);
    assert((await ring(2).boundingBox()).x > move + 4);
    await ring(0).dblclick();
    const field = input(page, "원그래프 가운데 문구");
    await field.fill("250\n천 톤");
    await field.press("Enter");
    await wait(260);
    await st.locator('[data-ms="pieKey"][data-tip="1"]').dblclick();
    const key = input(page, "구성비 항목 이름");
    await key.fill("원료");
    await key.press("Enter");
    await wait(230);
    for (const word of ["원료", "250", "80.0", "60.0", "50.0"])
      assert(await drawing.getByText(word, {exact: true}).count(), word);
    assert(Math.abs((await right()) - edge) < 1);
    await shot("map-composition-author");
    await result(page);
    const next = await get();
    assert.equal(next.pieStyle.series[1].text, "원료");
    assert.equal(next.pins[0].pie.center.text, "250\n천 톤");
    assert.deepEqual(
      next.pins.map((p) => p.pie.slices.map((s) => s.value)),
      [
        [40, 10, 50],
        [9, 11, 80],
        [60, 40, 0],
      ],
    );
    await wait(800);
    await page.reload();
    await page.getByRole("button", {name: "지도 편집", exact: true}).first().waitFor();
    assert.deepEqual(await get(), next);
  },
  async mapJointLabel({page, shot, drag, get, wait, h}) {
    await startMap(page);
    await pickZone(page, "43");
    await pickZone(page, "47", "Shift");
    await choose(page, "기호 넣기");
    await choose(page, "지시선 한곳에 모으기");
    const joint = studio(page).locator('g[data-ms="leaderJoint"] circle').first();
    await joint.waitFor();
    await joint.dblclick({force: true});
    const edit = page.getByRole("textbox", {name: "공통 기호 편집"});
    await edit.fill("(가)");
    await edit.press("Enter");
    await wait(260);
    const label = studio(page).locator('rect[data-ms="hubLabel"]');
    assert.equal(await label.count(), 1);
    await drag(label, -25, -18);
    await wait(240);
    await label.dblclick({force: true});
    await edit.fill("(나)");
    await edit.press("Enter");
    await wait(200);
    await shot("map-group-label");
    await result(page);
    const row = async () => (await get()).regions.find((r) => r.leaderHub?.label);
    const owner = (await row()).leaderHub;
    assert.equal(owner.label, "(나)");
    assert(owner.dx < 0 && owner.dy < 0);
    await drag(h("공통 연결점"), -35, 5);
    const together = (await row()).leaderHub;
    assert(together.x < owner.x);
    assert.equal(together.dx, owner.dx);
    const name = h("(나) 공통 기호");
    await page.keyboard.down("Shift");
    await drag(name, 18, 5);
    await page.keyboard.up("Shift");
    const after = (await row()).leaderHub;
    assert(after.dx > together.dx);
    assert.equal(after.dy, together.dy);
    assert.equal(after.x, together.x);
    await name.dblclick({force: true});
    const inline = page.getByRole("textbox", {name: "라벨 편집"});
    await inline.fill("(다)");
    await inline.press("Enter");
    await wait(250);
    assert.equal((await row()).leaderHub.label, "(다)");
    assert((await get()).regions.every((r) => r.label && r.label !== "(다)"));
    await shot("map-group-inline");
  },
  async mapJunction({page, shot, drag, get, wait, h}) {
    await startMap(page);
    await pickZone(page, "43");
    await pickZone(page, "47", "Shift");
    await pickZone(page, "51", "Control");
    await choose(page, "음영 2");
    await choose(page, "기호 넣기");
    await pickZone(page, "43", undefined, "right");
    await page.getByRole("menuitem", {name: "지시선 한곳에 모으기"}).click();
    const tips = studio(page).locator('g[data-ms="leaderTip"]');
    const joints = studio(page).locator('g[data-ms="leaderJoint"]');
    const joint = joints.locator("circle").first();
    await joint.waitFor();
    assert.equal(await tips.count(), 3);
    assert.equal(await joints.count(), 1);
    assert.equal(await joints.locator("path").count(), 3);
    await shot("map-junction");
    await drag(joint, 54, 60);
    await wait(300);
    await result(page);
    const m = await get();
    const rows = m.regions.filter((q) => q.leaderHub);
    assert.equal(rows.length, 3);
    for (const r of rows) {
      assert.equal(r.leaderCount, 1);
      assert.equal(r.leaderOnly, true);
      assert.deepEqual(r.leaderHub, rows[0].leaderHub);
      assert(r.label && r.fill);
    }
    await page.keyboard.down("Shift");
    await drag(h("공통 연결점"), 25, 7);
    await page.keyboard.up("Shift");
    const after = (await get()).regions.filter((r) => r.leaderHub);
    assert.equal(after.length, 3);
    assert(after[0].leaderHub.x > rows[0].leaderHub.x);
    assert.equal(after[0].leaderHub.y, rows[0].leaderHub.y);
    assert.deepEqual(after[0].leaderHub, after[1].leaderHub);
    await page.keyboard.down("Alt");
    await drag(h("공통 연결점"), -55, 17);
    await page.keyboard.up("Alt");
    assert.equal(new Set((await get()).regions.map((r) => JSON.stringify(r.leaderHub))).size, 2);
    await page.keyboard.press("Control+z");
    await wait(350);
    await button(page, "지도 편집").first().click();
    await studio(page).locator(".ms-sheet").waitFor();
    await wait(350);
    await studio(page).locator('circle[data-ms="leaderJoint"]').first().click({force: true});
    await wait(220);
    assert.equal(await tips.count(), 3);
    await choose(page, "모은 지시선 해제");
    await wait(250);
    assert.equal(await joints.count(), 0);
    await result(page, "적용");
    const restored = (await get()).regions;
    assert.ok(restored.every((q) => q.label && !q.leaderHub && !q.leaderOnly && q.fill));
  },
  async mapJoinedArea({page, get, wait, shot}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "세계 지도 범위"), {label: "아프리카"});
    await find(page, "소말리아");
    await choose(page, "음영 2");
    await choose(page, "기호 넣기");
    const region = zone(page, "706");
    await region.waitFor();
    const d = await region.getAttribute("d");
    await studio(page).locator(".ms-joins > summary").click();
    const areas = input(page, "같이 칠할 별도 구역");
    const firstNeighbor = (await readChoices(areas)).find((item) => item.group);
    assert.equal(firstNeighbor.group, "경계를 맞댄 구역");
    assert.equal(firstNeighbor.value, "Somaliland");
    await areas.click();
    const choices = page.locator("[data-select-popup]");
    const query = choices.getByRole("searchbox");
    await choices.getByRole("option", {disabled: true}).click({force: true});
    assert(await choices.isVisible());
    await query.press("Home");
    assert.equal(await choices.locator("[data-active]").getAttribute("data-value"), "Somaliland");
    await query.fill("경계 ㅅㅁㄹㄹㄷ");
    assert.equal(await choices.getByRole("option").count(), 1);
    assert.equal(await choices.getByRole("group").getAttribute("aria-label"), "경계를 맞댄 구역");
    await query.press("Enter");
    const remove = button(studio(page), "소말릴란드 연결 해제");
    await remove.waitFor();
    await wait(180);
    const after = await region.getAttribute("d");
    assert.notEqual(after, d);
    await remove.click();
    assert.equal(await region.getAttribute("d"), d);
    await choose(page, "지도 실행 취소");
    await remove.waitFor();
    await wait();
    assert.equal(await region.getAttribute("d"), after);
    await remove.scrollIntoViewIfNeeded();
    await shot("map-joined-area");
    await choose(page, "선택 국가만 표시");
    await result(page);
    const m = await get();
    assert.deepEqual(m.joins, [{id: "706", area: "Somaliland"}]);
    assert.deepEqual(m.include, ["706"]);
    assert.equal(m.countries.length, 1);
    assert.equal(m.countries[0].label, "A");
  },
  async mapBackgroundHide({page, wait, get, shot}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "세계 지도 범위"), {label: "유럽"});
    await find(page, "벨기에");
    await choose(page, "음영 2");
    await find(page, "독일", "Control");
    await wait(160);
    await pickZone(page, "276", null, "right");
    await page.getByRole("menuitem", {name: "선택 국가 숨기기"}).click();
    await wait(260);
    assert.equal(await zone(page, "056").count(), 0);
    assert.equal(await zone(page, "276").count(), 0);
    assert.ok(await zone(page, "250").count());
    const restore = input(page, "숨긴 국가 복원");
    await shot("map-background-hide");
    await selectChoice(restore, "056");
    await wait(270);
    assert.ok(await zone(page, "056").count());
    assert.equal(await zone(page, "276").count(), 0);
    await choose(page, "모든 국가 복원");
    await wait(260);
    assert.ok(await zone(page, "276").count());
    await choose(page, "지도 실행 취소");
    await wait(220);
    assert.equal(await zone(page, "276").count(), 0);
    await find(page, "프랑스");
    await choose(page, "선택 국가 숨기기");
    await wait(220);
    await result(page);
    const m = await get();
    assert.deepEqual(m.exclude, ["250", "276"]);
    assert.ok(m.countries.find((r) => r.id === "056").fill);
    assert.equal(m.include, undefined);
  },
  async mapBackground({page, wait, get, shot}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "세계 지도 범위"), {label: "유럽"});
    await find(page, "벨기에");
    await choose(page, "음영 2");
    await find(page, "독일");
    await find(page, "프랑스", "Control");
    await wait(240);
    await pickZone(page, "276", null, "right");
    await page.getByRole("menuitem", {name: "선택 국가만 표시"}).click();
    await wait(260);
    assert.equal(await studio(page).locator("[data-region-id]").count(), 2);
    await input(page, "국경선").first().check();
    await choose(page, "모든 국가 복원");
    await wait(280);
    assert.ok(await zone(page, "056").count());
    await choose(page, "지도 실행 취소");
    await wait(250);
    assert.equal(await zone(page, "056").count(), 0);
    await input(page, "호수").check();
    await input(page, "호수 안 국경선 숨기기").check();
    await choose(page, "영역 표시");
    const b = await studio(page).locator(".ms-sheet").boundingBox();
    await page.mouse.click(b.x + b.width * 0.49, b.y + b.height * 0.46);
    await selectChoice(input(page, "영역 표현"), "none");
    await input(page, "음영 위에 해안선·국경선").check();
    await input(page, "지시선").check();
    await input(page, "글자 폭에 맞춰 지시선 자르기").check();
    await wait(250);
    await shot("map-background");
    await result(page);
    const m = await get();
    assert.deepEqual(m.include, ["276", "250"]);
    assert.ok(m.centralMeridian > -5 && m.centralMeridian < 15 && m.scale > 10);
    assert.equal(m.countries[0].id, "056");
    assert.ok(m.countries[0].fill);
    assert.equal(m.pins[0].area.underlay, true);
    assert.equal(m.pins[0].leaderGap, 2);
    assert.equal(m.hideLakeBorders, true);
  },
  async mapDegreeChoices({page, shot, get, wait, json}) {
    await startMap(page, "세계 지도");
    for (const [i, title] of ["멕시코", "수리남", "마다가스카르", "파푸아 뉴기니", "예멘"].entries())
      await find(page, title, i ? "Control" : undefined);
    await choose(page, "비교 보기 만들기");
    const dialog = page.getByRole("dialog", {name: "지역 비교 보기"});
    await button(dialog, "위경도 선택지").click();
    const panels = dialog.locator(".ms-choice-hit");
    assert.equal(await panels.count(), 5);
    const symbols = dialog.locator(".ms-choice-sheet>svg>g>text");
    assert.deepEqual(await symbols.allTextContents(), ["①", "②", "③", "④", "⑤"]);
    assert.equal(await dialog.getByLabel("보기 제목").inputValue(), "");
    assert.equal(await button(dialog, "눈금").getAttribute("aria-pressed"), "true");
    await wait(180);
    await shot("map-degree-choices");
    const panel = button(dialog, "멕시코 지도 구도");
    const area = await panel.boundingBox();
    const px = area.x + area.width * 0.5,
      py = area.y + area.height * 0.5;
    await page.mouse.move(px, py);
    await page.mouse.down();
    await page.mouse.move(px + area.width * 0.07, py - area.height * 0.1, {steps: 6});
    await page.mouse.up();
    await wait(150);
    assert.ok(await button(dialog, "선택 지도 구도 초기화").isEnabled());
    const output = dialog.locator(".ms-choice-adjust output");
    await page.mouse.wheel(0, -100);
    await wait(450);
    assert.ok(parseInt(await output.textContent()) > 100);
    await panel.dblclick();
    await wait(220);
    assert.equal(await output.textContent(), "100%");
    assert.ok(await button(dialog, "선택 지도 구도 초기화").isDisabled());
    await panel.press("Shift+ArrowUp");
    await panel.press("=");
    assert.equal(await output.textContent(), "112%");
    await button(dialog, "멕시코 뒤로").click();
    assert.equal(await output.textContent(), "112%");
    assert.equal(await panel.getAttribute("aria-pressed"), "true");
    await button(dialog, "점선").click();
    await shot("map-degree-lines");
    await page.setViewportSize({width: 390, height: 802});
    await wait(270);
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 2));
    await shot("map-degree-mobile");
    await page.setViewportSize({width: 1390, height: 935});
    await wait(240);
    await button(dialog, "보기 추가").click();
    await studio(page).waitFor({state: "hidden"});
    await wait(370);
    const group = await get();
    const maps = group.marks.filter((m) => m.type === "worldMap");
    assert.deepEqual(
      maps.map((m) => m.countries[0].id),
      ["740", "484", "450", "598", "887"],
    );
    assert.ok(maps.every((m) => m.graticules.length === 2 && m.graticules.every((g) => g.mode === "line")));
    assert.equal(maps[1].graticules[0].edge, "end");
    assert.equal(maps[0].graticules[0].edge, "start");
    assert.ok(!JSON.stringify(group).includes("멕시코"));
    await shot("map-degree-output");
    await page.keyboard.press("Control+z");
    await wait(270);
    assert.equal((await json()).marks.length, 0);
  },
  async mapChoices({page, shot, get, wait, json}) {
    await startMap(page, "세계 지도");
    for (const [i, title] of ["아르헨티나", "모리타니", "핀란드", "나미비아"].entries())
      await find(page, title, i ? "Control" : undefined);
    await choose(page, "기호 넣기");
    await choose(page, "비교 보기 만들기");
    const dialog = page.getByRole("dialog", {name: "지역 비교 보기"});
    await dialog.waitFor();
    assert.equal(await dialog.locator('[data-panel-map="worldMap"]').count(), 4);
    await wait(250);
    assert.ok((await dialog.locator(".ms-choice-sheet > svg").boundingBox()).height > 96);
    await shot("map-choices");
    await button(dialog, "핀란드 앞으로").click();
    await selectChoice(dialog.getByLabel("보기 기호"), "korean");
    await selectChoice(dialog.getByLabel("한 줄에 놓을 지도 수"), "2");
    await dialog.getByLabel("보기 제목").fill("〈두 대륙〉");
    await dialog.getByLabel("음영 한 가지로 통일").check();
    await shot("map-choices-grid");
    await button(dialog, "보기 추가").click();
    await studio(page).waitFor({state: "hidden"});
    await wait(500);
    const sheet = await get();
    assert.equal(sheet.type, "group");
    assert.equal(sheet.marks[0].title, "〈두 대륙〉");
    const maps = sheet.marks.filter((m) => m.type === "worldMap");
    assert.deepEqual(
      maps.map((m) => m.countries[0].id),
      ["032", "246", "478", "516"],
    );
    assert.ok(maps.every((m) => !m.countries[0].label && !m.pins?.length));
    assert.equal(maps[0].x, maps[2].x);
    assert.equal(maps[0].y, maps[1].y);
    assert.ok(maps[0].y < maps[2].y);
    const clips = await page
      .locator(".drawing clipPath rect")
      .evaluateAll((nodes) => nodes.map((r) => [+r.getAttribute("width"), +r.getAttribute("height")]));
    assert.ok(clips.filter(([w, h]) => w > 90 && h > 70).length >= 4, JSON.stringify(clips));
    assert.equal(await page.locator('.drawing [fill="#b3b3b3"]').count(), 4);
    await shot("map-choices-on-page");
    await page.keyboard.press("Control+z");
    await wait(350);
    assert.equal((await json()).marks.length, 0);
    await page.keyboard.press("Control+Shift+z");
    await wait(350);
    assert.equal((await get()).type, "group");
  },
  async mapEnclose({page, shot, get, wait}) {
    await startMap(page);
    await pickZone(page, "43");
    await pickZone(page, "36", "Shift");
    await pickZone(page, "36", undefined, "right");
    await page.getByRole("menuitem", {name: "점선으로 묶기"}).click();
    const field = input(page, "영역 이름");
    await field.waitFor({timeout: 3200});
    assert.equal(await field.inputValue(), "점선 강조");
    await shot("map-enclose");
    await page.keyboard.press("Control+z");
    await wait(200);
    await choose(page, "점선으로 묶기");
    await field.fill("후보 지역");
    await field.blur();
    await result(page);
    const map = await get();
    assert.equal(map.zones.length, 1);
    assert.equal(map.zones[0].name, "후보 지역");
    assert.equal(map.zones[0].vertices.length, 12);
    assert.equal(map.zones[0].clip, "none");
    await shot("map-enclose-result");
  },
  async mapTransect({page, shot, get, wait}) {
    await startMap(page, "세계 지도");
    await choose(page, "경로 그리기");
    const st = studio(page),
      box = await st.locator(".ms-sheet").boundingBox();
    for (const [u, v] of [
      [0.28, 0.42],
      [0.69, 0.6],
    ])
      await page.mouse.click(box.x + box.width * u, box.y + box.height * v);
    await page.keyboard.press("Escape");
    await wait(300);
    await choose(page, "노선 1 편집");
    await choose(page, "지형 단면도 만들기");
    const dialog = page.locator(".elevation-dialog");
    const b = (name) => dialog.getByRole("button", {name, exact: true});
    const done = async () => dialog.locator(".msw-proof[aria-busy=false]").waitFor();
    await done();
    assert(await b("예시로 만들기").isEnabled());
    await shot("section-sample");
    await dialog.getByLabel("측선에 맞춤").check();
    await done();
    await b("방향 바꾸기").click();
    await b("바닷물").click();
    const raw = dialog.getByRole("textbox", {name: "거리와 고도"});
    await raw.fill("-400\n2850\n100\n−2000\n-4500\n-3200\n-600\n0");
    await dialog.getByLabel("전체 거리").fill("14000");
    await b("오른쪽").click();
    await done();
    await shot("section-side");
    const desktop = page.viewportSize();
    await page.setViewportSize({width: 390, height: 840});
    await wait(210);
    assert(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    assert(await dialog.locator(".el-apply").evaluate((el) => el.getBoundingClientRect().bottom < innerHeight));
    await shot("section-phone");
    await dialog.locator(".el-body").evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await wait(100);
    await shot("section-phone-data");
    await page.setViewportSize(desktop);
    await wait(210);
    await b("위").click();
    await b("방향 바꾸기").click();
    await done();
    await shot("section-ready");
    await b("단면도 만들기").click();
    await dialog.waitFor({state: "hidden"});
    await st.waitFor({state: "hidden"});
    await wait(410);
    const group = await get();
    assert.equal(group.type, "group");
    const [map, profile] = group.marks;
    assert.equal(map.routes.length, 1);
    assert.equal(profile.xAxis.max, 14000);
    assert.equal(profile.series[0].knots[4].x, 8000);
    assert.equal(profile.series[0].fillSide, "below");
    assert.equal(map.pins[0].anchorId, profile.transect.from);
    assert.equal(map.pins[1].anchorId, profile.transect.to);
    assert.deepEqual(
      map.pins.map((p) => p.symbol),
      ["dot", "ring"],
    );
    assert.equal(profile.transect.hidden, false);
    await shot("section-group");
  },
  async mapWorksheet({page, shot, get, wait}) {
    await startMap(page);
    await pickZone(page, "51");
    await pickZone(page, "43", "Shift");
    await pickZone(page, "47", "Control");
    await pickZone(page, "47", undefined, "right");
    await page.getByRole("menuitem", {name: "지도와 자료표 만들기"}).click();
    const d = page.getByRole("dialog", {name: "지도와 자료표 만들기"});
    const b = (name) => button(d, name);
    await d.locator(".msw-output svg").waitFor();
    await b("표 붙여넣기").click();
    const field = d.getByLabel("지역 자료 붙여넣기");
    await field.fill("지역\t비율 (%)\t인구 (명)\nC\t43.5\t104\nA\t13\t421\nA\t23\t43");
    await b("표 반영").click();
    await d.getByRole("alert").waitFor();
    assert.equal(await b("도판에 추가").isEnabled(), false);
    await field.fill("지역\t비율 (%)\t인구 (명)\n경상북도\t43.5\t104\n강원\t13\t421\n충청북도\t23\t43");
    await field.press("Control+Enter");
    await b("충북 위로").click();
    assert.equal(await d.getByLabel("충북 비율 (%)").inputValue(), "23");
    await b("표 실행 취소").click();
    await b("표 다시 실행").click();
    await b("시설 유무표").click();
    await b("충북 고속 철도역").click();
    await b("답사 계획서").click();
    await d.locator(".msw-proof[aria-busy=false]").waitFor();
    await d.getByLabel("강원 답사 활동 내용").fill("관광 시설 입지 조건을 조사한다.");
    await d.locator(".msw-proof[aria-busy=false]").waitFor();
    assert.ok((await d.locator("tbody tr").first().boundingBox()).height < 80);
    await shot("map-trip-draft");
    await b("시설 유무표").click();
    assert.equal(await b("충북 고속 철도역").textContent(), "○");
    await page.setViewportSize({width: 390, height: 802});
    await wait(240);
    await d.locator(".msw-proof[aria-busy=false]").waitFor();
    await shot("map-sheet-phone");
    assert(await d.evaluate((el) => el.scrollWidth <= el.clientWidth + 2));
    await page.setViewportSize({width: 1390, height: 935});
    await wait(190);
    await b("지역 비교표").click();
    await selectChoice(d.getByLabel("지도와 표 기호"), "korean");
    await d.getByLabel("제목", {exact: true}).fill("세 지역의 인구와 비율");
    await d.locator(".msw-proof[aria-busy=false]").waitFor();
    await shot("map-worksheet");
    await b("도판에 추가").click();
    await studio(page).waitFor({state: "hidden"});
    await wait(480);
    const group = await get();
    assert.equal(group.type, "group");
    const table = group.marks.find((m) => m.type === "table");
    assert.deepEqual(table.rows[1].cells, ["(가)", "23", "43"]);
    assert.equal(group.marks.find((m) => m.type === "koreaMap").regions.find((r) => r.id === "43").label, "(가)");
    await shot("map-worksheet-result");
    await page.keyboard.press("Control+z");
    await wait(250);
    assert.equal(await get(), undefined);
  },
  async tripPreset({page, get, wait, shot, insert}) {
    await insert("답사 계획서");
    const group = await get();
    assert.deepEqual(
      group.marks.map((m) => m.type),
      ["examPaper", "examCard", "koreaMap", "table"],
    );
    assert.equal(group.marks[3].rows.length, 4);
    await page.keyboard.press("Escape");
    await wait();
    await shot("trip-preset");
  },
  async mapCompareKorea({page, shot, get, wait}) {
    await startMap(page);
    await result(page);
    await button(page, "지도 편집").first().click();
    await studio(page).locator(".ms-sheet").waitFor();
    await wait(320);
    await pickZone(page, "51");
    await pickZone(page, "43", "Shift");
    await pickZone(page, "47", "Control");
    await pickZone(page, "47", undefined, "right");
    await page.getByRole("menuitem", {name: "비교 보기 만들기"}).click();
    const dialog = page.getByRole("dialog", {name: "지역 비교 보기"});
    await dialog.getByLabel("주변 지역 표시").uncheck();
    await dialog.getByLabel("보기 제목").fill("");
    await shot("map-choices-korea");
    await button(dialog, "보기로 교체").click();
    await studio(page).waitFor({state: "hidden"});
    await wait(460);
    const sheet = await get();
    assert.deepEqual(
      sheet.marks.filter((m) => m.type === "koreaMap").map((m) => m.include),
      [["51"], ["43"], ["47"]],
    );
    await page.keyboard.press("Control+z");
    await wait(350);
    assert.equal((await get()).type, "koreaMap");
  },
  async mapSingleTip({page, shot, drag, wait, get}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "세계 지도 범위"), {label: "유럽"});
    await wait(340);
    await find(page, "프랑스");
    await choose(page, "기호 넣기");
    await drag(label(page, "250"), -82, 28);
    const grip = studio(page).locator('g[data-ms="leaderTip"] circle').first();
    await drag(grip, -9, 6);
    await wait(250);
    await shot("map-single-tip");
    await result(page);
    const row = (await get()).countries.find((c) => c.id === "250");
    assert.ok(row.leaderTips[0].x > 0 && row.leaderTips[0].y > 0);
  },
  async mapLanguages({page, wait, get, shot, drag, h}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "주·도 지도"), {label: "벨기에"});
    await selectChoice(input(page, "지역 구분 기준"), {label: "언어권"});
    await zone(page, "BE-DE").waitFor({state: "attached"});
    await wait(340);
    assert.equal(await studio(page).locator("[data-region-id]").count(), 4);
    await find(page, "독일어권");
    await pickZone(page, "BE-DE", undefined, "right");
    await page.getByRole("menuitem", {name: "떨어진 구역 함께 가리키기"}).click();
    await input(page, "선택 기호").fill("(라) 언어권");
    await input(page, "선택 기호").press("Enter");
    await wait(230);
    const tips = studio(page).locator('g[data-ms="leaderTip"]');
    assert.equal(await tips.count(), 2);
    const end = tips.first().locator("circle").first();
    await drag(end, 6, 3);
    await choose(page, "끝점 자동 배치");
    await drag(end, -6, 4);
    await wait(180);
    await shot("map-languages");
    await selectChoice(input(page, "지역 구분 기준"), "056");
    await button(studio(page), "표시 지우고 전환").waitFor();
    await choose(page, "취소");
    await result(page);
    const start = (await get()).divisions;
    assert.equal(start.scheme, "language");
    assert.equal(start.country, "056");
    assert.equal(start.regions[0].id, "BE-DE");
    assert.ok(start.regions[0].leaderTips[0]);
    await drag(h("(라) 언어권 지시선 끝점 2"), 8, 5);
    await wait(200);
    const after = (await get()).divisions.regions[0];
    assert.ok(after.leaderTips[1]);
    assert.deepEqual(after.leaderTips[0], start.regions[0].leaderTips[0]);
    await shot("map-language-tips");
  },
  async mapGreatLakes({page, wait, shot, drag, get, h}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "주·도 지도"), {label: "미국"});
    await zone(page, "US-MI").waitFor({state: "attached"});
    await choose(page, "오대호 표시");
    await wait(380);
    await pickZone(page, "US-MI", undefined, "right");
    await page.getByRole("menuitem", {name: "떨어진 구역 함께 가리키기"}).click();
    await input(page, "글자 없이 갈래만").check();
    await wait(200);
    const grip = studio(page).locator('g[data-ms="leaderJoint"] circle').first();
    const anchor = await grip.boundingBox();
    await drag(grip, -14, -33);
    const moved = await grip.boundingBox();
    assert.ok(moved.y < anchor.y - 25 && moved.x < anchor.x - 9);
    assert.equal(await label(page, "US-MI").count(), 0);
    await shot("map-peninsulas");
    await grip.dblclick();
    await input(page, "지도 기호 편집").fill("㉠");
    await input(page, "지도 기호 편집").press("Enter");
    await label(page, "US-MI").waitFor({state: "attached"});
    await input(page, "글자 없이 갈래만").check();
    await result(page);
    const before = await get();
    assert.equal(before.divisions.regions[0].leaderOnly, true);
    assert.ok(before.lakes.names.includes("미시간호"));
    await drag(h("갈래 연결점"), -21, -12);
    const after = await get();
    assert.ok(after.divisions.regions[0].dx < before.divisions.regions[0].dx);
    assert.ok(after.divisions.regions[0].dy < before.divisions.regions[0].dy);
  },
  async mapDivisionsFile({page, json, wait}) {
    const requested = page.waitForRequest((req) => req.url().includes("north-america-"));
    await page.goto("http://figure.test/?figure=2027-JUN-segyeji-Q05-F02");
    await requested;
    const map = page.locator('svg [data-layer="0"] path[fill="#adadad"]').first();
    await map.waitFor({state: "attached"});
    const saved = await json();
    assert.ok(saved.marks[0].divisions.regions.find((r) => r.id === "US-MI").leaderOnly);
    await wait(950);
    await page.reload();
    await map.waitFor({state: "attached"});
    assert.deepEqual((await json()).marks, saved.marks);
  },
  async mapDivisions({page, wait, shot, get}) {
    const loads = [];
    page.on("request", (req) => {
      if (/north-america-|south-america-|europe-|oceania-/.test(req.url())) loads.push(req.url());
    });
    await startMap(page, "세계 지도");
    assert.equal(loads.length, 0);
    await selectChoice(input(page, "세계 지도 범위"), {label: "북아메리카"});
    await find(page, "캐나다");
    await choose(page, "음영 2");
    await find(page, "미국");
    await wait(330);
    await pickZone(page, "840", undefined, "right");
    await page.getByRole("menuitem", {name: "주·도 단위로 보기"}).click();
    await zone(page, "US-CA").waitFor({state: "attached"});
    assert.equal(loads.length, 1);
    assert.equal(await input(page, "주·도 지도").getAttribute("data-value"), "840");
    await find(page, "캘리포니아");
    await find(page, "텍사스", "Control");
    await choose(page, "음영 2");
    await choose(page, "기호 넣기");
    await wait(240);
    await label(page, "US-TX").dblclick();
    await input(page, "지도 기호 편집").fill("나");
    await input(page, "지도 기호 편집").press("Enter");
    await choose(page, "지도 선택 해제");
    await choose(page, "다른 색만");
    await input(page, "주변 국가 숨기기").check();
    await wait(380);
    await shot("map-states");
    await selectChoice(input(page, "주·도 지도"), {label: "프랑스"});
    await studio(page)
      .getByRole("alert")
      .filter({hasText: "주·도 표시 2개"})
      .getByRole("button", {name: "취소"})
      .click();
    await find(page, "알래스카");
    await choose(page, "선택 지역 확대");
    await zone(page, "US-AK").waitFor({state: "attached"});
    await wait(220);
    await shot("map-alaska");
    await choose(page, "주·도 전체 맞춤");
    await zone(page, "US-CA").waitFor({state: "attached"});
    await result(page);
    const m = await get();
    assert.equal(m.countries[0].id, "124");
    assert.deepEqual(
      m.divisions.regions.map((r) => [r.id, r.label]),
      [
        ["US-CA", "A"],
        ["US-TX", "나"],
      ],
    );
    assert.equal(m.divisions.boundaries, "contrast");
    assert.equal(m.divisions.isolate, true);
    assert.equal(loads.length, 1);
    await shot("map-states-stage");
  },
  async mapRiverFile({page, json, wait}) {
    const id = "2027-SEP-hangukji-Q10-F01";
    const ready = page.waitForRequest((req) => req.url().includes("korea-river-shapes"));
    await page.goto("http://figure.test/?figure=" + id);
    await ready;
    const bank = page.locator('svg path[stroke="#171717"][stroke-width="0.84"]').first();
    await bank.waitFor({state: "attached"});
    const saved = (await json()).marks;
    assert.equal(saved[0].rivers.ids[0], "1000010");
    await wait(900);
    await page.reload();
    await bank.waitFor({state: "attached"});
    assert.deepEqual((await json()).marks, saved);
  },
  async mapRivers({page, get, shot, wait}) {
    const loads = [];
    page.on("request", (req) => {
      if (req.url().includes("korea-river-shapes")) loads.push(req.url());
    });
    await startMap(page);
    await selectChoice(input(page, "지도 범위"), {label: "서울특별시"});
    await choose(page, "시군구");
    await wait(300);
    assert.equal(loads.length, 0);
    await input(page, "하천 표시").check();
    const rivers = studio(page).locator("[data-map-layer] g[clip-path] > path");
    await rivers.first().waitFor({state: "attached"});
    assert.equal(loads.length, 1);
    assert.equal(await rivers.count(), 1);
    assert.equal(await rivers.first().getAttribute("fill"), "#ffffff");
    await shot("map-han");
    const field = input(page, "하천 찾기");
    await field.fill("서울 중랑천");
    await field.press("Enter");
    await field.fill("청계천");
    await field.press("Enter");
    await wait();
    assert.equal(await rivers.count(), 4);
    await field.press("Shift+Enter");
    assert.equal(await rivers.count(), 3);
    await field.press("Enter");
    assert.equal(await rivers.count(), 4);
    await choose(page, "회색 면");
    await wait();
    assert.equal(await rivers.first().getAttribute("stroke-width"), "0");
    await choose(page, "양안선");
    await field.fill("한강");
    await wait();
    await shot("map-korea-rivers");
    await choose(page, "청계천 빼기");
    await input(page, "하천 표시").uncheck();
    assert.equal(await rivers.count(), 0);
    await input(page, "하천 표시").check();
    await result(page);
    const m = await get();
    assert.deepEqual(m.rivers.ids, ["1000010", "1005090"]);
    assert.ok(m.rivers.strokeWidth > 0);
    await button(page, "지도 편집").first().click();
    await wait();
    await selectChoice(input(page, "지도 범위"), {label: "대구광역시"});
    await choose(page, "5대강");
    await wait();
    assert.equal(await rivers.count(), 1);
    await result(page, "적용");
    assert.deepEqual((await get()).rivers.ids, ["2000010"]);
    assert.equal(loads.length, 1);
  },
  async mapFork({page, get, h, drag, shot, wait}) {
    await startMap(page);
    await selectChoice(input(page, "지도 범위"), {label: "대구광역시"});
    await choose(page, "시군구");
    await wait(250);
    await pickZone(page, "27710", null, "right");
    await page.getByRole("menuitem", {name: "떨어진 구역 함께 가리키기"}).click();
    await input(page, "선택 기호").fill("D");
    await input(page, "선택 기호").press("Enter");
    await wait(300);
    await choose(page, "꺾은선 지시선");
    const joint = studio(page).locator('[data-ms="leaderJoint"] circle').first();
    await drag(joint, 20, 0);
    await choose(page, "갈래 지시선");
    await wait(200);
    await shot("map-split");
    await result(page);
    const before = await get();
    const row = before.regions.find((r) => r.id === "27710");
    assert.equal(row.label, "D");
    assert.equal(row.leaderStyle, "fork");
    assert.equal(row.leader, true);
    await page.keyboard.down("Shift");
    await drag(h("D 지시선 연결점"), row.dx < 0 ? 17 : -17, 0);
    await page.keyboard.up("Shift");
    await wait();
    const after = await get();
    const moved = after.regions.find((r) => r.id === "27710");
    assert(moved.leaderRun > 0);
    assert.equal(moved.dx, row.dx);
    assert.equal(moved.dy, row.dy);
    await shot("map-fork-grip");
    await button(page, "지도 편집").first().click();
    await wait();
    await label(page, "27710").dblclick();
    const inline = input(page, "지도 기호 편집");
    await inline.press("End");
    await inline.press("Shift+Enter");
    await inline.pressSequentially("(92.3)");
    await inline.press("Enter");
    await selectChoice(input(page, "지시선을 연결할 줄"), "1");
    const text = input(page, "선택 기호");
    assert.equal(await text.inputValue(), "D\n(92.3)");
    await text.fill("D");
    await text.press("Shift+Enter");
    await text.pressSequentially("(95.1)");
    await text.press("Enter");
    await wait();
    await result(page, "적용");
    const anchor = (await get()).regions.find((r) => r.id === "27710");
    assert.equal(anchor.leaderLine, 1);
    assert.equal(anchor.label, "D\n(95.1)");
  },
  async mapProvinceEdge({page, get, wait, drag, shot}) {
    await startMap(page, "세계 지도");
    const st = studio(page);
    await selectChoice(input(page, "주·도 지도"), {label: "미국"});
    await zone(page, "US-CA").waitFor({state: "attached"});
    await find(page, "US-CA");
    await find(page, "US-NV", "Control");
    await st.locator(".ms-sheet").focus();
    await page.keyboard.press("b");
    const selected = () => st.locator("[data-border][data-active]");
    assert.equal(await selected().count(), 1);
    assert.equal(await selected().getAttribute("data-border"), "US-CA/US-NV");
    await choose(page, "선택 주·도 경계 일점쇄선");
    const width = input(page, "선택 주·도 경계 굵기");
    const old = Number(await width.inputValue());
    await drag(st.locator('[data-knob="width"]'), 0, -27);
    assert(Math.abs(Number(await width.inputValue()) - old - 1.5) < 0.01);
    await color(page, "선택 주·도 경계 색", "#2757af");
    await wait();
    await shot("map-province-border");
    await choose(page, "선택 주·도 경계 모양 복사");
    await pickFrontier(page, "US-CO/US-UT");
    await choose(page, "선택 주·도 경계 모양 붙여넣기");
    await pickFrontier(page, "US-CA/US-NV", "Shift");
    assert.equal(await selected().count(), 2);
    await input(page, "선택 주·도 경계 굵기").fill("1.15");
    await input(page, "선택 주·도 경계 굵기").press("Enter");
    await pickFrontier(page, "US-CO/US-UT", "Control");
    assert.equal(await selected().count(), 1);
    await pickFrontier(page, "US-CO/US-UT", undefined, "right");
    await page.getByRole("menuitem", {name: "선택 주·도 경계 숨기기"}).click();
    await wait();
    assert(!(await input(page, "선택 주·도 경계 표시").isChecked()));
    await page.keyboard.press("Control+z");
    await wait();
    assert(await input(page, "선택 주·도 경계 표시").isChecked());
    await page.keyboard.press("Control+Shift+z");
    await wait();
    await input(page, "따로 설정한 주·도 경계만 표시").check();
    await choose(page, "수정됨");
    assert.equal(await st.locator("[data-edge]").count(), 2);
    await shot("map-province-sparse");
    await result(page);
    const m = await get();
    const edits = m.divisions.borderOverrides;
    assert.equal(m.borderOverrides, undefined);
    assert.equal(edits.length, 2);
    assert(m.divisions.borderOverridesOnly);
    assert(edits.find((q) => q.ids.includes("US-UT")).hidden);
    for (const e of edits) {
      assert.equal(e.dash.length, 4);
      assert.equal(e.stroke, "#2757af");
      assert.equal(e.strokeWidth, 1.15);
    }
    assert.equal(await page.locator('.drawing [stroke="#2757af"]').count(), 1);
  },
  async mapProvinceWorldEdge({page, wait, shot, get}) {
    await startMap(page, "세계 지도");
    const st = studio(page);
    await choose(page, "세계 주·도 켜기");
    await zone(page, "KR-11").waitFor({state: "attached"});
    const stamp = Date.now();
    await choose(page, "경계선 편집");
    const dense = st.locator('[data-border-index="8724"]');
    await dense.waitFor({timeout: 12000});
    console.log("세계 주·도 경계", Date.now() - stamp, await st.locator("[data-edge]").count());
    assert((await st.locator("[data-edge]").count()) < 100);
    assert.equal(await st.locator("[data-border]").count(), 0);
    await st.locator(".ms-sheet").focus();
    await page.keyboard.press("/");
    const query = input(page, "주·도 경계 검색");
    await query.fill("KR-11 KR-41");
    assert.equal(await st.locator("[data-edge]").count(), 1);
    await query.fill("경기 서울");
    assert.equal(await st.locator("[data-edge]").count(), 1);
    await query.press("Enter");
    await choose(page, "선택 주·도 경계 실선");
    await color(page, "선택 주·도 경계 색", "#c02c42");
    await input(page, "선택 주·도 경계 굵기").fill("2.3");
    await input(page, "선택 주·도 경계 굵기").press("Enter");
    await query.fill("California Nevada");
    await st.locator('[data-edge="US-CA/US-NV"] button').first().click();
    await choose(page, "선택 주·도 경계 이중선");
    await shot("map-world-edges");
    const point = await st.locator("[data-edge-selection]").evaluate((p) => {
      const q = p.getPointAtLength(p.getTotalLength() / 2).matrixTransform(p.getScreenCTM());
      return [q.x, q.y];
    });
    await query.fill("");
    await choose(page, "주·도 경계 기본선 편집");
    await wait();
    await page.mouse.move(...point);
    await page.mouse.click(...point);
    await wait();
    assert.equal(await input(page, "바깥 테두리").isChecked(), true);
    await choose(page, "선택 주·도 경계에 맞춤");
    await wait(420);
    await st.locator('[data-border="US-CA/US-NV"][data-active]').waitFor();
    await shot("map-province-zoom");
    await result(page);
    const m = await get();
    assert.equal(m.divisions.country, "world");
    assert.equal(m.divisions.borderOverrides.length, 2);
    assert(m.divisions.borderOverrides.find((q) => q.ids[0] === "US-CA").casing);
    assert.equal(m.divisions.borderOverrides.find((q) => q.ids[0] === "KR-11").stroke, "#c02c42");
  },
  async mapProvinceThemeEdges({page, get, wait, shot}) {
    await startMap(page, "세계 지도");
    const st = studio(page);
    await selectChoice(input(page, "주·도 지도"), {label: "벨기에"});
    await selectChoice(input(page, "지역 구분 기준"), {label: "언어권"});
    await zone(page, "BE-DE").waitFor({state: "attached"});
    await wait(340);
    await pickZone(page, "BE-DE", undefined, "right");
    await page.getByRole("menuitem", {name: "선택한 지역 외곽 경계 편집"}).click();
    const chosen = st.locator("[data-border][data-active]");
    assert.equal(await chosen.count(), 1);
    assert.equal(await chosen.getAttribute("data-border"), "BE-DE/BE-FR");
    await choose(page, "다른 색만");
    assert(!(await input(page, "선택 권역 경계 표시").isChecked()));
    await input(page, "선택 권역 경계 표시").check();
    await choose(page, "선택 권역 경계 긴 파선");
    await color(page, "선택 권역 경계 색", "#451ea5");
    await shot("map-macroregion");
    await choose(page, "완료");
    await selectChoice(input(page, "지역 구분 기준"), {label: "행정구역 · 주·도"});
    const alert = st.locator('.ms-note[role="alert"]');
    await alert.waitFor();
    assert((await alert.innerText()).includes("개별 경계 1개"));
    await button(alert, "취소").click();
    await result(page);
    const m = await get();
    assert.equal(m.divisions.scheme, "language");
    assert.equal(m.divisions.borderOverrides.length, 1);
    assert.equal(m.divisions.borderOverrides[0].stroke, "#451ea5");
    assert.equal(m.divisions.boundaries, "contrast");
  },
  async mapProvinceEdgeMobile({page, wait, shot, get}) {
    await startMap(page, "세계 지도");
    const st = studio(page);
    await selectChoice(input(page, "주·도 지도"), {label: "미국"});
    await zone(page, "US-CA").waitFor({state: "attached"});
    await input(page, "주변 국가 숨기기").check();
    await page.setViewportSize({width: 390, height: 802});
    await wait(290);
    await choose(page, "경계선 편집");
    await wait(240);
    await choose(page, "주·도 경계 찾기");
    const query = input(page, "주·도 경계 검색");
    await query.fill("California");
    await choose(page, "검색된 주·도 경계 모두 선택");
    await shot("map-province-mobile-list");
    await choose(page, "선택선 편집");
    await choose(page, "선택 주·도 경계 점선");
    await shot("map-province-mobile-pen");
    assert(await st.locator(".mb-panel").evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await input(page, "따로 설정한 주·도 경계만 표시").check();
    await choose(page, "속성 패널 닫기");
    await wait(250);
    await result(page);
    await page.setViewportSize({width: 1340, height: 878});
    const m = await get();
    assert(m.divisions.isolate);
    assert.equal(m.divisions.borderOverrides.length, 3);
    assert(m.divisions.borderOverrides.every((q) => q.dash.length === 2 && q.ids.includes("US-CA")));
  },
  async mapBorderDetail({page, get, wait, shot, drag}) {
    await startMap(page, "세계 지도");
    const st = studio(page);
    await selectChoice(input(page, "세계 지도 범위"), {label: "유럽"});
    await choose(page, "경계선 편집");
    await pickFrontier(page, "250/276");
    await choose(page, "선택 국경선 일점쇄선");
    const width = input(page, "선택 국경선 굵기");
    const old = Number(await width.inputValue());
    await color(page, "선택 국경선 색", "#a03165");
    await wait();
    await shot("map-border-pair");
    await drag(st.locator('[data-knob="width"]'), 0, -18);
    assert(Math.abs(Number(await width.inputValue()) - old - 1) < 0.01);
    await page.keyboard.press("Control+z");
    await wait();
    assert.equal(Number(await width.inputValue()), old);
    await page.keyboard.press("Control+Shift+z");
    await wait();
    assert(Math.abs(Number(await width.inputValue()) - old - 1) < 0.01);
    const length = Number(await input(page, "선 길이").inputValue());
    await drag(st.locator('[data-knob="length"]'), 11, 0);
    assert(Number(await input(page, "선 길이").inputValue()) > length);
    await input(page, "바깥 테두리").check();
    await choose(page, "선 끝과 꺾임");
    await choose(page, "꺾임 사선");
    await input(page, "불투명도").fill("85");
    await input(page, "불투명도").press("Enter");
    await input(page, "시작 위치").fill("1.2");
    await input(page, "시작 위치").press("Enter");
    await shot("map-border-dash");
    await choose(page, "선택 국경선 모양 복사");
    await pickFrontier(page, "276/616");
    await choose(page, "선택 국경선 모양 붙여넣기");
    await pickFrontier(page, "250/276", "Shift");
    assert.equal(await st.locator("[data-border][data-active]").count(), 2);
    await color(page, "선택 국경선 색", "#bc4727");
    await wait();
    await pickFrontier(page, "250/276", "Control");
    assert.equal(await st.locator("[data-border][data-active]").count(), 1);
    await pickFrontier(page, "276/616", undefined, "right");
    await page.getByRole("menuitem", {name: "선택 국경선 숨기기"}).click();
    await wait();
    assert(!(await input(page, "선택 국경선 표시").isChecked()));
    await choose(page, "해안선");
    await choose(page, "해안선 긴 파선");
    await color(page, "해안선 색", "#356dac");
    await shot("map-border-shore");
    await result(page);
    const m = await get();
    assert.equal(m.borderOverrides.length, 2);
    for (const row of m.borderOverrides) {
      assert.equal(row.dash.length, 4);
      assert.equal(row.dashOffset, 1.2);
      assert.equal(row.opacity, 0.85);
      assert.equal(row.join, "bevel");
      assert.equal(row.stroke, "#bc4727");
      assert(row.casing.width > 0);
    }
    assert(m.borderOverrides.find((r) => r.ids.includes("616")).hidden);
    assert.equal(m.coastStyle.stroke, "#356dac");
    assert.equal(await page.locator('.drawing [stroke="#bc4727"]').count(), 1);
    assert.equal(await page.locator(".drawing [data-knob]").count(), 0);
    await shot("map-border-result");
  },
  async mapBorderProvinces({page, get, shot, wait}) {
    await startMap(page, "세계 지도");
    const st = studio(page);
    await find(page, "미국");
    await find(page, "캐나다", "Control");
    await choose(page, "선택한 2개국 주·도 표시");
    await zone(page, "US-TX").waitFor({state: "attached"});
    await choose(page, "경계선 편집");
    await button(st.getByRole("group", {name: "경계선 종류"}), "주·도").click();
    await choose(page, "주·도 경계 파선");
    await input(page, "주·도 경계 굵기").fill(".26");
    await input(page, "주·도 경계 굵기").press("Enter");
    await color(page, "주·도 경계 색", "#778899");
    await button(st.getByRole("group", {name: "경계선 종류"}), "국경선").click();
    await selectChoice(input(page, "두 나라 사이 국경선"), "124/840");
    await choose(page, "선택 국경선 이중선");
    await wait();
    await shot("map-border-prov");
    await page.keyboard.press("Escape");
    await result(page);
    const m = await get();
    assert.equal(m.divisions.stroke, "#778899");
    assert.equal(m.divisions.strokeWidth, 0.26);
    assert.equal(m.divisions.dash.length, 2);
    assert(m.borderOverrides[0].casing.width > 0);
    assert.deepEqual(m.borderOverrides[0].ids, ["124", "840"]);
  },
  async mapBorderKeys({page, get, wait, shot, drag}) {
    await startMap(page, "세계 지도");
    const st = studio(page);
    await selectChoice(input(page, "세계 지도 범위"), {label: "유럽"});
    await st.locator(".ms-sheet").focus();
    await page.keyboard.press("b");
    await page.keyboard.press("/");
    const query = input(page, "국경선 검색");
    await query.fill("독일 프랑스");
    assert.equal(await st.locator("[data-edge]").count(), 1);
    await query.press("Enter");
    await wait();
    const dock = st.locator(".mb-dock");
    const pos = await dock.boundingBox();
    await drag(dock, 85, 0);
    assert((await dock.boundingBox()).x > pos.x + 50);
    await dock.dblclick();
    assert(Math.abs((await dock.boundingBox()).x - pos.x) < 3);
    const knob = st.locator('[data-knob="width"]');
    const width = input(page, "선택 국경선 굵기");
    const old = Number(await width.inputValue());
    const box = await knob.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y - 31, {steps: 6});
    await wait();
    assert(Number(await width.inputValue()) > old);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await wait();
    assert.equal(Number(await width.inputValue()), old);
    await knob.focus();
    await page.keyboard.press("Shift+ArrowUp");
    assert.equal(Number(await width.inputValue()), old + 1);
    await page.keyboard.press("Control+Shift+c");
    await query.fill("독일 폴란드");
    await st.locator("[data-edge]").first().click();
    await page.keyboard.press("Control+Shift+v");
    assert.equal(Number(await width.inputValue()), old + 1);
    await query.fill("독일");
    await choose(page, "검색된 국경선 모두 선택");
    assert.equal(await st.locator(".mb-chips button").count(), await st.locator("[data-edge]").count());
    await choose(page, "수정됨");
    assert.equal(await st.locator("[data-edge]").count(), 2);
    await page.keyboard.press("Control+a");
    await wait();
    const n = await st.locator("[data-border]").count();
    assert(n > 2 && n < 314);
    assert.equal(await st.locator(".mb-chips button").count(), n);
    await shot("map-border-list");
    await st.locator('[data-edge="250/276"] button').first().click();
    await page.keyboard.press("Delete");
    await wait();
    assert(!(await input(page, "선택 국경선 표시").isChecked()));
    await result(page);
    const m = await get();
    assert.equal(m.borderOverrides.length, 2);
    assert(m.borderOverrides.find((r) => r.ids.includes("250")).hidden);
  },
  async mapBorderMobile({page, wait, shot, get}) {
    await startMap(page, "세계 지도");
    await page.setViewportSize({width: 390, height: 802});
    await wait(270);
    await choose(page, "경계선 편집");
    await wait();
    await selectChoice(input(page, "두 나라 사이 국경선"), "124/840");
    await choose(page, "선택 국경선 파선");
    await shot("map-border-mobile-sheet");
    const st = studio(page);
    assert(await st.locator(".mb-panel").evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await choose(page, "속성 패널 닫기");
    await wait(270);
    await shot("map-border-mobile");
    const box = await st.locator(".mb-glass").boundingBox();
    assert(box.x >= 0 && box.y > 0 && box.x + box.width <= 390 && box.y + box.height <= 802);
    await choose(page, "지역");
    await input(page, "국경선 검색").fill("미국");
    await shot("map-border-mobile-list");
    await choose(page, "선택 국경선 확대");
    await wait();
    await choose(page, "다중 선택");
    assert.equal(await button(st, "경계선 편집").getAttribute("aria-pressed"), "true");
    await result(page);
    assert(await page.locator(".drawing").isVisible());
    await page.setViewportSize({width: 1340, height: 878});
    const m = await get();
    assert.deepEqual(m.borderOverrides[0].ids, ["124", "840"]);
  },
  async mapFrameDetail({page, wait, shot, get, drag}) {
    await startMap(page, "세계 지도");
    const st = studio(page);
    await choose(page, "경계선 편집");
    await choose(page, "도곽");
    await choose(page, "도곽 긴 파선");
    await color(page, "도곽 색", "#c7456d");
    const value = input(page, "도곽 굵기");
    await drag(st.locator('[data-knob="width"]'), 0, -18);
    await wait();
    assert.equal(Number(await value.inputValue()), 2);
    await input(page, "도곽 표시").uncheck();
    await wait();
    assert.equal(await st.locator('[data-map-layer] [stroke="#c7456d"]').count(), 0);
    await input(page, "도곽 표시").check();
    await shot("map-frame");
    await choose(page, "학생용");
    assert.equal(await st.locator("[data-knob]").count(), 0);
    await result(page);
    const m = await get();
    assert.equal(m.frameStyle.strokeWidth, 2);
    assert.equal(m.frameStyle.stroke, "#c7456d");
    assert.equal(m.frameStyle.dash.length, 2);
    assert.equal(await page.locator('.drawing [stroke="#c7456d"]').count(), 1);
  },
  async mapBorders({page, wait, shot, get}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "세계 지도 범위"), {label: "유럽"});
    await find(page, "프랑스");
    await find(page, "독일", "Control");
    await wait(480);
    await pickZone(page, "276", undefined, "right");
    await page.getByRole("menuitem", {name: "선택국 사이 국경선 숨기기"}).click();
    await wait(280);
    await selectChoice(input(page, "선택한 국가의 국경선"), "outline");
    await input(page, "선 길이").fill("4");
    await input(page, "선 길이").press("Enter");
    await wait(250);
    await shot("map-border-edit");
    await result(page);
    const m = await get();
    assert.deepEqual(m.borderScope, {mode: "outline", ids: ["250", "276"]});
    assert.equal(m.borderStyle.dash[0], 4);
    await shot("map-border-stage");
  },
  async mapCardTitle({page, get, wait, shot, drag, h}) {
    await startMap(page, "세계 지도");
    await choose(page, "도시");
    await find(page, "Seoul");
    await choose(page, "설명 카드 연결");
    const body = input(page, "설명 카드 본문");
    await body.fill("30대\n항구에서 __조약__을 체결함.");
    await body.blur();
    await input(page, "첫 줄을 제목으로").check();
    await input(page, "제목 구분선").check();
    await input(page, "자동 줄 바꿈").uncheck();
    await input(page, "긴 줄을 너비에 맞춤").check();
    await input(page, "지시선 흰 여백").check();
    await selectChoice(input(page, "제목 정렬"), "center");
    await wait(420);
    const gap = input(page, "제목 아래 간격");
    const init = Number(await gap.inputValue());
    const grip = studio(page).locator("[data-ms=cardTitleGap]");
    await drag(grip, 0, 9);
    await wait(250);
    const after = Number(await gap.inputValue());
    assert.ok(after > init);
    await shot("map-card-title");
    await result(page);
    const q = (await get()).pins[0];
    assert.equal(q.card.fitLines, true);
    assert.equal(q.card.wrap, false);
    assert.equal(q.card.titleAlign, "center");
    assert.equal(q.card.titleRule, true);
    assert.ok(q.card.titleGap > 0 && q.card.leaderHalo > 0);
    assert.equal(q.label, "30대\n항구에서 __조약__을 체결함.");
    await drag(h("1 제목 아래 간격"), 0, 5);
    await wait(350);
    assert.ok((await get()).pins[0].card.titleGap > q.card.titleGap);
    await shot("map-card-heading-stage");
  },
  async mapCardLayout({page, wait, shot, get}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "세계 지도 범위"), {label: "동아시아"});
    await choose(page, "도시");
    for (const [i, n] of ["Tokyo", "Seoul", "Beijing", "Shanghai"].entries())
      await find(page, n, i ? "Control" : undefined);
    await choose(page, "설명 카드 연결");
    await wait(300);
    const sheet = studio(page).locator(".ms-sheet");
    const first = studio(page).locator('[data-ms="label"][data-key="pin:0"]');
    const old = await first.boundingBox();
    const boxes = studio(page).locator('[data-ms="label"]');
    const layout = button(studio(page), "설명 카드 양옆 배치");
    await input(page, "도곽 밖에 배치").check();
    await layout.hover();
    await studio(page).locator("[data-card-preview]").waitFor({state: "attached"});
    await wait(330);
    assert.equal(await studio(page).locator("[data-card-paper]").count(), 1);
    await shot("map-card-preview");
    await searchAway();
    assert.deepEqual(await first.boundingBox(), old);
    await layout.click();
    await wait(360);
    const ext = await sheet.boundingBox();
    const spans = await boxes.evaluateAll((n) =>
      n.map((x) => {
        const {left, right, top, bottom} = x.getBoundingClientRect();
        return {left, right, top, bottom};
      }),
    );
    assert.equal(spans.length, 4);
    assert.ok(spans.every((b) => b.right < ext.x || b.left > ext.x + ext.width));
    assert.ok(spans.some((b) => b.right < ext.x) && spans.some((b) => b.left > ext.x + ext.width));
    await page.keyboard.press("Control+z");
    await wait(420);
    assert.deepEqual(await first.boundingBox(), old);
    await layout.click();
    await wait(320);
    await shot("map-card-rails");
    await result(page);
    const m = await get();
    assert.deepEqual(
      m.pins.map((p) => p.card.badge),
      ["1", "2", "3", "4"],
    );
    assert.ok(m.x >= Math.min(...m.pins.map((p) => p.card.width)));
    await shot("map-card-inserted");
    async function searchAway() {
      await input(page, "지명 검색").hover();
      await wait(340);
      assert.equal(await sheet.getAttribute("data-card-preview"), null);
    }
  },
  async mapCards({page, wait, get, last, shot, drag, h}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "세계 지도 범위"), {label: "동아시아"});
    await choose(page, "도시");
    await find(page, "Tokyo");
    await find(page, "Seoul", "Control");
    await wait(380);
    await label(page, "pin:1").click({button: "right"});
    await page.getByRole("menuitem", {name: "설명 카드 연결"}).click();
    await wait(450);
    const first = label(page, "pin:0");
    await first.dblclick();
    const area = input(page, "지도 기호 편집");
    await area.fill("첫째 장소");
    await area.press("End");
    await area.press("Shift+Enter");
    await area.pressSequentially("[[A]]");
    await area.press("Enter");
    await wait(360);
    await first.click();
    const grip = studio(page).locator('[data-ms="cardWidth"][data-key="pin:0"]');
    await drag(grip, 40, 0);
    await wait(400);
    await selectChoice(input(page, "카드 글꼴"), "kice:serif");
    await wait(220);
    await selectChoice(input(page, "카드 지시선 모양"), "wedge");
    await choose(page, "번호 안쪽에");
    await studio(page).getByText("카드 안쪽 여백", {exact: true}).click();
    await input(page, "좌우 여백 따로").check();
    await input(page, "오른쪽 여백").fill("12");
    await input(page, "오른쪽 여백").press("Enter");
    await wait(280);
    await studio(page).locator('[data-ms="cardBadge"][data-key="pin:0"]').dblclick();
    const badge = input(page, "지도 카드 번호 편집");
    await badge.fill("가");
    await badge.press("Enter");
    await wait(220);
    await drag(studio(page).locator('[data-ms="cardDock"][data-key="pin:0"]'), 28, 0);
    await wait(280);
    await shot("map-cards");
    await choose(page, "학생용");
    await wait(270);
    await shot("map-cards-print");
    await result(page);
    const m = await get();
    assert.deepEqual(
      m.pins.map((q) => q.card.badge),
      ["가", "2"],
    );
    assert.equal(m.pins[0].label, "첫째 장소\n[[A]]");
    assert.equal(m.pins[0].card.paddingRight, 12);
    assert.equal(m.pins[0].card.font, "kice:serif");
    assert.equal(m.pins[0].card.connector, "wedge");
    assert.equal(m.pins[0].card.attachment.side, "top");
    assert.ok(m.pins[0].card.badgeX > 10 && m.pins[0].card.badgeY > 10);
    assert.ok(m.pins[0].card.width > m.pins[1].card.width);
    await drag(h("가 카드 너비"), 30, 0);
    assert.ok((await get()).pins[0].card.width > m.pins[0].card.width);
    await shot("map-cards-stage");
    await h("가 카드 번호").dblclick();
    const inline = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    await inline.fill("1");
    await inline.press("Enter");
    await wait(300);
    assert.equal((await get()).pins[0].card.badge, "1");
    await button(page, "범례 만들기").first().click();
    await wait(380);
    const seq = (await last()).entries.find((e) => e.symbol === "sequence");
    assert.equal(seq.lastBadge, "2");
    await shot("map-cards-sequence");
  },
  async mapCoordinates({page, wait, get, shot, drag, h}) {
    await startMap(page);
    const st = studio(page);
    const b = await st.locator(".ms-sheet").boundingBox();
    await choose(page, "지점 찍기");
    await page.mouse.click(b.x + b.width * 0.49, b.y + b.height * 0.41);
    await page.keyboard.press("Escape");
    await wait(180);
    await st.locator(".ms-point").first().click();
    const mode = input(page, "좌표 카드");
    await selectChoice(mode, "both");
    const lat = input(page, "위도 도분초 입력"),
      lon = input(page, "경도 도분초 입력");
    const before = await lat.inputValue();
    await lat.fill("동경 127도");
    await lat.press("Enter");
    assert.equal(await lat.getAttribute("aria-invalid"), "true");
    await lat.press("Escape");
    assert.equal(await lat.inputValue(), before);
    await lat.fill("북위 37도 30분 06초");
    await lat.press("Enter");
    assert.equal(await lat.inputValue(), "37° 30′ 06″N");
    await lon.fill("127° 24′ 36″E");
    await lon.press("Enter");
    await selectChoice(input(page, "좌표 형식"), "decimal");
    assert.equal(await lon.inputValue(), "127.4100°E");
    await selectChoice(input(page, "좌표 형식"), "dms");
    await wait(270);
    const card = label(page, "pin:0");
    const editAt = async (relative) => {
      const box = await card.boundingBox();
      await page.mouse.dblclick(box.x + box.width * 0.5, box.y + box.height * relative);
    };
    await editAt(0.82);
    const longitude = input(page, "경도 직접 편집");
    assert.equal(await longitude.inputValue(), "127° 24′ 36″E");
    await longitude.fill("동경 127도 26분 14초");
    await longitude.press("Enter");
    assert.equal(await lon.inputValue(), "127° 26′ 14″E");
    await wait(220);
    await editAt(0.56);
    const latitude = input(page, "위도 직접 편집");
    await latitude.fill("33° 12′ 37″N");
    await latitude.press("Escape");
    assert.equal(await lat.inputValue(), "37° 30′ 06″N");
    await wait(180);
    await editAt(0.18);
    await input(page, "지도 기호 편집").fill("(가)");
    await input(page, "지도 기호 편집").press("Enter");
    await wait(250);
    await drag(card, 42, -12);
    await wait(260);
    assert.equal(await lon.inputValue(), "127° 26′ 14″E");
    await shot("map-coordinates");
    await result(page);
    const m = await get(),
      p = m.pins[0];
    assert.equal(p.label, "(가)");
    assert.equal(p.card.coordinates.axis, "both");
    assert.equal(p.card.connector, "elbow");
    assert(Math.abs(p.lat - (37.5 + 6 / 3600)) < 1e-7);
    await drag(h("(가) 위치"), -17, 4);
    const after = (await get()).pins[0];
    assert(after.lon < p.lon);
    assert.deepEqual(after.card, p.card);
    await page.keyboard.press("Control+z");
    await wait(380);
    assert.deepEqual((await get()).pins, [p]);
  },
  async mapPeninsula({page, wait, get, shot}) {
    await startMap(page);
    await selectChoice(input(page, "지도 범위"), {label: "한반도"});
    await selectChoice(input(page, "군사분계선"), "dashed");
    await selectChoice(input(page, "주변국 해안선"), "adjacent");
    assert(!(await input(page, "행정구역 경계").isChecked()));
    await choose(page, "지점 찍기");
    const b = await studio(page).locator(".ms-sheet").boundingBox();
    await page.mouse.click(b.x + b.width * 0.51, b.y + b.height * 0.25);
    await page.keyboard.press("Escape");
    await wait(340);
    await shot("map-peninsula");
    await result(page);
    const m = await get();
    assert.equal(m.peninsula.border, "dashed");
    assert.equal(m.peninsula.neighbors, "adjacent");
    assert(!m.boundaries);
    assert(m.pins[0].lat > 38 && m.pins[0].lat < 43.5);
  },
  async mapKoreaPins({page, wait, get, drag, h, shot}) {
    await startMap(page);
    const st = studio(page);
    const b = await st.locator(".ms-sheet").boundingBox();
    await input(page, "행정구역 경계").uncheck();
    await choose(page, "지점 찍기");
    await page.mouse.click(b.x + b.width * 0.47, b.y + b.height * 0.27);
    await page.keyboard.press("Escape");
    await wait(220);
    assert.equal(await st.locator(".ms-point").count(), 1);
    await page.keyboard.press("r");
    for (const [x, y] of [
      [0.32, 0.65],
      [0.66, 0.61],
    ])
      await page.mouse.click(b.x + b.width * x, b.y + b.height * y);
    await page.keyboard.press("Escape");
    await wait(380);
    await drag(st.locator('[data-ms="bend"] circle').first(), 4, -18);
    await wait(310);
    assert.equal(await input(page, "경로 1 모양").getAttribute("data-value"), "curve");
    await selectChoice(input(page, "경로 1 화살표"), "end");
    await wait(220);
    await shot("map-korea-pins");
    await result(page);
    const m = await get();
    assert.equal(m.type, "koreaMap");
    assert.equal(m.pins.length, 3);
    assert.equal(m.boundaries, false);
    assert.deepEqual(
      m.pins.map((p) => p.label),
      ["A", "B", "C"],
    );
    for (const pin of m.pins) assert(pin.lon > 121 && pin.lon < 135 && pin.lat > 31 && pin.lat < 41);
    assert.equal(m.routes[0].from, 1);
    assert.equal(m.routes[0].to, 2);
    assert.equal(m.routes[0].arrow, "end");
    await drag(h("A 위치"), 11, 13);
    const next = await get();
    assert(next.pins[0].lon > m.pins[0].lon && next.pins[0].lat < m.pins[0].lat);
    assert.deepEqual(next.pins.slice(1), m.pins.slice(1));
    await page.keyboard.press("Control+z");
    await wait(300);
    assert.deepEqual((await get()).pins, m.pins);
  },
  async mapRoute({page, wait, drag, h, shot, get}) {
    await startMap(page, "세계 지도");
    await choose(page, "경로 그리기");
    const b = await studio(page).locator(".ms-sheet").boundingBox();
    for (const x of [0.35, 0.71]) await page.mouse.click(b.x + b.width * x, b.y + b.height * 0.53);
    await page.keyboard.press("Escape");
    await wait(380);
    const handle = studio(page).locator('[data-ms="bend"] circle').first();
    await drag(handle, 0, -45);
    await wait();
    assert.equal(await input(page, "경로 1 모양").getAttribute("data-value"), "curve");
    await selectChoice(input(page, "경로 1 화살표"), "end");
    await input(page, "경로 1 점선").check();
    await studio(page).getByRole('button', {name: "경로 1 방향 바꾸기", exact: true}).click();
    await wait(350);
    await shot("map-route-bend");
    await result(page);
    const r = (await get()).routes[0];
    assert.equal(r.from, 1);
    assert.equal(r.arrow, "end");
    assert.equal(r.mode, "curve");
    assert.ok(r.bend > 0);
    assert.deepEqual(r.dash, [5, 3]);
    await page.keyboard.down("Alt");
    await drag(h("경로 1 휨"), 0, 17);
    await page.keyboard.up("Alt");
    assert.equal((await get()).routes[0].mode, "straight");
    await shot("map-route-grip");
  },
  async mapAtlantic({page, wait, get, shot}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "세계 지도 범위"), {label: "세계 · 대륙 이어 보기"});
    await studio(page).getByText("투영 세부 조정", {exact: true}).click();
    await input(page, "고위도 확대").fill("0.69");
    await input(page, "고위도 확대").press("Enter");
    await wait(550);
    const left = await zone(page, "352").boundingBox();
    const right = await zone(page, "304").boundingBox();
    const sheet = await studio(page).locator(".ms-sheet").boundingBox();
    assert.ok(left.x + left.width < sheet.x + sheet.width * 0.15);
    assert.ok(right.x > sheet.x + sheet.width * 0.7);
    await shot("map-atlantic");
    await result(page);
    const m = await get();
    assert.equal(m.seam, "atlantic");
    assert.equal(m.millerFactor, 0.69);
  },
  async mapPattern({page, wait, shot, get, last}) {
    await startMap(page);
    await selectChoice(input(page, "지도 범위"), {label: "충청권"});
    await choose(page, "시군");
    await find(page, "청주시");
    await find(page, "충주시", "Control");
    await choose(page, "평행선 무늬");
    await studio(page).locator('button[aria-label="평행선 무늬"][aria-pressed="true"]').waitFor();
    await wait(250);
    const shade = await button(studio(page), "평행선 무늬").evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.ok(
      shade.startsWith("rgb(") && Number(shade.slice(4).split(",")[0]) > 210,
      "pattern should stay visible when selected",
    );
    const mask = studio(page).locator("[data-map-layer] clipPath");
    await mask.first().waitFor({state: "attached"});
    assert.equal(await mask.count(), 1);
    await input(page, "무늬 각도").fill("60");
    await input(page, "무늬 각도").press("Enter");
    await wait();
    await shot("map-patterns");
    await find(page, "대전");
    await choose(page, "점 무늬");
    await choose(page, "학생용");
    await wait(300);
    assert.equal(await mask.count(), 2);
    await shot("map-pattern-print");
    await result(page);
    const m = await get();
    assert.equal(m.regions.find((r) => r.id === "43110").pattern.angle, 60);
    assert.equal(m.regions.filter((r) => r.pattern.kind === "hatch").length, 2);
    await button(page, "범례 만들기").first().click();
    await wait(430);
    const key = await last();
    assert.equal(key.entries.length, 2);
    assert.deepEqual(
      key.entries.map((e) => e.pattern.kind),
      ["hatch", "dots"],
    );
    await shot("map-pattern-key");
  },
  async mapPagePins({page, get, shot, wait, drag, h}) {
    await startMap(page, "세계 지도");
    await choose(page, "도시");
    for (const city of ["Tokyo", "Sydney", "London"]) await find(page, city);
    await result(page);
    const initial = await get();
    assert.deepEqual(
      initial.pins.map((p) => p.label),
      ["A", "B", "C"],
    );
    await h("A 위치").click();
    await drag(h("A 점 반경"), 6, 0);
    const first = await get();
    assert((first.pins[0].radius ?? 5) > (initial.pins[0].radius ?? 5));
    await h("B 위치").click({modifiers: ["Shift"]});
    await wait();
    await button(page, "반경을 첫 지점과 같게").click({timeout: 3000});
    await wait();
    assert.equal((await get()).pins[1].radius, first.pins[0].radius);
    await shot("map-page-pins");
    await drag(h("A 위치"), -21, 9);
    const moved = await get();
    assert.notEqual(moved.pins[0].lon, first.pins[0].lon);
    assert.notEqual(moved.pins[1].lon, first.pins[1].lon);
    assert.deepEqual(moved.pins[2], first.pins[2]);
    await h("A 위치").click({button: "right"});
    await page.getByText("수도 기호로 바꾸기", {exact: true}).click({timeout: 3000});
    await wait();
    const two = await get();
    assert.deepEqual(
      two.pins.map((p) => p.symbol ?? "dot"),
      ["capital", "capital", "dot"],
    );
    await button(page, "지도에서 선택 지점 편집").click({timeout: 3500});
    await input(page, "안쪽 점 비율").waitFor({timeout: 4000});
    await input(page, "안쪽 점 비율").fill("70");
    await input(page, "안쪽 점 비율").press("Enter");
    await result(page, "적용");
    const open = await get();
    assert.deepEqual(
      open.pins.map((p) => p.coreRatio),
      [0.7, 0.7, undefined],
    );
    await h("A 위치").click();
    await drag(h("A 안쪽 점 비율"), 0, -6);
    assert.ok((await get()).pins[0].coreRatio < 0.7);
    await h("B 위치").click({modifiers: ["Control"]});
    await wait();
    await page.keyboard.press("Control+d");
    await wait(250);
    const more = await get();
    assert.equal(more.pins.length, 5);
    await page.keyboard.press("Backspace");
    await wait(240);
    assert.deepEqual((await get()).pins, more.pins.slice(0, 3));
    await page.keyboard.press("Control+z");
    await wait(240);
    assert.deepEqual((await get()).pins, more.pins);
    await h("A 위치").first().click();
    await page.keyboard.press("Control+a");
    await wait();
    await button(page, "(가), (나)").click({timeout: 3000});
    await wait();
    assert.deepEqual(
      (await get()).pins.map((p) => p.label),
      ["(가)", "(나)", "(다)", "(라)", "(마)"],
    );
    await page.keyboard.press("ArrowRight");
    await wait();
    const keyboard = await get();
    assert.ok(keyboard.pins.every((pin, i) => pin.lon !== more.pins[i].lon));
  },
  async mapNamedPin({page, wait, get, drag, h, shot}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "세계 지도 범위"), {label: "동아시아"});
    await choose(page, "도시");
    await find(page, "Tokyo");
    await choose(page, "수도 기호");
    const field = input(page, "선택 기호");
    await field.fill("도쿄");
    await field.blur();
    await choose(page, "지명 두고 설명 추가");
    const body = input(page, "지도 기호 편집");
    await body.fill("사절단이 방문한 도시");
    await body.press("Enter");
    await wait(300);
    const site = studio(page).locator('[data-ms="placeLabel"][data-key="pin:0"]');
    const card = studio(page).locator('[data-ms="label"][data-key="pin:0"]');
    const start = await site.boundingBox();
    await drag(card, -35, 8);
    await wait(320);
    assert.deepEqual(await site.boundingBox(), start);
    const prev = await card.boundingBox();
    await drag(site, -22, -24);
    await wait(300);
    assert.deepEqual(await card.boundingBox(), prev);
    assert.ok((await site.boundingBox()).x < start.x - 15);
    await site.dblclick();
    const editor = input(page, "지도 지명 편집");
    assert.equal(await editor.inputValue(), "도쿄");
    await editor.fill("에도");
    await editor.press("Enter");
    await input(page, "지명 크기").fill("16");
    await input(page, "지명 크기").press("Enter");
    await wait(300);
    await shot("map-place-card");
    await result(page);
    const p = (await get()).pins[0];
    assert.equal(p.label, "사절단이 방문한 도시");
    assert.equal(p.placeLabel.text, "에도");
    assert.equal(p.placeLabel.fontSize, 16);
    assert.equal(p.symbol, "capital");
    await drag(h("에도 지명"), 16, 12);
    await wait();
    assert.ok((await get()).pins[0].placeLabel.dx > p.placeLabel.dx);
    await h("에도 지명").dblclick();
    const edit = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    await edit.fill("도쿄");
    await edit.press("Enter");
    await wait(300);
    assert.equal((await get()).pins[0].placeLabel.text, "도쿄");
    assert.equal((await get()).pins[0].label, p.label);
  },
  async mapTypography({page, wait, get, shot}) {
    await startMap(page, "세계 지도");
    await choose(page, "도시");
    await find(page, "Tokyo");
    await choose(page, "수도 기호");
    const field = input(page, "선택 기호");
    await field.fill("변경\n(카이펑)");
    await field.blur();
    await selectChoice(input(page, "지도 글꼴"), "gothic-native");
    await input(page, "줄 간격").fill("135");
    await input(page, "줄 간격").press("Enter");
    await wait();
    await shot("map-label-type");
    await result(page);
    const pin = (await get()).pins[0];
    assert.equal(pin.labelFont, "gothic-native");
    assert.equal(pin.labelLeading, 1.35);
    assert.equal(pin.label, "변경\n(카이펑)");
  },
  async mapCapital({page, wait, get, drag, last, shot}) {
    await startMap(page, "세계 지도");
    await choose(page, "도시");
    await find(page, "Tokyo");
    await choose(page, "수도 기호");
    const studioPane = studio(page);
    const knob = (part) => studioPane.locator('[data-ms="' + part + '"]').first();
    await knob("pinCore").waitFor({timeout: 4000});
    const before = Number(await input(page, "점 반경").inputValue());
    await drag(knob("pinSize"), 7, 0);
    await wait();
    const radius = Number(await input(page, "점 반경").inputValue());
    assert.ok(radius > before);
    await drag(knob("pinCore"), 0, 6);
    await wait();
    const inner = Number(await input(page, "안쪽 점 비율").inputValue());
    assert.ok(inner > 56 && inner <= 100);
    await shot("map-capital");
    await result(page);
    const pin = (await get()).pins[0];
    assert.equal(pin.symbol, "capital");
    assert.equal(pin.radius, radius);
    assert.equal(Math.round(pin.coreRatio * 1000), Math.round(inner * 10));
    await button(page, "범례 만들기").first().click();
    await wait(350);
    const e = (await last()).entries[0];
    assert.equal(e.symbol, "capital");
    assert.equal(e.coreRatio, pin.coreRatio);
    assert.equal(e.size, 2 * pin.radius);
    assert.equal(e.text, "수도");
    await shot("map-capital-key");
  },
  async mapKey({page, wait, insert, drag, get, h, shot, fresh, last}) {
    await insert("지도 범례");
    const key = await get();
    assert.equal(key.type, "symbolLegend");
    assert.equal(key.entries[0].symbol, "swatch");
    await drag(h("범례 좌우 여백"), 8, 0);
    assert.ok((await get()).frame.paddingX > 10);
    await drag(h("K1 색·무늬 견본 순서"), 0, 34);
    assert.equal((await get()).entries[1].id, "K1");
    await drag(h("K1 견본 높이"), 0, 7);
    assert.ok((await get()).entries[1].height > key.entries[0].height);
    await shot("map-key");
    await fresh();
    await startMap(page, "세계 지도");
    await choose(page, "도시");
    await find(page, "Tokyo");
    await choose(page, "별 기호");
    await result(page);
    await button(page, "범례 만들기").first().click();
    await wait(400);
    assert.equal((await get()).type, "worldMap");
    assert.equal((await last()).entries[0].symbol, "star");
    await shot("map-key-auto");
  },
  async mapDetailEdit({page, get, shot, wait, drag, h}) {
    await startMap(page, "세계 지도");
    const host = studio(page);
    const frame = await host.locator(".ms-sheet").boundingBox();
    await choose(page, "확대도 만들기");
    await page.mouse.click(frame.x + frame.width * 0.66, frame.y + frame.height * 0.46);
    const panel = host.locator('[data-detail="0"]');
    await panel.waitFor();
    await choose(page, "영역 표시");
    const bounds = await panel.locator('[data-ms="detailPan"]').boundingBox();
    const x = bounds.x + bounds.width / 2,
      y = bounds.y + bounds.height / 2;
    await page.mouse.move(x - 45, y - 24);
    await page.mouse.down();
    await page.mouse.move(x + 45, y + 24, {steps: 6});
    await page.mouse.up();
    await wait(250);
    await choose(page, "선택");
    await input(page, "전도에서 범위 안의 점·영역 숨기기").check();
    const angle = panel.locator('[data-ms="rotate"]');
    await angle.waitFor();
    const oval = panel.locator('ellipse[data-ms="point"]');
    const radius = Number(await oval.getAttribute("rx"));
    await drag(panel.locator('[data-ms="rx"]'), 15, 0);
    assert(Number(await oval.getAttribute("rx")) > radius);
    await page.keyboard.down("Shift");
    await drag(angle, 23, 4);
    await page.keyboard.up("Shift");
    await panel.locator('[data-ms="label"]').click({button: "right"});
    await page.getByRole("menuitem", {name: "수치 상자 표시"}).click();
    const box = panel.locator('[data-ms="readout"]');
    await box.dblclick();
    const text = input(page, "수치 상자 편집");
    const field = await text.boundingBox();
    assert(field.x + field.width / 2 > bounds.x && field.x + field.width / 2 < bounds.x + bounds.width);
    await text.fill("30 km");
    await text.press("Enter");
    await wait();
    await shot("map-detail-areas");
    await result(page);
    const map = await get();
    assert.equal(map.pins.length, 1);
    assert.equal(map.pins[0].area.angle, 30);
    assert.equal(map.pins[0].readout.text, "30 km");
    await drag(h("확대도 1 · A 가로 반경"), 7, 4);
    const next = await get();
    assert(next.pins[0].area.rx > map.pins[0].area.rx);
    assert.equal(next.pins[0].lon, map.pins[0].lon);
    await drag(h("확대도 1 · A 수치 상자"), 9, -6);
    assert((await get()).pins[0].readout.dx > 0);
  },
  async mapIsland({page, wait, get, h, shot, drag}) {
    await startMap(page, "세계 지도");
    const host = studio(page);
    await find(page, "싱가포르");
    await choose(page, "선택 지역 확대도 만들기");
    const panel = host.locator('[data-detail="0"]');
    await panel.waitFor();
    const edge = panel.locator('[data-ms="detailWindow"]');
    await wait(325);
    const before = Number(await input(page, "모서리 반경").inputValue());
    assert(before > 0);
    assert(Number(await input(page, "확대 배율").inputValue()) > 40);
    await drag(panel.locator('[data-ms="detailRound"]'), -5, -5);
    const smaller = Number(await input(page, "모서리 반경").inputValue());
    assert(smaller >= 0 && smaller < before);
    assert(Math.abs(Number(await edge.getAttribute("rx")) - smaller) < 0.01);
    await choose(page, "가까운 모서리에 맞춤");
    await wait(280);
    assert(Number(await input(page, "바깥 여백").inputValue()) > 0);
    assert(await input(page, "작은 지역은 중심점으로 표시").isChecked());
    const c = host.locator('[data-ms="detailSource"]');
    await c.waitFor();
    const b = await c.boundingBox();
    await page.keyboard.down("Shift");
    await drag(c, 10, -3);
    await page.keyboard.up("Shift");
    const after = await c.boundingBox();
    assert(Math.abs(b.y - after.y) < 0.1 && after.x > b.x + 9);
    await page.keyboard.press("Control+z");
    await wait(230);
    assert(Math.abs((await c.boundingBox()).x - b.x) < 0.3);
    await shot("map-island");
    await choose(page, "학생용");
    assert.equal(await panel.count(), 0);
    await wait();
    await shot("map-island-print");
    await result(page);
    const m = await get(),
      q = m.enlargements[0];
    assert(q.sourceDot > 0 && q.margin > 0 && q.cornerRadius > 0);
    assert(Math.abs(q.lon - 103.82) < 0.25 && Math.abs(q.lat - 1.35) < 0.25);
    assert(Math.min(q.x, m.width - q.x - q.width) < 0.01);
    await drag(h("확대도 1 모서리 반경"), 6, 6);
    const n = await get();
    assert(n.enlargements[0].cornerRadius > q.cornerRadius);
    assert.equal(n.enlargements[0].zoom, q.zoom);
    await shot("map-island-paper");
  },
  async mapScaleBars({page, wait, get, drag, h, shot}) {
    await startMap(page, "세계 지도");
    const host = studio(page);
    await input(page, "전도 축척").check();
    const endpoint = host.locator('[data-ms="km"]').first();
    await endpoint.waitFor();
    assert.equal(await input(page, "전도 축척 방식").getAttribute("data-value"), "auto");
    await page.keyboard.down("Alt");
    await drag(endpoint, 26, 0);
    await page.keyboard.up("Alt");
    await wait(180);
    assert.equal(await input(page, "전도 축척 방식").getAttribute("data-value"), "fixed");
    const mainKm = Number(await input(page, "전도 거리").inputValue());
    assert(mainKm > 0);
    await choose(page, "확대도 만들기");
    const r = await host.locator(".ms-sheet").boundingBox();
    await page.mouse.move(r.x + r.width * 0.59, r.y + r.height * 0.4);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width * 0.71, r.y + r.height * 0.55, {steps: 4});
    await page.mouse.up();
    await input(page, "확대도 축척").check();
    await input(page, "확대도 축척 흰 상자").check();
    const side = host.locator('[data-detail="0"]');
    const thumb = side.locator('[data-ms="km"]');
    await thumb.waitFor();
    const handle = side.locator('[data-ms="scale"]');
    // Compare the tick coordinates without the hover stroke.
    const origin = () =>
      handle.evaluate((el) => {
        const b = el.getBBox(),
          p = new DOMPoint(b.x, b.y).matrixTransform(el.getScreenCTM());
        return {x: p.x, y: p.y};
      });
    const before = await origin();
    await page.keyboard.down("Shift");
    await drag(handle, 13, -26);
    await page.keyboard.up("Shift");
    await wait(200);
    const after = await origin();
    assert(Math.abs(before.x - after.x) < 0.2 && after.y < before.y - 20, JSON.stringify({before, after}));
    await selectChoice(input(page, "확대도 축척 방식"), "fixed");
    await wait();
    const size = Number(await input(page, "확대도 거리").inputValue());
    assert(size > 0);
    assert.equal(Number(await input(page, "전도 거리").inputValue()), mainKm);
    const a = await thumb.boundingBox();
    await page.mouse.move(r.x + r.width * 0.5, r.y + r.height * 0.5);
    await shot("map-scale-bars");
    await choose(page, "학생용");
    await wait();
    assert.equal(await host.locator(".ms-bar").count(), 0);
    await shot("map-scale-print");
    await result(page);
    const m = await get();
    assert.equal(m.scaleBar.km, mainKm);
    assert.equal(m.enlargements[0].scaleBar.km, size);
    assert(m.enlargements[0].scaleBar.framed);
    await drag(h("확대도 1 · 축척 위치"), 5, -6);
    const t = await get();
    assert.deepEqual(t.scaleBar, m.scaleBar);
    assert(t.enlargements[0].scaleBar.x > m.enlargements[0].scaleBar.x);
    assert(t.enlargements[0].scaleBar.y < m.enlargements[0].scaleBar.y);
    assert(a.width > 8);
    await page.keyboard.down("Alt");
    await drag(h("확대도 1 · 축척 거리"), -10, 0);
    await page.keyboard.up("Alt");
    const n = await get();
    assert(n.enlargements[0].scaleBar.km < size);
    assert.equal(n.scaleBar.km, mainKm);
  },
  async mapEnlargementMenu({page, wait, get}) {
    await startMap(page, "세계 지도");
    await choose(page, "자료 붙여넣기");
    const dialog = page.locator(".ms-paste"),
      field = dialog.getByLabel("지도 자료", {exact: true});
    await field.fill("기호\t경도\t위도\nA\t116.4\t39.9\nB\t139.7\t35.7");
    await field.press("Control+Enter");
    await dialog.waitFor({state: "hidden"});
    const host = studio(page),
      pts = host.locator('[data-ms="point"]');
    await wait(330);
    await pts.first().click();
    await pts.nth(1).click({modifiers: ["Shift"]});
    await pts.first().click({button: "right"});
    await page.getByRole("menuitem", {name: "선택 지점 확대도 만들기"}).click();
    const area = host.locator('[data-ms="detailPan"]');
    await area.waitFor();
    const panel = host.locator('[data-detail="0"]');
    assert.equal(await panel.locator('[data-ms="point"]').count(), 2);
    await selectChoice(input(page, "확대도 지점 기호"), "overview");
    await wait(200);
    assert.equal(await panel.locator('[data-ms="label"]').count(), 0);
    await panel.locator('[data-ms="point"]').first().dblclick();
    const edit = input(page, "지도 기호 편집");
    assert.equal(await edit.inputValue(), "A");
    await edit.press("Escape");
    await area.click({button: "right", position: {x: 44, y: 27}});
    await page.getByRole("menuitem", {name: "확대도만 삭제"}).click();
    await area.waitFor({state: "hidden"});
    assert.equal(await pts.count(), 2);
    await page.waitForFunction(() => document.activeElement === document.querySelector(".ms-sheet"), null, {
      timeout: 1700,
    });
    await page.keyboard.press("Control+z");
    await area.waitFor();
    await result(page);
    const m = await get();
    assert.deepEqual(
      m.pins.map((p) => p.label),
      ["A", "B"],
    );
    assert.equal(m.enlargements.length, 1);
  },
  async mapEnlargement({page, wait, get, drag, h, shot}) {
    await startMap(page, "세계 지도");
    const host = studio(page);
    const sheet = host.locator(".ms-sheet");
    const aim = async (u, v, where = sheet) => {
      const r = await where.boundingBox();
      return [r.x + u * r.width, r.y + v * r.height];
    };
    await choose(page, "확대도 만들기");
    await page.mouse.move(...(await aim(0.33, 0.31)));
    await page.mouse.down();
    await page.mouse.move(...(await aim(0.51, 0.5)), {steps: 5});
    await page.mouse.up();
    await wait(280);
    const area = host.locator('[data-ms="detailPan"]').first();
    await area.waitFor();
    await choose(page, "지점 찍기");
    await page.mouse.click(...(await aim(0.36, 0.5, area)));
    await page.mouse.click(...(await aim(0.69, 0.52, area)));
    await choose(page, "선택");
    const points = host.locator('[data-detail="0"] [data-ms="point"]');
    const labels = host.locator('[data-detail="0"] [data-ms="label"]');
    assert.equal(await points.count(), 2);
    assert.equal(await host.locator('[data-ms="point"]').count(), 4);
    assert.equal(await host.locator('[data-ms="label"][data-key^="pin:"]').count(), 2);
    await labels.first().dblclick();
    const edit = input(page, "지도 기호 편집");
    await edit.fill("갑");
    await edit.press("Enter");
    await wait();
    await shot("map-enlargement");
    const first = host.locator('[data-ms="point"][data-key="pin:0"]').first();
    const x0 = (await first.boundingBox()).x;
    const z = Number(await input(page, "확대 배율").inputValue());
    await drag(points.first(), 17, 0);
    assert(Math.abs((await first.boundingBox()).x - x0 - 17 / z) < 0.8);
    await selectChoice(input(page, "확대도 지점 기호"), "both");
    await wait();
    assert.equal(await host.locator('[data-ms="label"][data-key^="pin:"]').count(), 4);
    await selectChoice(input(page, "확대도 지점 기호"), "detail");
    await choose(page, "오른쪽");
    await wait(350);
    const loc = await aim(0.5, 0.5, area);
    await page.mouse.move(...loc);
    await page.mouse.wheel(0, -80);
    await wait(390);
    const z2 = Number(await input(page, "확대 배율").inputValue());
    assert(z2 > z);
    await choose(page, "학생용");
    await wait();
    await shot("map-enlargement-print");
    await choose(page, "편집");
    await result(page);
    const m = await get();
    assert.equal(m.enlargements.length, 1);
    assert.equal(m.pins[0].label, "갑");
    assert(m.enlargements[0].x > m.width);
    assert(m.x + m.enlargements[0].x + m.enlargements[0].width <= 660);
    await drag(h("확대도 1 배율"), -4, -2);
    const next = await get();
    assert(next.enlargements[0].zoom > m.enlargements[0].zoom);
    assert.deepEqual(next.pins, m.pins);
    await h("확대도 1 · 갑 라벨").dblclick();
    const text = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    await text.fill("A");
    await text.press("Control+Enter");
    await wait();
    assert.equal((await get()).pins[0].label, "A");
    await shot("map-enlargement-paper");
  },
  async coordinateGrid({page, shot, get, insert, wait, drag, h}) {
    await insert("경위도 좌표망");
    assert.equal((await get()).coordinateGrid.lines.length, 14);
    await button(page, "지도 편집").first().click();
    const host = studio(page);
    await host.locator(".ms-sheet").waitFor();
    const control = input(page, "위선 간격");
    await control.fill("15");
    await control.press("Enter");
    await wait();
    assert.equal(await host.locator("[data-region-id]").count(), 0);
    assert.equal(await host.locator('[data-ms="graticule"]').count(), 0);
    assert.equal(await host.locator('[data-ms="graticuleLabel"]').count(), 19);
    const text = host.locator('[data-ms="graticuleLabel"][data-key="10"]');
    await text.dblclick();
    const edit = input(page, "위경선 기호 편집");
    await edit.fill("북쪽");
    await edit.press("Enter");
    await drag(text, -15, -7);
    await choose(page, "자료 붙여넣기");
    const dialog = page.locator(".ms-paste");
    assert.equal(await button(dialog, "지점 위경도").getAttribute("aria-pressed"), "true");
    const field = dialog.getByLabel("지도 자료", {exact: true});
    await field.fill("기호\t위도\t경도\nA\t37.57\t126.98\nB\t-24.52\t-70.32");
    await field.press("Control+Enter");
    await dialog.waitFor({state: "hidden"});
    await choose(page, "세계 지도");
    await host.locator("[data-region-id]").first().waitFor();
    await choose(page, "경위도 좌표망");
    await wait(300);
    await shot("coordinate-grid");
    await result(page, "적용");
    const m = await get();
    assert.equal(m.pins.length, 2);
    assert.equal(m.pins[0].lon, 126.98);
    assert.equal(m.coordinateGrid.latitude, 15);
    assert.ok(!m.coordinateGrid.hidden && m.coordinateGrid.lines[10].dx < 0);
    assert.equal(m.coordinateGrid.lines[10].label, "북쪽");
    await h("북쪽 위경선 기호").dblclick();
    const direct = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    await direct.fill("(가)");
    await direct.press("Control+Enter");
    await wait();
    assert.equal((await get()).coordinateGrid.lines[10].label, "(가)");
    await shot("coordinate-grid-on-paper");
  },
  async mapGuideRange({page, shot, get, wait, drag, h}) {
    await startMap(page, "세계 지도");
    const host = studio(page);
    await host.locator("summary").filter({hasText: "위경선·도곽 눈금"}).click();
    await choose(page, "위선 추가");
    await input(page, "일부 구간만 표시").check();
    const start = host.locator('[data-ms="graticuleFrom"]');
    const end = host.locator('[data-ms="graticuleTo"]');
    const x = async (el) => (await el.boundingBox()).x;
    const first = await x(start),
      last = await x(end);
    await page.keyboard.down("Shift");
    await drag(start, 43, 5);
    await page.keyboard.up("Shift");
    await wait(180);
    assert.ok((await x(start)) > first + 30);
    assert.ok(Math.abs((await x(end)) - last) < 1);
    await shot("map-guide-range");
    await result(page);
    const g = (await get()).graticules[0];
    assert.equal(g.range[0] % 5, 0);
    const name = Math.abs(g.degrees) + "°" + (g.degrees === 0 ? "" : g.degrees > 0 ? "N" : "S");
    await drag(h(name + " 기준선 끝점"), -25, 9);
    await wait(230);
    const after = (await get()).graticules[0];
    assert.equal(after.degrees, g.degrees);
    assert.equal(after.range[0], g.range[0]);
    assert.notEqual(after.range[1], g.range[1]);
    await page.keyboard.press("Control+z");
    await wait(180);
    assert.deepEqual((await get()).graticules[0].range, g.range);
  },
  async mapGuideAngle({page, shot, get, wait, drag, h}) {
    await startMap(page, "세계 지도");
    const st = studio(page);
    await st.locator("summary").filter({hasText: "위경선·도곽 눈금"}).click();
    await choose(page, "위선 추가");
    await input(page, "선 따라 회전").check();
    const turn = st.locator('[data-ms="graticuleAngle"]').first();
    const label = st.locator('[data-ms="graticuleLabel"]').first();
    await page.keyboard.down("Shift");
    await drag(turn, -9, 26);
    await page.keyboard.up("Shift");
    await wait(220);
    assert.equal(await input(page, "선 따라 회전").isChecked(), false);
    assert.doesNotMatch(await label.getAttribute("transform"), /^rotate\(0 /);
    await shot("map-guide-rotate");
    await turn.dblclick();
    assert.match(await label.getAttribute("transform"), /^rotate\(0 /);
    await input(page, "선 따라 회전").check();
    await result(page);
    const m = await get();
    assert.equal(m.graticules[0].labelAngle, "auto");
    const n = m.graticules[0].degrees;
    const text = Math.abs(n) + "°" + (n === 0 ? "" : n > 0 ? "N" : "S");
    await drag(h(text + " 위경선 기호 회전"), -8, -30);
    await wait(200);
    const end = await get();
    assert.ok(Number.isFinite(end.graticules[0].labelAngle) && end.graticules[0].labelAngle < 0);
    assert.equal(end.graticules[0].degrees, n);
    await shot("map-guide-rotate-on-page");
    await page.keyboard.press("Control+z");
    await wait(220);
    assert.equal((await get()).graticules[0].labelAngle, "auto");
  },
  async graticule({page, shot, get, wait, drag, h}) {
    await startMap(page, "세계 지도");
    const host = studio(page);
    await host.locator("summary").filter({hasText: "위경선·도곽 눈금"}).click();
    await choose(page, "적도·회귀선");
    await choose(page, "적도·회귀선");
    assert.equal((await readChoices(input(page, "편집할 위경선"))).length, 3);
    const text = host.locator('[data-ms="graticuleLabel"][data-key="0"]');
    await text.dblclick();
    const edit = input(page, "위경선 기호 편집");
    await edit.fill("북쪽 위선");
    await edit.press("Enter");
    await drag(text, 28, -22);
    await choose(page, "경선 추가");
    await input(page, "양 끝 눈금").check();
    await input(page, "도곽 바깥").check();
    await wait();
    await shot("map-graticules");
    await page.keyboard.down("Shift");
    await drag(host.locator('[data-ms="graticule"][data-key="2"]'), 0, 30);
    await page.keyboard.up("Shift");
    await result(page);
    const before = await get();
    assert.equal(before.graticules.length, 4);
    const [n, e, s, l] = before.graticules;
    assert.ok(n.label === "북쪽 위선" && n.dx > 0 && n.dy < 0);
    assert.equal(e.degrees, 0);
    assert.ok(s.degrees < -23.5 && s.degrees % 5 === 0);
    assert.ok(l.axis === "lon" && l.twin && l.outside);
    await drag(h("23.5°N 위선 위치"), 0, -19);
    assert.ok((await get()).graticules[0].degrees > 23.5);
    await h("북쪽 위선 위경선 기호").dblclick();
    const direct = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    await direct.fill("(가)");
    await direct.press("Control+Enter");
    await wait();
    assert.equal((await get()).graticules[0].label, "(가)");
    await h("0° 위경선 기호").dblclick();
    await direct.fill("적도");
    await direct.press("Control+Enter");
    await wait();
    assert.equal((await get()).graticules[1].label, "적도");
    await shot("map-graticules-on-paper");
  },
  async mapWaterReach({page, get, shot, wait}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "세계 지도 범위"), {label: "동아시아"});
    await input(page, "하천").check();
    await selectChoice(input(page, "하천 표시 범위"), "choose");
    const search = input(page, "하천 이름 검색");
    await search.fill("창장");
    await search.press("Enter");
    await search.fill("황하");
    await search.press("Enter");
    await choose(page, "황허강 구간 선택");
    const row = (name) => studio(page).getByRole("button", {name, exact: true});
    const lower = row("황허강 · Yellow");
    await lower.hover();
    const outline = studio(page).locator('[data-water-preview="Yellow"]');
    await outline.waitFor({state: "attached"});
    assert.ok((await outline.locator("path").first().getAttribute("d")).length > 20);
    await lower.click({modifiers: ["Alt"]});
    await wait(210);
    assert.equal(await row("황허강").getAttribute("aria-pressed"), "mixed");
    assert.equal(await row("황허강 · Huang").getAttribute("aria-pressed"), "false");
    assert.equal(await lower.getAttribute("aria-pressed"), "true");
    await row("황허강 · Huang").focus();
    await studio(page).locator('[data-water-preview="Huang"]').waitFor({state: "attached"});
    await shot("map-water-reaches");
    await search.focus();
    assert.equal(await studio(page).locator("[data-water-preview]").count(), 0);
    await result(page);
    const {rivers} = await get();
    assert.ok(rivers.names.includes("Yangtze"));
    assert.ok(rivers.names.includes("Yellow"));
    assert.ok(!rivers.names.includes("Huang"));
  },
  async mapWater({page, get, shot, wait}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "세계 지도 범위"), {label: "동아시아"});
    await input(page, "하천").check();
    await selectChoice(input(page, "하천 표시 범위"), "choose");
    const search = input(page, "하천 이름 검색");
    await search.fill("황하");
    await search.press("Enter");
    await search.fill("창장");
    await choose(page, "창장강");
    await search.fill("랴오");
    await choose(page, "랴오허강");
    await wait(200);
    await shot("map-rivers");
    await choose(page, "창장강 빼기");
    await result(page);
    const m = await get();
    assert.ok(m.rivers.names.includes("Liao"));
    assert.ok(m.rivers.names.includes("Xiliao"));
    assert.ok(m.rivers.names.includes("Yellow"));
    assert.ok(!m.rivers.names.includes("Yangtze"));
  },
  async mapArea({page, get, shot, wait}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "세계 지도 범위"), {label: "동아시아"});
    await choose(page, "영역 표시");
    const sheet = await studio(page).locator(".ms-sheet").boundingBox();
    const x = sheet.x + sheet.width * 0.46,
      y = sheet.y + sheet.height * 0.43;
    await page.mouse.move(x - 100, y - 47);
    await page.mouse.down();
    await page.mouse.move(x + 100, y + 47, {steps: 8});
    await page.mouse.up();
    await wait(400);
    await selectChoice(input(page, "영역 표현"), "soft");
    await input(page, "선택 기호").fill("(가)");
    await input(page, "선택 기호").press("Enter");
    await wait(240);
    await shot("map-soft");
    assert.equal(await studio(page).locator("radialGradient").count(), 1);
    await choose(page, "도시");
    await find(page, "Tokyo");
    await choose(page, "별 기호");
    await wait(180);
    await shot("map-shape");
    await result(page);
    const map = await get();
    assert.equal(map.pins[0].area.edge, "soft");
    assert.equal(map.pins[0].label, "(가)");
    assert.ok(map.pins[0].haloWidth > 0);
    assert.equal(map.pins[1].symbol, "star");
    await shot("map-soft-canvas");
  },
  async mapGlobe({page, get, shot, wait}) {
    await startMap(page, "세계 지도");
    await selectChoice(input(page, "세계 지도 범위"), {label: "북극 중심"});
    assert.equal(await input(page, "투영법").getAttribute("data-value"), "azimuthal");
    await input(page, "각도 표시").check();
    await input(page, "하천").check();
    await input(page, "호수").check();
    await selectChoice(input(page, "하천 표시 범위"), "6");
    await wait(360);
    await shot("map-polar");
    await selectChoice(input(page, "세계 지도 범위"), {label: "동아시아"});
    await choose(page, "도시");
    await choose(page, "경로 그리기");
    await find(page, "Seoul");
    await input(page, "지명 검색").fill("도쿄");
    await choose(page, "도쿄 기호로 추가");
    await choose(page, "지명으로 찍기");
    await find(page, "Osaka");
    await wait(220);
    assert.equal(await studio(page).getByText("글자 겹침", {exact: true}).count(), 0);
    await shot("map-cities");
    await page.keyboard.press("Escape");
    await choose(page, "도시");
    await find(page, "서울");
    await result(page);
    const m = await get();
    assert.equal(m.grid.labels, true);
    assert.equal(m.rivers.rank, 6);
    assert.equal(m.lakes.rank, 3);
    assert.deepEqual(
      m.pins.map((p) => p.label),
      ["A", "B", "오사카"],
    );
    assert.equal(m.pins[0].lon, 126.9978);
    assert.deepEqual(m.routes, [
      {from: 0, to: 1},
      {from: 1, to: 2},
    ]);
    await shot("map-cities-canvas");
  },
  async mapAxes({page, get, h, drag, shot, wait}) {
    await startMap(page, "세계 지도");
    await choose(page, "영역 표시");
    const sheet = await studio(page).locator(".ms-sheet").boundingBox();
    const start = {x: sheet.x + 0.46 * sheet.width, y: sheet.y + 0.43 * sheet.height};
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 132, start.y + 72, {steps: 8});
    await page.mouse.up();
    await wait(280);
    await result(page);
    const m = await get();
    await shot("map-grips-axes");
    await drag(h("A 가로 반경"), 31, 0);
    await drag(h("A 세로 반경"), 0, 25);
    await page.keyboard.down("Shift");
    await drag(h("A 영역 회전"), 55, 15);
    await page.keyboard.up("Shift");
    await wait(280);
    await drag(h("A 위치"), 28, -10);
    const n = await get();
    const a = m.pins[0],
      b = n.pins[0];
    assert.ok(b.area.rx > a.area.rx && b.area.ry > a.area.ry);
    assert.ok(b.area.angle > 0 && b.area.angle % 15 === 0);
    assert.ok((b.lon - a.lon + 360) % 360 > 0 && (b.lon - a.lon + 360) % 360 < 45);
    assert.ok(b.lat > a.lat);
    await shot("map-grips-after");
  },

  async mapGrips({page, get, h, wait, drag, shot}) {
    await startMap(page);
    await find(page, "경북");
    await choose(page, "기호 넣기");
    await input(page, "축척").check();
    await input(page, "제주도").check();
    await input(page, "도곽선").check();
    await input(page, "제주 본섬만").uncheck();
    await input(page, "제주 본섬만").check();
    await wait();
    await result(page);
    const before = await get();
    await shot("map-grips-before");
    await drag(h("A 라벨"), 37, -50);
    await h("A 라벨").dblclick();
    const text = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    await text.fill("(나)");
    await text.press("Control+Enter");
    await wait();
    await drag(h("제주도 삽도 크기"), -24, -13);
    await drag(h("축척 위치"), 23, -23);
    const m = await get();
    assert.equal(m.regions[0].label, "(나)");
    assert.ok(m.regions[0].dx > 0 && m.regions[0].dy < 0 && m.regions[0].leader);
    assert.ok(m.insets[0].width < before.insets[0].width);
    assert.equal(m.insets[0].mainIsland, true);
    assert.equal(m.frameWidth, 1);
    assert.ok(m.scaleBar.x > before.scaleBar.x);
    await shot("map-grips-korea");
    await drag(h("도곽 크기"), -44, -44);
    const reduced = await get();
    assert.ok(reduced.width < m.width);
    assert.ok(Math.abs(reduced.width / reduced.fontSize - m.width / m.fontSize) < 0.001);
    assert.ok(reduced.scaleBar.km === m.scaleBar.km);
    assert.deepEqual(reduced.view, m.view);
    await page.keyboard.press("Control+z");
    await wait(250);
    assert.deepEqual(await get(), m);
    await drag(h("왼쪽 위 도곽 크기"), 26, 12);
    const first=await get();
    assert(first.width<m.width);
    assert(Math.abs(m.x+m.width-first.x-first.width)<.01);
    assert(Math.abs(m.y+m.height-first.y-first.height)<.01);
    await page.keyboard.down("Alt");
    await drag(h("오른쪽 위 도곽 크기"), 30,-18);
    await page.keyboard.up("Alt");
    const center=await get();
    assert(center.width>first.width);
    assert(Math.abs(first.x+first.width/2-center.x-center.width/2)<.01);
    assert(Math.abs(first.y+first.height/2-center.y-center.height/2)<.01);
    assert.equal(center.scaleBar.km,m.scaleBar.km);
  },
  async mapMobile({page, shot, get, wait}) {
    await startMap(page);
    await page.setViewportSize({width: 390, height: 802});
    await wait(300);
    await shot("map-small");
    const bounds = async () => assert.ok(await studio(page).evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await bounds();
    await choose(page, "지역");
    await selectChoice(input(page, "지도 범위"), {label: "수도권"});
    await choose(page, "시군구");
    await find(page, "용인시 수지구");
    await shot("map-small-search");
    await choose(page, "속성");
    await shot("map-small-options");
    await choose(page, "기호 넣기");
    await choose(page, "속성 패널 닫기");
    await choose(page, "학생용");
    await shot("map-small-final");
    await result(page);
    await page.setViewportSize({width: 1390, height: 935});
    await wait(250);
    const m = await get();
    assert.equal(m.regions[0].label, "A");
    assert.equal(m.regions[0].id, "41465");
  },
  async mapGestures({page, shot, get, wait, drag}) {
    await startMap(page);
    await pickZone(page, "51");
    await pickZone(page, "43", "Control");
    await pickZone(page, "47", "Shift");
    await choose(page, "기호 넣기");
    assert.equal(await studio(page).locator(".ms-label-hit").count(), 3);
    await page.keyboard.press("Control+z");
    assert.equal(await studio(page).locator(".ms-label-hit").count(), 0);
    await page.keyboard.press("Control+Shift+z");
    assert.equal(await studio(page).locator(".ms-label-hit").count(), 3);
    await choose(page, "지도 선택 해제");
    await choose(page, "지도 이동");
    await drag(studio(page).locator(".ms-sheet"), 18, -17);
    await choose(page, "지도 확대");
    await wait();
    await shot("map-view");
    await result(page);
    const m = await get();
    assert.ok(m.view?.km > 0);
    assert.deepEqual(
      m.regions.map((r) => r.id),
      ["51", "43", "47"],
    );
    assert.deepEqual(
      m.regions.map((r) => r.label),
      ["A", "B", "C"],
    );
  },
  async mapReadout({page, get, drag, wait, shot, h}) {
    await startMap(page, "세계 지도");
    await choose(page, "자료 붙여넣기");
    const dialog = page.locator(".ms-paste"),
      field = dialog.getByLabel("지도 자료", {exact: true});
    await field.fill("기호\t위도\t경도\t값\nA\t37.57\t126.98\t7.6\nB\t-24.52\t-70.32\t8.3");
    await selectChoice(dialog.getByLabel("원 크기", {exact: true}), "readout");
    await dialog.getByRole("cell", {name: "7.6", exact: true}).waitFor();
    await field.press("Control+Enter");
    await dialog.waitFor({state: "hidden"});
    await wait(330);
    const boxes = studio(page).locator('[data-ms="readout"]');
    assert.equal(await boxes.count(), 2);
    const a = boxes.first(),
      b = boxes.nth(1);
    await a.click();
    await b.click({modifiers: ["Control"]});
    const before = await b.boundingBox();
    await page.keyboard.down("Shift");
    await drag(a, 24, -3);
    await page.keyboard.up("Shift");
    const after = await b.boundingBox();
    assert(after.x > before.x + 12 && Math.abs(after.y - before.y) < 2);
    await a.dblclick();
    const edit = input(page, "수치 상자 편집");
    await edit.fill("7.6 (가)");
    await edit.press("Enter");
    await a.click({button: "right"});
    await page.getByRole("menuitem", {name: "수치 상자 편집"}).click();
    await edit.fill("바꾸지 않음");
    await edit.press("Escape");
    await shot("map-readout");
    await result(page);
    const first = await get();
    assert(!first.pinScale);
    assert.equal(first.pins[0].value, 7.6);
    assert.equal(first.pins[0].readout.text, "7.6 (가)");
    assert(first.pins[0].readout.dx > 0);
    assert.equal(first.pins[1].readout.dx, first.pins[0].readout.dx);
    await drag(h("A 수치 상자"), 33, 9);
    const moved = await get();
    assert(moved.pins[0].readout.dx > first.pins[0].readout.dx);
    assert.equal(moved.pins[0].dx, first.pins[0].dx);
    await h("B 수치 상자").dblclick();
    const direct = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    await direct.fill("규모 8.3");
    await direct.press("Control+Enter");
    await wait();
    const doc = await get();
    assert.equal(doc.pins[1].value, 8.3);
    assert.equal(doc.pins[1].readout.text, "규모 8.3");
    await shot("map-readout-main");
  },
  async mapPointScale({page, wait, get, drag, h, shot}) {
    await startMap(page);
    await choose(page, "자료 붙여넣기");
    const dialog = page.locator(".ms-paste"),
      field = dialog.getByLabel("지도 자료", {exact: true});
    await field.fill("기호\t위도\t경도\t값\t구간\nA\t37.57\t126.98\t100\t2");
    await dialog
      .getByRole("alert")
      .getByText(/값과 구간/)
      .first()
      .waitFor();
    assert(await button(dialog, "자료 적용").isDisabled());
    await field.fill("기호\t위도\t경도\t값\nA\t37.57\t126.98\t100\nB\t35.18\t129.08\t400\nC\t35.15\t126.84\t245");
    await selectChoice(dialog.getByLabel("원 크기", {exact: true}), "bands");
    await shot("pin-scale-preview");
    await field.press("Control+Enter");
    await dialog.waitFor({state: "hidden"});
    await wait(300);
    const grip = studio(page).locator('[data-ms="pinRadius"] rect');
    const key = studio(page).locator('[data-ms="pinLegend"]');
    await key.waitFor();
    const points = studio(page).locator('circle[data-ms="point"]');
    const radii = () => points.evaluateAll((nodes) => nodes.map((p) => +p.getAttribute("r")));
    await points.first().click({force: true});
    await grip.waitFor();
    await wait(220);
    await shot("pin-scale-bands");
    const r = await radii();
    await drag(grip, 17, 0);
    const larger = await radii();
    assert(larger[0] > r[0]);
    assert.equal(larger[1], r[1]);
    assert.equal(await input(page, "지점 값").inputValue(), "100");
    await selectChoice(input(page, "지점 구간"), "3");
    await wait(300);
    assert((await readChoices(input(page, "지점 원 크기"))).find((item) => item.value === "area").disabled);
    await input(page, "지점 값").fill("100");
    await input(page, "지점 값").press("Enter");
    await selectChoice(input(page, "지점 원 크기"), "area");
    await wait(260);
    const previous = await radii();
    await drag(grip, 10, 0);
    const grown = await radii();
    assert(grown[0] > previous[0] && grown[1] > previous[1]);
    await shot("pin-scale-area");
    await drag(key, -30, -40);
    await result(page);
    const m = await get();
    assert.deepEqual(
      m.pins.map((p) => p.value),
      [100, 400, 245],
    );
    assert.equal(m.pinScale.mode, "area");
    assert.equal(m.pinScale.referenceValue, 400);
    assert(m.pinScale.referenceRadius > 0);
    assert(m.pinScale.legend.x > 0);
    await drag(h("지점 범례"), -25, 0);
    assert((await get()).pinScale.legend.x < m.pinScale.legend.x);
  },
  async mapPointIntervals({page, wait, get, shot}) {
    await startMap(page, "세계 지도");
    await choose(page, "자료 붙여넣기");
    const dialog = page.locator(".ms-paste"),
      field = dialog.getByLabel("지도 자료", {exact: true});
    await field.fill("경도,위도,구간\n-43.21,-22.9,3\n-70.67,-33.45,2\n-60,-3,1");
    await dialog.getByLabel("입력 지점에 지도 맞춤").check();
    await field.press("Control+Enter");
    await dialog.waitFor({state: "hidden"});
    await wait(330);
    await input(page, "2구간 이름").fill("중간");
    await input(page, "2구간 이름").press("Enter");
    await wait(230);
    await shot("pin-scale-world");
    await result(page);
    const m = await get();
    assert.equal(m.pinScale.bands[1].label, "중간");
    assert.deepEqual(
      m.pins.map((p) => p.band),
      [3, 2, 1],
    );
    assert(m.pins.every((p) => p.value === undefined));
    const b = await page.locator(".drawing text[data-label-index]").filter({hasText: "중간"}).first().boundingBox();
    await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
    const edit = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    await edit.fill("500 이상");
    await edit.press("Enter");
    await wait(350);
    assert.equal((await get()).pinScale.bands[1].label, "500 이상");
  },
  async mapSiteImport({page, wait, get, shot}) {
    await startMap(page);
    await choose(page, "자료 붙여넣기");
    const dialog = page.locator(".ms-paste"),
      field = dialog.getByLabel("지도 자료", {exact: true});
    await field.fill("위도\t기호\t경도\n37.55\tA\t126.97\n97°\tB\t129.08");
    assert.equal(await button(dialog, "지점 위경도").getAttribute("aria-pressed"), "true");
    await dialog.getByRole("alert").getByRole("button").first().click();
    assert.equal(await field.evaluate((el) => el.value.slice(el.selectionStart, el.selectionEnd)), "97°\tB\t129.08");
    assert(await button(dialog, "자료 적용").isDisabled());
    await field.fill("위도\t기호\t경도\t반지름\n북위 37도 33분\tA\t126.97\t4.2\n35.18\tB\t동경 129도 4분 48초\t3.5");
    await dialog.getByLabel("입력 지점에 지도 맞춤").check();
    await wait(200);
    const preview = dialog.getByRole("table", {name: "지점 자료 미리보기"});
    assert.deepEqual(await preview.getByRole("columnheader").allTextContents(), [
      "작업",
      "기호",
      "경도",
      "위도",
      "반지름",
    ]);
    assert.deepEqual(await preview.locator("tbody tr").first().locator("td").allTextContents(), [
      "추가",
      "A",
      "126.97°",
      "37.55°",
      "4.2",
    ]);
    await shot("map-point-paste");
    await page.setViewportSize({width: 390, height: 802});
    await wait(270);
    await shot("map-point-paste-small");
    assert(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await page.setViewportSize({width: 1390, height: 935});
    await field.press("Control+Enter");
    await dialog.waitFor({state: "hidden"});
    const pins = studio(page).locator(".ms-point");
    await wait(300);
    assert.equal(await pins.count(), 2);
    await choose(page, "지도 실행 취소");
    await wait(210);
    assert.equal(await pins.count(), 0);
    await choose(page, "지도 다시 실행");
    await wait(200);
    await choose(page, "자료 붙여넣기");
    await button(dialog, "지점 위경도").click();
    await field.fill("순번,기호,경도,위도\n2,나,129.08,35.184\n,다,127.14,36.54");
    await dialog.getByText("추가 1 · 수정 1").waitFor();
    await button(dialog, "자료 적용").click();
    await dialog.waitFor({state: "hidden"});
    await wait(180);
    assert.equal(await pins.count(), 3);
    await shot("map-point-import");
    await result(page);
    const m = await get();
    assert.deepEqual(
      m.pins.map((p) => [p.label, p.lon, p.lat, p.radius]),
      [
        ["A", 126.97, 37.55, 4.2],
        ["나", 129.08, 35.184, 3.5],
        ["다", 127.14, 36.54, undefined],
      ],
    );
  },
  async mapCategoryTable({page, shot, get, wait}) {
    await startMap(page, "세계 지도");
    const st = studio(page);
    await choose(page, "세계 주·도 켜기");
    await zone(page, "US-CA").waitFor({state: "attached"});
    await choose(page, "자료 붙여넣기");
    const dlg = page.locator(".map-data-dialog");
    const field = dlg.getByLabel("지도 자료", {exact: true});
    await field.fill("국가,주·도,분류,색상,기호\n미국,California,해안,,A\n일본,JP-13,해안,,B\n미국,Korea,내륙,,C");
    await wait();
    assert.equal(await button(dlg, "지역별 분류").getAttribute("aria-pressed"), "true");
    assert(await button(dlg, "자료 적용").isDisabled());
    await dlg.locator("[role=alert] button").first().click();
    assert.equal(
      await field.evaluate((el) => el.value.slice(el.selectionStart, el.selectionEnd)),
      "미국,Korea,내륙,,C",
    );
    await field.fill(
      "국가,주·도,분류,색상,기호\n미국,California,해안,,A\n일본,JP-13,해안,,B\n미국,US-TX,내륙,,C\n대한민국,KR-11,내륙,,D",
    );
    await selectChoice(dlg.getByLabel("새 분류 팔레트", {exact: true}), "texture");
    assert.equal(await dlg.locator(".mc-sheet-row").count(), 4);
    await shot("map-categories-table");
    await dlg.locator(".mc-sheet-row").last().click();
    await field.press("Control+Enter");
    await st.locator("[data-ms=categoryLegend]").waitFor();
    const totals = () => st.locator(".mp-count").allTextContents();
    assert.deepEqual(await totals(), ["2", "2"]);
    await shot("map-categories-imported");
    await choose(page, "분류표 붙여넣기");
    assert.equal(await button(dlg, "지역별 분류").getAttribute("aria-pressed"), "true");
    await field.fill("지역,분류,색상\nKR-11,해안,#ffbf33");
    await dlg.getByLabel("같은 분류의 기존 색도 표에 맞춰 변경").check();
    await shot("map-category-merge");
    await button(dlg, "자료 적용").click();
    await wait();
    assert.deepEqual(await totals(), ["3", "1"]);
    assert(await st.evaluate((el) => el.contains(document.activeElement)));
    await page.keyboard.press("Control+z");
    await wait();
    assert.deepEqual(await totals(), ["2", "2"]);
    await page.keyboard.press("Control+Shift+z");
    await wait();
    await result(page);
    const m = await get();
    assert.equal(m.divisions.regions.length, 4);
    assert.equal(m.divisions.regions.find((r) => r.id === "KR-11").label, "D");
    assert.equal(m.categories.groups[0].fill, "#ffbf33");
    assert.equal(m.categories.groups[1].pattern.kind, "hatch");
    assert(m.categories.legend);
  },
  async mapCategoryBatch({page, wait, shot, get}) {
    await startMap(page, "세계 지도");
    const st = studio(page);
    await choose(page, "세계 주·도 켜기");
    await zone(page, "US-CA").waitFor({state: "attached"});
    const codes = await st.locator("[data-region-id]").evaluateAll((arr) => arr.map((n) => n.dataset.regionId));
    assert.equal(codes.length, 4515);
    await choose(page, "지역 색칠");
    await choose(page, "분류표 붙여넣기");
    const dlg = page.locator(".map-data-dialog");
    const field = dlg.getByLabel("지도 자료", {exact: true});
    const start = Date.now();
    const paste = "코드\t분류\n" + codes.map((c, i) => c + "\t권역 " + ((i % 3) + 1)).join("\n");
    await field.waitFor();
    await field.focus();
    await field.fill(paste);
    assert.equal(await field.inputValue(), paste);
    await field.press("Control+z");
    assert.equal(await field.inputValue(), "");
    await field.fill("지역,분류");
    await field.selectText();
    await field.evaluate((el, data) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", data);
      const ev = new ClipboardEvent("paste", {bubbles: true, cancelable: true, clipboardData});
      el.dispatchEvent(ev);
      if (!ev.defaultPrevented) throw Error("대용량 붙여넣기를 처리하지 않았습니다.");
    }, paste);
    console.log("지도 자료 입력", Date.now() - start);
    assert.equal(await field.inputValue(), paste);
    await field.press("Control+z");
    assert.equal(await field.inputValue(), "지역,분류");
    await field.press("Control+Shift+z");
    assert.equal(await field.inputValue(), paste);
    await wait();
    assert((await dlg.locator(".mc-sheet-row").count()) < 90);
    assert(await button(dlg, "자료 적용").isEnabled());
    await dlg.locator(".ms-data-preview").evaluate((el) => (el.scrollTop = el.scrollHeight));
    await wait();
    assert((await dlg.locator(".mc-sheet-row").last().getAttribute("aria-description")).includes("4516행"));
    await shot("map-categories-all-preview");
    await button(dlg, "자료 적용").click();
    await st.locator("[data-ms=categoryLegend]").waitFor();
    console.log("세계 주·도 분류표", Date.now() - start);
    assert.deepEqual(await st.locator(".mp-count").allTextContents(), ["1505", "1505", "1505"]);
    await shot("map-categories-all");
    await result(page);
    const m = await get();
    assert.equal(m.divisions.regions.length, 4515);
    assert.equal(m.categories.groups.length, 3);
  },
  async mapData({page, shot, get, wait, drag}) {
    await startMap(page);
    await choose(page, "시군");
    await choose(page, "자료 붙여넣기");
    const field = page.getByLabel("지도 자료", {exact: true});
    await field.fill("고성군,10,A\n수원시,20,B");
    await page.locator(".ms-data-preview [role=alert]").waitFor();
    assert.ok(await button(page, "자료 적용").isDisabled());
    await field.fill("지역\t값\t기호\n강원 고성군\t0\tA\n경남 고성군\t30\tB\n수원시\t55\tC\n제주시\t22\tD");
    await wait(240);
    await shot("map-data");
    await button(page, "자료 적용").click();
    await page.locator(".ms-data-preview").waitFor({state: "hidden"});
    await wait();
    await choose(page, "지도 선택 해제");
    await input(page, "울릉도 · 독도").check();
    await input(page, "제주도").check();
    await input(page, "축척").check();
    await wait();
    await drag(studio(page).locator("[data-ms=corner][data-key=jeju]"), -21, -13);
    await drag(studio(page).locator("[data-ms=legend]"), 15, 40);
    await drag(studio(page).locator("[data-ms=km]"), -45, 0);
    await shot("map-choropleth");
    await result(page);
    const m = await get();
    assert.equal(m.regions.length, 4);
    assert.deepEqual(
      m.regions.map((r) => r.value),
      [0, 30, 55, 22],
    );
    assert.equal(m.insets.length, 3);
    assert.ok(m.insets[2].width < 0.255 * m.height - 3);
    assert.ok(m.classes.legend.y > 14);
    assert.ok(m.scaleBar.km > 0);
    assert.equal(m.classes.colors.length, 4);
    assert.ok(m.regions.every((r) => !r.fill));
    const level = page.getByRole("combobox", {name:"행정구역 단위", exact:true});
    await selectChoice(level, "province");
    const confirm = page.getByRole("dialog", {name:"시도 단위로 변경할까요?"});
    await confirm.waitFor();
    assert.equal(await confirm.getByRole("listitem").count(), 4);
    await wait(200);
    await shot("map-change-level");
    await page.keyboard.press("Escape");
    await confirm.waitFor({state:"hidden"});
    assert.deepEqual((await get()).regions, m.regions);
    assert.equal((await get()).level, "city");
    await selectChoice(level, "province");
    await button(confirm, "설정 제외하고 변경").click();
    await wait(300);
    assert.equal((await get()).level, "province");
    await page.keyboard.press("Control+z");
    await wait(300);
    assert.deepEqual((await get()).regions, m.regions);
  },
  async mapKorea({page, shot, get, wait, drag}) {
    await startMap(page);
    await shot("map-korea-start");
    await selectChoice(input(page, "지도 범위"), {label: "충청권"});
    await choose(page, "시군");
    assert.equal(await studio(page).locator("[data-region-id]").count(), 28);
    await find(page, "청주시");
    await find(page, "대전", "Control");
    await find(page, "충주시", "Control");
    assert.equal(await studio(page).locator(".ms-order-list>.ms-row").count(), 3);
    await choose(page, "음영 2");
    await selectChoice(input(page, "기호 형식"), "korean");
    await choose(page, "기호 넣기");
    await choose(page, "겹침 정리");
    await input(page, "축척").check();
    await input(page, "시도 경계").check();
    await wait();
    await shot("map-korea-selected");
    await choose(page, "지명 대조");
    await wait();
    await shot("map-korea-proof");
    assert.equal(await studio(page).locator(".ms-proof-tag").count(), 3);
    await choose(page, "학생용");
    assert.equal(await studio(page).locator(".ms-proof-tag,.ms-zone,.ms-label-hit").count(), 0);
    await shot("map-korea-print");
    await choose(page, "편집");
    await choose(page, "지도 선택 해제");
    await drag(label(page, "43110"), 55, -61);
    await label(page, "43110").dblclick();
    await input(page, "지도 기호 편집").fill("A");
    await input(page, "지도 기호 편집").press("Enter");
    await wait();
    await shot("map-korea-labeled");
    await result(page);
    let m = await get();
    assert.equal(m.type, "koreaMap");
    assert.deepEqual(m.provinces, ["30", "36", "43", "44"]);
    assert.equal(m.level, "city");
    assert.ok(m.scaleBar.km > 0);
    assert.ok(m.provinceLines);
    assert.deepEqual(
      m.regions.map((r) => r.id),
      ["43110", "30", "43130"],
    );
    assert.deepEqual(
      m.regions.map((r) => r.label),
      ["A", "(나)", "(다)"],
    );
    assert.ok(m.regions[0].dx > 0 && m.regions[0].dy < 0 && m.regions[0].leader);
    assert.ok(m.regions.every((r) => r.fill === "#c4c4c4"));
    await button(page, "지도 편집").first().click();
    await wait(350);
    await label(page, "43130").click({button: "right"});
    await page.getByRole("menuitem", {name: "지명 넣기", exact: true}).click();
    await wait();
    await result(page, "적용");
    m = await get();
    assert.equal(m.regions[2].label, "충주시");
    await page.keyboard.press("Control+z");
    await wait();
    assert.equal((await get()).regions[2].label, "(다)");
  },
  async mapWorld({page, shot, get, wait}) {
    await startMap(page, "세계 지도");
    await shot("map-world-start");
    await selectChoice(input(page, "세계 지도 범위"), {label: "동아시아"});
    await wait(500);
    await choose(page, "기호 찍기");
    for (const id of ["410", "156", "392"]) await item(page, id).click();
    await choose(page, "기호 찍기 완료");
    await choose(page, "경로 그리기");
    const sheet = await studio(page).locator(".ms-sheet").boundingBox();
    for (const [x, y] of [
      [0.25, 0.48],
      [0.64, 0.78],
      [0.82, 0.46],
    ]) {
      await page.mouse.click(sheet.x + sheet.width * x, sheet.y + sheet.height * y);
      await wait();
    }
    await shot("map-world-routes");
    await page.keyboard.press("Escape");
    await result(page);
    const m = await get();
    assert.equal(m.type, "worldMap");
    assert.deepEqual(
      m.countries.map((q) => q.label),
      ["A", "B", "C"],
    );
    assert.deepEqual(
      m.pins.map((p) => p.label),
      ["D", "E", "F"],
    );
    assert.deepEqual(m.routes, [
      {from: 0, to: 1},
      {from: 1, to: 2},
    ]);
  },
};
