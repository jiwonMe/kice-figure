import assert from "node:assert/strict";
import {selectChoice} from "./select.mjs";

async function setup(a, kind = "emptyField") {
  const {page, wait, insert, fresh, last} = a;
  await fresh();
  await insert(kind);
  const m = await last();
  assert.equal(m.type, "isolineMap");
  await page.getByRole("group", {name: "등치선 도구"}).waitFor();
  const paper = await page.locator(".drawing > svg").boundingBox();
  const zoom = paper.width / (2 * m.x + m.width);
  const xy = (x, y) => [paper.x + (m.x + m.width * x) * zoom, paper.y + (m.y + m.height * y) * zoom];
  const tap = async (x, y, opts) => {
    await page.mouse.click(...xy(x, y), opts);
    await wait(130);
  };
  const move = async (from, to, modifier) => {
    if (modifier) await page.keyboard.down(modifier);
    await page.mouse.move(...xy(...from));
    await page.mouse.down();
    await page.mouse.move(...xy(...to), {steps: 7});
    await page.mouse.up();
    if (modifier) await page.keyboard.up(modifier);
    await wait(210);
  };
  const btn = (name) => page.locator(".iso-ink").getByRole("button", {name, exact: true});
  return {m, zoom, xy, tap, move, btn};
}
export default {
  async isoAreas(a) {
    const {page, wait, last, h, drag, shot} = a;
    const {btn, move, zoom} = await setup(a);
    await btn("비교 구역").click();
    await move([0.33, 0.52], [0.435, 0.675]);
    const t = (await last()).areas[0];
    assert.equal(t.label.text, "A");
    assert(t.rx > 0 && t.ry > 0);
    await shot("iso-area-created");
    await drag(h("A 비교 구역 이름표"), 85 * zoom, -76 * zoom);
    const q = (await last()).areas[0];
    assert(Math.abs(q.label.dx - 85) < 2 && Math.abs(q.label.dy + 76) < 2);
    await shot("iso-area-leader");
    await h("A 비교 구역 이름표").dblclick();
    const text = page.getByRole("textbox", {name: "라벨 편집"});
    await text.fill("㉠");
    await text.press("Enter");
    await wait();
    assert.equal((await last()).areas[0].label.text, "㉠");
    await drag(h("A 비교 구역 가로 +"), 12 * zoom, 0);
    assert(Math.abs((await last()).areas[0].rx - t.rx - 12) < 1.5);
    await page.keyboard.down("Shift");
    await drag(h("A 비교 구역 회전"), 25 * zoom, 42 * zoom);
    await page.keyboard.up("Shift");
    const r = (await last()).areas[0];
    assert(r.angle && r.angle % 15 === 0);
    await drag(h("A 비교 구역 지시선 연결점"), -26 * zoom, 11 * zoom);
    assert(Number.isFinite((await last()).areas[0].port));
    await shot("iso-area-rotated");
    await page.getByRole("button", {name: "연결점 자동 배치"}).click();
    await wait();
    assert.equal((await last()).areas[0].port, undefined);
    await page.keyboard.press("Control+d");
    await wait();
    assert.equal((await last()).areas[1].label.text, "B");
  },
  async isoShared(a) {
    const {page, shot, wait, h, drag, last} = a;
    const {tap, move, zoom} = await setup(a, "studyAreas");
    const rim = (q) => [
      (q.x +
        q.rx * 0.70710678 * Math.cos((q.angle * Math.PI) / 180) -
        q.ry * 0.70710678 * Math.sin((q.angle * Math.PI) / 180)) /
        432,
      (q.y +
        q.rx * 0.70710678 * Math.sin((q.angle * Math.PI) / 180) +
        q.ry * 0.70710678 * Math.cos((q.angle * Math.PI) / 180)) /
        266,
    ];
    const m = await last();
    const x = rim(m.areas[0]),
      y = rim(m.areas[1]);
    await tap(...x);
    await page.keyboard.down("Shift");
    await tap(...y);
    await page.keyboard.up("Shift");
    await shot("iso-two-areas");
    await tap(...y, {button: "right"});
    await page.getByRole("menuitem", {name: "이름표 하나로 연결"}).click();
    await wait(240);
    await shot("iso-common-label");
    let f = await last();
    assert.equal(f.areas[1].share, "A");
    assert.equal(await page.locator('[data-gizmo="isoLabel"]').count(), 1);
    await drag(h("A 비교 구역 지시선 분기점"), 12 * zoom, 5 * zoom);
    f = await last();
    assert(f.areas[0].label.joint);
    await shot("iso-area-joint");
    await move(x, [x[0] + 0.025, x[1] - 0.066], "Alt");
    const r = await last();
    const after = r.areas[0],
      before = f.areas[0];
    assert(Math.abs(after.x - before.x) > 7);
    assert(Math.abs(after.x + after.label.dx - before.x - before.label.dx) < 0.08);
    await page.getByRole("button", {name: "구역 이름표 분리"}).click();
    await wait();
    assert.equal((await last()).areas[1].share, undefined);
    assert.equal(await page.locator('[data-gizmo="isoLabel"]').count(), 2);
  },
  async isoGrid(a) {
    const {page, wait, shot, last} = a;
    const {btn} = await setup(a);
    const enter = () => btn("관측값으로 등치선 만들기").click();
    const modal = page.locator(".ob-dialog");
    const button = (name) => modal.getByRole("button", {name, exact: true});
    const svg = modal.locator(".ob-render svg");
    await enter();
    await svg.waitFor();
    const step = modal.getByRole("spinbutton", {name:"수치 간격"});
    const initial = await step.inputValue();
    await step.fill("5/0");
    assert.equal(await step.getAttribute("aria-invalid"), "true");
    await step.press("Escape");
    assert(await modal.isVisible());
    assert.equal(await step.inputValue(), initial);
    await step.fill("1 + 2 × 2");
    await step.press("Enter");
    assert.equal(await step.inputValue(), "5");
    await step.press("Shift+ArrowUp");
    assert.equal(await step.inputValue(), "15");
    await step.fill(initial);
    await step.press("Enter");
    await modal.locator('[data-cell="D3"]').click();
    await modal.locator('[data-sample="D3"][data-active="true"]').waitFor();
    await wait(220);
    await shot("iso-matrix");
    await button("관측 위치").click();
    await button("함몰지").click();
    await wait(420);
    await shot("iso-matrix-hollow");
    await button("취소").click();
    await wait();
    assert.equal((await last()).lines.length, 0);
    await enter();
    await button("텍스트 붙여넣기").click();
    await modal.locator("textarea").fill("1,2,4\n3,,4");
    await modal.getByRole("alert").filter({hasText: "B2"}).waitFor();
    assert(await button("등치선 적용").isDisabled());
    await modal.locator("textarea").fill("3,3\n3,3");
    await button("표").click();
    assert.equal(await modal.locator("[data-cell]").count(), 4);
    assert(await button("등치선 적용").isDisabled());
    await button("텍스트 붙여넣기").click();
    await modal.locator("textarea").fill("0,5,10\n0,5,10\n0,5,10");
    await modal.getByLabel("단위", {exact: true}).fill("℃");
    await button("표").click();
    assert.equal(await modal.locator("[data-cell]").count(), 9);
    await svg.waitFor();
    const cell = modal.locator('[data-cell="B2"]');
    await cell.fill("6");
    await cell.press("Control+Enter");
    await modal.waitFor({state: "hidden"});
    await wait(260);
    const m = await last();
    assert.equal(m.grid.values[1][1], 6);
    assert.deepEqual(
      m.lines.map((row) => row.value),
      ["2℃", "4℃", "6℃", "8℃"],
    );
    await shot("iso-matrix-done");
    await page.getByRole("button", {name: "관측표에서 분리해 보관"}).click();
    await wait();
    const one = await last();
    assert.equal(one.lines[0].gridLevel, undefined);
    await page.getByRole("button", {name: "저장된 관측표 편집"}).click();
    assert.equal(await cell.inputValue(), "6");
    await modal.getByLabel("수치 간격", {exact: true}).fill("5");
    await svg.waitFor();
    await button("등치선 적용").click();
    await wait(300);
    const n = await last();
    assert.deepEqual(
      n.lines.map((row) => row.value),
      ["2℃", "5℃"],
    );
    assert.deepEqual(n.lines[0], one.lines[0]);
    await page.keyboard.press("Control+z");
    await wait(400);
    assert.deepEqual((await last()).lines, one.lines);
  },
  async isoGridKeep(a) {
    const {page, wait, shot, last} = a;
    const {btn, m} = await setup(a, "isolineMap");
    const modal = page.locator(".ob-dialog");
    await btn("관측값으로 등치선 만들기").click();
    await modal.getByRole("button", {name: "함몰지", exact: true}).click();
    await modal.locator(".ob-render svg").waitFor();
    await wait(300);
    await shot("iso-matrix-keep");
    await modal.getByRole("button", {name: "등치선 적용"}).click();
    await wait(280);
    const n = await last();
    assert.deepEqual(n.lines.slice(0, m.lines.length), m.lines);
    assert(n.lines.some((q) => q.hachures));
    assert.deepEqual(n.stations, m.stations);
    await btn("관측값으로 등치선 만들기").click();
    await selectChoice(modal.getByLabel("기존 선 처리"), "replace");
    await modal.getByRole("button", {name: "산지", exact: true}).click();
    await modal.locator(".ob-render svg").waitFor();
    await wait(260);
    await shot("iso-matrix-replace");
    await page.setViewportSize({width: 390, height: 744});
    await wait(220);
    const box = await modal.boundingBox();
    assert(box.x >= 0 && box.x + box.width <= 391 && box.y > 0);
    assert(await modal.locator(".ob-content").evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await modal.locator(".ob-render svg").scrollIntoViewIfNeeded();
    await shot("iso-matrix-phone");
    await page.setViewportSize({width: 1390, height: 935});
    await page.keyboard.press("Escape");
    await modal.waitFor({state: "hidden"});
    assert.deepEqual((await last()).lines, n.lines);
  },
  async isoBlank(a) {
    const {page, wait, shot, last} = a;
    const {btn, tap, move} = await setup(a);
    await shot("iso-empty");
    await btn("선 그리기").click();
    for (const pt of [
      [0.001, 0.42],
      [0.24, 0.29],
      [0.6, 0.46],
      [0.99, 0.32],
    ])
      await tap(...pt);
    await shot("iso-start");
    await page.keyboard.press("Enter");
    await wait(320);
    await shot("iso-line");
    const q = await last();
    assert.equal(q.lines.length, 1);
    assert.equal(q.lines[0].knots.length, 4);
    assert.equal(q.lines[0].knots[0].x, 0);
    await btn("고리").click();
    await move([0.46, 0.73], [0.67, 0.89]);
    assert((await last()).lines[1].closed);
    await btn("관측점").click();
    await tap(0.24, 0.29);
    await shot("iso-placed");
    const s = await last();
    assert.equal(s.stations[0].position.line, "L1");
    await btn("선 그리기").click();
    await tap(0.16, 0.15);
    await tap(0.29, 0.2);
    await page.keyboard.press("Escape");
    await wait();
    assert.equal((await last()).lines.length, 2);
  },
  async isoInspect(a) {
    const {page, shot, h, drag, last, wait} = a;
    const {m} = await setup(a, "isolineMap");
    await shot("iso-base");
    await drag(h("A 관측점"), 58, -6);
    const q = await last();
    assert(q.stations[0].position.at > m.stations[0].position.at + 0.03);
    assert.equal(q.stations[0].position.line, "L2");
    await page.keyboard.down("Alt");
    await drag(h("A 관측점"), 12, 39);
    await page.keyboard.up("Alt");
    assert("x" in (await last()).stations[0].position);
    await h("A 관측점").click({button: "right"});
    await page.getByRole("menuitem", {name: "가까운 등치선에 연결"}).click();
    await wait();
    assert("line" in (await last()).stations[0].position);
    const el = () =>
      page
        .locator('[data-gizmo="isoLabel"]')
        .filter({has: page.locator(".iso-baseline")})
        .first()
        .locator(".handle-target");
    await drag(el(), 54, 3);
    const a1 = await last();
    assert(a1.lines[0].labels[0] > m.lines[0].labels[0] + 0.02);
    await el().dblclick();
    const label = page.getByRole("textbox", {name: "라벨 편집"});
    await label.fill("12.5");
    await label.press("Enter");
    await wait();
    assert.equal((await last()).lines[0].value, "12.5");
    await shot("iso-caption");
  },
  async isoKnots(a) {
    const {page, wait, shot, last, h, drag} = a;
    const {tap, xy, btn, zoom} = await setup(a, "isolineMap");
    // Insert on the first curve by its printed location, away from existing knots.
    const pt = xy(0.635, 0.224);
    await page.mouse.dblclick(...pt);
    await wait();
    let m = await last();
    assert.equal(m.lines[0].knots.length, 8);
    await shot("iso-split");
    const keys = page.locator('[data-gizmo="curveKnot"]');
    assert.equal(await keys.count(), 8);
    assert.equal(await page.locator('[data-gizmo="curveTangent"]').count(), 2);
    const k = keys.nth(2).locator(".handle-target");
    await k.click();
    await keys
      .nth(3)
      .locator(".handle-target")
      .click({modifiers: ["Control"]});
    await wait();
    await shot("iso-two-nodes");
    await drag(k, 0, 13 * zoom);
    const n = await last();
    for (const i of [2, 3]) assert(Math.abs(n.lines[0].knots[i].y - m.lines[0].knots[i].y - 13) < 1.1);
    assert.equal(n.lines[0].knots[1].y, m.lines[0].knots[1].y);
    await page.keyboard.press("Escape");
    await wait();
    await tap(0.667, 149 / 266, {button: "right"});
    await page.getByRole("menuitem", {name: "선 위에 관측점 추가"}).click();
    await wait();
    assert.equal((await last()).stations[2].position.line, "L3");
    await btn("수치").click();
    await tap(0.667, 149 / 266);
    await wait();
    assert.equal((await last()).lines[2].labels.length, 2);
    await btn("제어점").click();
    await tap(0.667, 194 / 266);
    assert.equal((await last()).lines[3].knots.length, 7);
    await page.keyboard.press("Escape");
    await wait();
    await a.page.locator(".iso-list button").nth(3).click();
    await btn("다음 등치선 복제").click();
    assert.equal((await last()).lines[5].value, "20");
  },
  async isoMulti(a) {
    const {page, wait, shot, last} = a;
    const {tap, zoom, move} = await setup(a, "isolineMap");
    await tap(0.667, 59 / 266);
    await tap(0.667, 104 / 266, {button: "left", modifiers: undefined});
    await page.keyboard.down("Shift");
    await tap(0.667, 59 / 266);
    await page.keyboard.up("Shift");
    await wait();
    await shot("iso-pair");
    const m = await last();
    await move([0.667, 59 / 266], [0.667, 70 / 266]);
    const n = await last();
    for (const i of [0, 1]) assert(Math.abs(n.lines[i].knots[0].y - m.lines[i].knots[0].y - 11) < 1.65);
    assert.equal(n.lines[2].knots[0].y, m.lines[2].knots[0].y);
    await page.keyboard.press("Control+d");
    await wait();
    const r = await last();
    assert.equal(r.lines.length, 7);
    assert.deepEqual(
      r.lines
        .slice(-2)
        .map((v) => v.value)
        .sort(),
      ["12", "14"],
    );
    await page.keyboard.press("Backspace");
    await wait();
    assert.equal((await last()).lines.length, 5);
    await page.keyboard.press("Control+z");
    await wait();
    assert.equal((await last()).lines.length, 7);
  },
  async isoKeys(a) {
    const {page, wait, last, h, drag, shot} = a;
    const {m, tap} = await setup(a, "terrainMap");
    await page.getByRole("button", {name: "방위표", exact: true}).click();
    await wait();
    await page.keyboard.down("Shift");
    await drag(h("방위표 회전"), 20, 7);
    await page.keyboard.up("Shift");
    const north = (await last()).north;
    assert(north.angle > 0 && north.angle % 15 === 0);
    await page.getByRole("button", {name: "축척", exact: true}).click();
    await wait();
    await drag(h("축척 막대 길이"), -12, 0);
    assert((await last()).scaleBar.width < m.scaleBar.width);
    await page.locator(".iso-list button").last().click();
    await wait();
    await shot("iso-hollow");
    const r = m.lines[4].knots[0].x;
    await drag(h("닫힌 선 크기"), 11, 0);
    assert((await last()).lines[4].knots[0].x > r);
    await page.locator(".iso-list button").nth(2).click();
    await page.keyboard.press("Delete");
    await wait();
    const n = await last();
    assert.equal(n.lines.length, 4);
    assert("x" in n.stations[0].position);
    await page.getByRole("button", {name: "데이터", exact: true}).first().click();
    await page.getByRole("grid", {name: "등치선 자료"}).waitFor();
  },
  async isoTerrain(a) {
    const {page, wait, shot, last} = a;
    const {btn, m} = await setup(a);
    await btn("관측값으로 등치선 만들기").click();
    const panel = page.locator(".ob-dialog");
    const load = panel.getByLabel("실제 지형 불러오기");
    await selectChoice(load, {label: "양구 · 해안분지"});
    const virtual = panel.locator(".sheet-window");
    await virtual.locator('table[aria-rowcount="147"]').waitFor();
    assert((await virtual.locator("[data-cell]").count()) < 500);
    await panel.locator(".survey-source button").click();
    await panel.getByText(/produced using Copernicus/).waitFor();
    await panel.locator(".survey-source button").click();
    await wait(600);
    await shot("iso-survey");
    const address = panel.getByRole("textbox", {name: "셀로 이동"});
    await address.fill("GD147");
    assert.equal(await address.getAttribute("aria-invalid"), "true");
    await address.fill("gc146");
    await address.press("Enter");
    await virtual.locator('[data-cell="GC146"]:focus').waitFor();
    await page.keyboard.press("ArrowLeft");
    await virtual.locator('[data-cell="GB146"]:focus').waitFor();
    await page.keyboard.press("Shift+ArrowUp");
    assert.equal(await virtual.locator('td[aria-selected="true"]').count(), 2);
    await wait(180);
    const preview = panel.locator(".ob-points");
    const b = await preview.boundingBox();
    await page.mouse.move(b.x + 0.634 * b.width, b.y + 0.601 * b.height);
    const key = await panel.locator(".ob-cursor b").innerText();
    assert(/^[A-Z]{2}\d\d$/.test(key));
    await page.mouse.click(b.x + 0.634 * b.width, b.y + 0.601 * b.height);
    const input = virtual.locator('[data-cell="' + key + '"]:focus');
    await input.waitFor();
    await wait();
    await shot("iso-survey-jump");
    assert(
      await input.evaluate((el) => {
        const rect = el.getBoundingClientRect(),
          clip = el.closest(".sheet-window").getBoundingClientRect();
        return (
          rect.left >= clip.left &&
          rect.right <= clip.right + 1 &&
          rect.top >= clip.top &&
          rect.bottom <= clip.bottom + 1
        );
      }),
    );
    const prior = Number(await input.inputValue());
    await input.fill(String(prior + 1));
    await input.press("Tab");
    assert.notEqual(await virtual.locator("input:focus").getAttribute("data-cell"), key);
    await wait(400);
    await panel.getByRole("button", {name: "등치선 적용"}).click();
    await panel.waitFor({state: "hidden"});
    await wait(460);
    await shot("iso-survey-applied");
    const field = await last();
    assert.equal(field.grid.values.length, 146);
    assert.match(field.name, /해안분지/);
    const [, letters, row] = key.match(/^([A-Z]+)(\d+)$/);
    const col = [...letters].reduce((s, c) => s * 26 + c.charCodeAt(0) - 64, 0);
    assert.equal(field.grid.values[Number(row) - 1][col - 1], prior + 1);
    assert(field.lines.length > 10 && field.lines.every((l) => l.gridLevel !== undefined));
    assert.equal(field.areas, undefined);
    assert.equal(field.grid.generate, undefined);
    assert.equal(field.scaleBar.text, "1 km");
    assert(Math.abs(field.width + 2 * field.x - (m.width + 2 * m.x)) < 0.02);
    assert(Math.abs(field.height + 2 * field.y - (m.height + 2 * m.y)) < 0.02);
    await btn("관측값으로 등치선 만들기").click();
    await selectChoice(load, {label: "제주 · 산굼부리"});
    await panel.getByText(/적용하면 이 지도의/).waitFor();
    await panel.getByRole("button", {name: "되돌리기"}).click();
    await virtual.locator('table[aria-rowcount="147"]').waitFor();
    await panel.getByRole("button", {name: "취소"}).click();
    assert.deepEqual((await last()).grid, field.grid);
    await page.keyboard.press("Control+z");
    await wait(370);
    assert.equal((await last()).lines.length, 0);
  },
  async isoGeo(a) {
    const {page, get, wait, h, shot, drag} = a;
    await page.goto("http://figure.test/?figure=2023-JUN-hangukji-Q16-F01");
    await page.getByRole("group", {name: "등치선 도구"}).waitFor();
    await wait(230);
    const before = await get();
    assert(before.lines.length && before.grid.geo);
    await shot("iso-geo-raw");
    await drag(h("A 비교 구역 이름표"), 22, -20);
    const x = page.getByRole("spinbutton", {name: "경도", exact: true});
    await x.waitFor();
    assert.match(await page.locator(".survey-alt").first().textContent(), /표고 약/);
    const lon = before.grid.geo.west + 0.44 * (before.grid.geo.east - before.grid.geo.west);
    await x.fill(lon.toFixed(6));
    await x.press("Enter");
    await wait(400);
    await shot("iso-geo-moved");
    const after = await get();
    assert(Math.abs(after.areas[0].x / after.width - 0.44) < 0.001);
    assert.notEqual(after.areas[0].label.dx, before.areas[0].label.dx);
    assert.deepEqual(after.areas[2], before.areas[2]);
    assert.deepEqual(after.lines, before.lines);
    await page.goto("http://figure.test/?figure=2027-SEP-hangukji-Q12-F01");
    await page.getByRole("group", {name: "등치선 도구"}).waitFor();
    await wait(180);
    await shot("iso-geo-jeju");
    const first = await get();
    assert.equal(first.grid.values.length, 81);
    const paper = await page.locator(".drawing > svg").boundingBox();
    await page.mouse.click(paper.x + paper.width * 0.76, paper.y + paper.height * 0.51);
    await page.getByRole("button", {name: "성인봉 관측점"}).waitFor();
    assert((await page.locator("path.iso-site").count()) > 0);
    await shot("iso-geo-summit");
  },
  async isoSurveySize(a) {
    const {page, get, wait, h, drag, shot} = a;
    await page.goto("http://figure.test/?figure=2023-JUN-hangukji-Q16-F01");
    await page.getByRole("group", {name: "등치선 도구"}).waitFor();
    const before = await get();
    const width = page.getByRole("spinbutton", {name: "지도 너비", exact: true});
    await width.fill(String(before.width * 0.9));
    await width.press("Enter");
    await wait(350);
    const resized = await get();
    assert(Math.abs(resized.height / before.height - 0.9) < 0.0001);
    assert(Math.abs(resized.scaleBar.width / before.scaleBar.width - 0.9) < 0.0001);
    assert.deepEqual(resized.grid.values, before.grid.values);
    await page.getByRole("button", {name: "축척", exact: true}).click();
    const metres = page.getByRole("spinbutton", {name: "실제 거리 (m)", exact: true});
    await metres.fill("500");
    await metres.press("Enter");
    await wait(300);
    assert.equal((await get()).scaleBar.text, "500 m");
    await page.keyboard.down("Shift");
    await drag(h("축척 막대 길이"), -46, 0);
    await page.keyboard.up("Shift");
    await shot("iso-survey-size");
    const scale = (await get()).scaleBar;
    assert(/^(250|200|100) m$/.test(scale.text), scale.text);
  },
  async isoEarth(a) {
    const {page, wait, get, drag, h, shot} = a;
    await page.goto("http://figure.test/?figure=2026-JUN-earth2-Q09-F01");
    await page.getByRole("group", {name: "등치선 도구"}).waitFor();
    await wait();
    const before = await get();
    assert.equal(before.type, "isolineMap");
    await shot("iso-earth-before");
    await drag(h("B 관측점"), -14, 43);
    await shot("iso-earth-after");
    const after = await get();
    assert.equal(before.stations[1].position.line, after.stations[1].position.line);
    assert.notEqual(before.stations[1].position.at, after.stations[1].position.at);
    assert.deepEqual(before.stations[2], after.stations[2]);
  },
};
