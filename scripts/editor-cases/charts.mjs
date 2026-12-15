import assert from "node:assert/strict";
import {selectChoice} from "./select.mjs";

export default {
  async elevationProfile({page, insert, get, shot, wait, drag, h, pick}) {
    await insert("고도·수심 단면도");
    const b = (name) => page.getByRole("button", {name, exact: true});
    await b("단면 자료 편집").waitFor();
    const first = await get();
    assert.equal(first.dataView, "elevationProfile");
    await shot("elevation-start");
    await b("단면 자료 편집").click();
    const dialog = page.locator(".elevation-dialog");
    const t = dialog.getByRole("textbox", {name: "거리와 고도"});
    await t.fill("0\t10\n4\t15\n3\t42");
    assert.match(await dialog.getByRole("alert").textContent(), /3행/);
    assert(await b("적용").isDisabled());
    await t.fill("거리(km)\t고도(m)\n0\t-1350\n500\t4200\n880\t500\n1300\t-2800\n1800\t-3600\n2500\t1500\n3000\t80");
    await dialog.getByRole("button", {name: "바닷물"}).click();
    await b("● — ○").click();
    await dialog.locator(".msw-proof[aria-busy=false]").waitFor();
    await shot("elevation-print");
    await b("적용").click();
    await wait(300);
    const m = await get(),
      s = m.series[0];
    assert.equal(s.knots.length, 7);
    assert.equal(s.fillSide, "below");
    assert.equal(s.baseline, 0);
    assert.equal(s.knots[0].dotFill, "black");
    assert.equal(s.knots.at(-1).dotFill, "white");
    await b("최저 −3,600 m").click();
    await b("㉠으로 강조").click();
    await wait(300);
    const knot = async () => (await get()).series[0].knots[4];
    const before = await knot();
    assert.equal(before.label.text, "ㄱ");
    assert(before.label.circle > 0 && before.highlight);
    const size = h("단면 5 강조 타원 너비 · Shift로 비율 고정");
    await size.waitFor();
    await shot("elevation-highlight");
    await drag(size, -13, 0);
    assert((await knot()).highlight.rx > before.highlight.rx);
    assert.equal((await knot()).x, before.x);
    await page.keyboard.press("Control+z");
    await wait(300);
    assert.deepEqual(await knot(), before);
    await pick("단면 채우기", "land");
    assert.equal((await get()).series[0].baseline, m.yAxis.min);
    await shot("elevation-done");
  },
  async choiceGrid({page, insert, get, wait, shot, drag}) {
    await insert("선택지 조합표");
    const b = (name) => page.getByRole("button", {name, exact: true});
    const grip = (i) => b("①②③④⑤⑥"[i - 1] + " 선택지 이동");
    const rows = async () =>
      (await get()).rows.map((r) => r.cells.map((c) => (typeof c === "object" ? c.text : c)).join(""));
    const cell = (name) => page.getByRole("gridcell", {name, exact: true}).first();
    await grip(1).waitFor({timeout: 4500});
    await shot("choices-start");
    const original = await rows();
    const a = await grip(1).boundingBox(),
      c = await grip(3).boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2, {steps: 8});
    await wait(150);
    await shot("choices-drop");
    await page.mouse.up();
    await wait(390);
    // Reading the JSON opens the source panel and takes focus away from the cell grid.
    assert.equal(await grip(3).getAttribute("aria-pressed"), "true");
    await page.keyboard.press("Alt+ArrowUp");
    await wait(290);
    assert.deepEqual(await rows(), ["(가)(나)", "BC", "AB", "BD", "CA", "DC"]);
    await grip(3).click({modifiers: ["Shift"]});
    await grip(4).click({modifiers: ["ControlOrMeta"]});
    assert.equal(await grip(4).getAttribute("aria-pressed"), "true");
    await grip(4).click({modifiers: ["ControlOrMeta"]});
    assert.equal(await grip(4).getAttribute("aria-pressed"), "false");
    await grip(3).click({button: "right"});
    await page.getByRole("menuitem", {name: "선택지 위로"}).click();
    await wait(300);
    assert.deepEqual((await rows()).slice(1, 4), ["AB", "BD", "BC"]);
    await cell("B2").dblclick();
    const edit = page.getByRole("textbox", {name: "라벨 편집"});
    await edit.waitFor();
    await edit.fill("D");
    await edit.press("Enter");
    await wait(290);
    assert.equal((await rows())[1], "AD");
    await cell("A2").click();
    await page.locator(".table-body").evaluate((el, text) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", text);
      el.dispatchEvent(new ClipboardEvent("paste", {bubbles: true, cancelable: true, clipboardData}));
    }, "A\tB\nA\tB\nC\tD");
    await wait(290);
    await page.getByText("② 조합이 ①과 같습니다.").waitFor();
    await grip(2).click();
    await page.keyboard.press("Delete");
    await wait(320);
    await b("빈칸 채우기").click();
    await wait(360);
    assert.ok((await rows()).every((q) => q.length >= 2));
    assert.equal(new Set(await rows()).size, original.length);
    const slider = (name) => page.getByRole("slider", {name, exact: true}).first();
    await drag(slider("선택지 번호 간격"), -12, 0);
    assert.ok((await get()).choices.numberGap > 16);
    await drag(page.locator(".choice-slider").last(), 11, 0);
    assert.ok((await get()).choices.underlineWidth > 0);
    await shot("choices-reordered");
    const before = await rows();
    await b("일반 표로 표시").click();
    await wait(350);
    assert.equal((await get()).choices, undefined);
    assert.deepEqual(await rows(), before);
    await b("선택지 표로 표시").click();
    await wait(320);
    await grip(1).waitFor();
    await b("선택지 추가").click();
    await wait(320);
    await grip(6).waitFor();
    assert.deepEqual((await rows()).slice(0, -1), before);
  },
  async capitalComparison({page, insert, get, wait, shot}) {
    await insert("수도권 비교 산점도");
    const group = await get();
    assert.deepEqual(
      group.marks.map((m) => m.type),
      ["bubbleChart", "koreaMap"],
    );
    assert.equal(group.marks[1].districtView.province, "11");
    await page.locator("svg path[stroke-width]").first().waitFor({state: "attached"});
    await wait(550);
    await page.keyboard.press("Escape");
    await shot("capital-comparison");
  },
  async commuterPlot({page, wait, shot, h, get, drag, insert, pick}) {
    await insert("통근·통학 산점도");
    const initial = await get();
    assert.equal(initial.xAxis.cut.low, 35);
    assert.equal(initial.points.at(-1).x, 84.5);
    await drag(h("가로축 생략선 위치"), -39, 0);
    const moved = await get();
    assert.ok(moved.xAxis.cut.at < 0.7);
    assert.deepEqual(moved.points, initial.points);
    await shot("commuter-cut");
    await drag(h("(라) 점 위치"), -12, 0);
    const q = await get();
    assert.ok(q.points[3].x >= 75 && q.points[3].x < 84.5);
    await drag(h("(라) · 모든 점 반지름", ".handle-target"), 6, 0);
    const resized = await get();
    assert.ok(resized.dotRadius > q.dotRadius);
    assert.deepEqual(resized.points, q.points);
    const btn = (name) => page.getByRole("group", {name: "산점도 편집"}).getByRole("button", {name, exact: true});
    await btn("표 붙여넣기").click();
    const data = page.getByRole("textbox", {name: "산점도 표 붙여넣기"});
    await data.fill("기온\t인구\n10\t14\n25\t4\n14\t9");
    await data.press("Control+Enter");
    await wait(240);
    const paste = await get();
    assert.deepEqual(
      paste.points.map((q) => q.x),
      [10, 25, 14],
    );
    assert.equal(paste.yAxis.title.text, "인구");
    assert.equal(paste.xAxis.cut, undefined);
    await pick("표현 방식", "area");
    assert.equal((await get()).dotRadius, undefined);
    assert.deepEqual((await get()).points, paste.points);
  },
  async rainfall({page, insert, wait, get, shot, h, drag}) {
    await insert("월별 누적 강수량과 기온");
    const dialog = page.getByRole("dialog", {name: "월별 강수량과 평균 기온"});
    const button = (name) => page.getByRole("button", {name, exact: true}).first();
    const field = (cell) => dialog.locator('input[data-cell="' + cell + '"]');
    const paste = async (cell, value) => {
      await field(cell).click();
      await field(cell).evaluate((el, text) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData("text/plain", text);
        el.dispatchEvent(new ClipboardEvent("paste", {bubbles: true, cancelable: true, clipboardData}));
      }, value);
      await wait(250);
    };
    const m = await get();
    assert.equal(m.dataView, "monthlyRain");
    await shot("rain-new");
    await drag(h("확대도 1 가 1번 점"), -38, -5);
    assert.equal((await get()).series[0].knots[0].x, 0);
    await page.keyboard.press("Control+z");
    await wait(280);
    assert.deepEqual(await get(), m);
    await button("월별 자료 편집").click();
    await dialog.waitFor();
    await paste("A1", "90\t8\n-1\t-12");
    await dialog.getByRole("alert").waitFor();
    assert.equal(await field("A1").inputValue(), "26");
    const data = [
      "월\t가 강수량\t가 기온",
      ...Array.from({length: 12}, (_, j) => [j + 1 + "월", 202, -12 + j * 3].join("\t")),
    ].join("\n");
    await paste("A1", data);
    assert.equal(await field("A1").inputValue(), "202");
    assert.equal(await field("B1").inputValue(), "-12");
    await button("누적 강수량").click();
    assert.equal(await field("A12").inputValue(), "2424");
    await paste("A2", "120");
    await dialog.getByRole("alert").waitFor();
    assert.equal(await field("A2").inputValue(), "404");
    await button("그달 강수량").click();
    await button("마지막 지점 복제").click();
    await field("F1").waitFor();
    await paste("E1", "28\t4");
    await button("축 범위 늘리기").click();
    await wait(280);
    await shot("rain-stations");
    await button("완료").click();
    await wait(290);
    const p = await get();
    assert.equal(p.series.length, 3);
    assert(p.xAxis.max >= 2424 && p.yAxis.min <= -12);
    assert.equal(p.series[0].knots[11].x, 2424);
    assert.deepEqual(p.series[1], m.series[1]);
    assert.equal(p.series[2].knots[0].x, 28);
    assert.equal(p.series[2].knots[0].y, 4);
    assert.equal(p.series[2].knots[1].x, 28 + 49);
    assert(Math.abs(p.xAxis.max * p.xAxis.unit - m.xAxis.max * m.xAxis.unit) < 1e-3);
    await shot("rain-adjusted");
    await button("표기 정돈").click();
    await wait(340);
    const reorganized = await get();
    const offsets = (s) => [s.label.dx, s.label.dy];
    assert.notDeepEqual(offsets(reorganized.series[1]), offsets(reorganized.series[2]));
    const values = (plot) => plot.series.map((s) => s.knots.map((k) => [k.x, k.y]));
    assert.deepEqual(values(reorganized), values(p));
    await shot("rain-tidy");
  },
  async plotWindow({page, wait, shot, get, drag, h, pick, tap}) {
    await page.goto("http://figure.test/?figure=2027-CSAT-hangukji-Q15-F01");
    const black = h("확대도 1 라 1번 점"),
      white = h("확대도 1 나 2번 점"),
      box = h("확대도 1 이동");
    await black.waitFor();
    await wait(430);
    const before = await get();
    const zoom = await box.boundingBox(),
      top = await black.boundingBox();
    await shot("plot-window");
    await page.keyboard.down("Shift");
    await drag(black, 12, 2);
    await page.keyboard.up("Shift");
    const moved = await get(),
      from = before.series[0].knots[0],
      now = moved.series[0].knots[0];
    assert.equal(now.y, from.y);
    assert(Math.abs(now.x - from.x - (12 / zoom.width) * 150) < 1);
    assert.deepEqual(moved.insets, before.insets);
    assert.deepEqual(moved.series.slice(1), before.series.slice(1));
    assert(Math.abs((await black.boundingBox()).x - top.x - 12) < 1);
    await page.keyboard.press("Control+z");
    await wait(330);
    assert.deepEqual(await get(), before);
    const frame = async (dx = 0, dy = 0) => {
      const r = await box.boundingBox(),
        x = r.x + r.width - 6,
        y = r.y + r.height * 0.72;
      await page.mouse.move(x, y);
      await page.mouse.down();
      if (dx || dy) await page.mouse.move(x + dx, y + dy, {steps: 7});
      await page.mouse.up();
      await wait(300);
    };
    await frame();
    const corner = h("확대도 1 창 오른쪽 아래");
    await corner.waitFor();
    await drag(corner, 9, 15);
    const bigger = await get();
    const a = bigger.insets[0],
      b = before.insets[0];
    assert(a.width > b.width && a.height > b.height);
    assert.equal(a.xMin, b.xMin);
    assert.deepEqual(bigger.series, before.series);
    await drag(h("확대도 1 범위 오른쪽 위"), 6, -11);
    const range = (await get()).insets[0];
    assert(range.xMax > a.xMax && range.yMax > a.yMax);
    assert.equal(range.width, a.width);
    assert.equal(range.yMin, a.yMin);
    await drag(h("확대도 1 연결선 굽힘"), 2, 11);
    assert.notEqual((await get()).insets[0].bend, a.bend);
    await drag(h("확대도 1 이동", ".plot-inset-move .handle-target"), 41, -33);
    const offset = await get();
    assert(offset.insets[0].x > a.x && offset.insets[0].y < a.y);
    assert.deepEqual(offset.series, before.series);
    await shot("plot-window-sized");
    await tap(black);
    await page.keyboard.down("Control");
    await tap(white);
    await page.keyboard.up("Control");
    await shot("plot-window-points");
    await drag(black, 6, 3);
    const multi = await get();
    assert(multi.series[0].knots[0].x > from.x);
    assert(multi.series[2].knots[1].x > offset.series[2].knots[1].x);
    const here = await black.boundingBox();
    await page.mouse.click(here.x + here.width / 2, here.y + here.height / 2, {button: "right"});
    await page.getByRole("menuitem", {name: "선택한 점 확대도 만들기"}).click();
    await wait(330);
    const extra = await get();
    assert.equal(extra.insets.length, 2);
    assert.deepEqual(extra.series, multi.series);
    for (const q of [extra.series[0].knots[0], extra.series[2].knots[1]]) {
      const v = extra.insets[1];
      assert(v.xMin < q.x && q.x < v.xMax && v.yMin < q.y && q.y < v.yMax);
    }
    await shot("plot-window-group");
    await page.locator(".right").getByText("확대도 삭제", {exact: true}).click();
    await wait(300);
    assert.deepEqual((await get()).insets, multi.insets);
    await pick("편집할 부분", "series:나");
    await pick("점 모양", "diamond");
    assert.equal((await get()).series[2].marker, "diamond");
  },
  async radarChart({page, wait, shot, h, get, drag, pick, insert}) {
    await insert("방사형 그래프");
    const bar = page.getByRole("group", {name: "방사형 그래프 편집"});
    const btn = (name) => bar.getByRole("button", {name, exact: true});
    const initial = await get();
    assert.equal(initial.type, "radarChart");
    await shot("radar-start");
    await drag(h("상업 지역 · A 값"), -24, 18);
    const moved = await get();
    assert(moved.series[0].values[3] > 42);
    assert.deepEqual(moved.series[1], initial.series[1]);
    assert.deepEqual(moved.series[0].values.slice(0, 3), [20, 10, 5]);
    await drag(h("그래프 반지름"), 0, -21);
    assert((await get()).radius > initial.radius);
    await drag(h("그래프 회전"), 24, 24);
    assert((await get()).rotation > 0);
    await page.keyboard.press("Control+z");
    await wait(350);
    assert.equal((await get()).rotation, undefined);
    await btn("표 붙여넣기").click();
    const paste = page.getByRole("textbox", {name: "방사형 그래프 표 붙여넣기"});
    await paste.fill("축\t봄\t여름\n부산\t12\t24\n서울\t21\t35");
    await bar.getByLabel("행과 열 바꾸기").check();
    await paste.press("Control+Enter");
    await bar.getByRole("alert").waitFor();
    assert.equal((await get()).spokes.length, 4);
    await paste.fill("축\t봄\t여름\t겨울\n부산\t12\t24\t43\n서울\t21\t35\t");
    await paste.press("Control+Enter");
    await wait(360);
    const m = await get();
    assert.deepEqual(
      m.spokes.map((s) => s.text),
      ["봄", "여름", "겨울"],
    );
    assert.deepEqual(
      m.series.map((s) => s.values),
      [
        [12, 24, 43],
        [21, 35, null],
      ],
    );
    const label = await page
      .locator(".drawing text[data-label-index]")
      .filter({hasText: /^여름$/})
      .first()
      .boundingBox();
    await page.mouse.dblclick(label.x + label.width / 2, label.y + label.height / 2);
    const edit = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    await edit.fill("7월");
    await edit.press("Enter");
    await wait(330);
    assert.equal((await get()).spokes[1].text, "7월");
    await pick("편집 대상", "spoke:1");
    await page.getByRole("button", {name: "시계 방향", exact: true}).click();
    await wait(310);
    const ordered = await get();
    assert.deepEqual(
      ordered.spokes.map((s) => s.text),
      ["봄", "겨울", "7월"],
    );
    assert.deepEqual(
      ordered.series.map((s) => s.values),
      [
        [12, 43, 24],
        [21, null, 35],
      ],
    );
    await btn("새 계열에 값 찍기").click();
    await wait(320);
    const b = await page.locator(".drawing>svg").boundingBox();
    const z = b.width / 660;
    const paint = async (i, modifier) => {
      const theta = (i * 2 * Math.PI) / 3;
      const r = m.radius * 0.71;
      if (modifier) await page.keyboard.down(modifier);
      await page.mouse.click(b.x + z * (m.x + r * Math.sin(theta)), b.y + z * (m.y - r * Math.cos(theta)));
      if (modifier) await page.keyboard.up(modifier);
      await wait(330);
    };
    await paint(0, "Shift");
    await paint(2, "Shift");
    assert.deepEqual((await get()).series[2].values, [40, null, 40]);
    await paint(1, "Shift");
    await shot("radar-new-series");
    await paint(2, "Alt");
    assert.deepEqual((await get()).series[2].values, [40, 40, null]);
    await btn("값 찍기 완료").click();
    await page.keyboard.press("Control+z");
    await wait(400);
    assert.deepEqual((await get()).series[2].values, [40, 40, 40]);
    await pick("편집 계열", "1");
    assert.equal(await page.locator('[data-gizmo="radarGrip"] .handle-target').count(), 4);
    assert.equal((await get()).autoLegend, true);
    await drag(h("방사형 그래프 범례"), 40, -25);
    const after = await get();
    assert.equal(after.autoLegend, false);
    await shot("radar-key");
  },
  async bubbleChart({page, wait, shot, h, get, drag, insert, pick}) {
    await insert("거품 그래프");
    const btn = (name) => page.getByRole("group", {name: "거품 그래프 편집"}).getByRole("button", {name, exact: true});
    const first = await get();
    assert.equal(first.type, "bubbleChart");
    await shot("bubble-start");
    await pick("편집 대상", "yAxis");
    await drag(h("세로축 눈금 10 위치", ".part-outline"), -3, 7);
    const tick = await get();
    assert(tick.yAxis.labelShifts["10"].y > 0);
    assert.deepEqual(tick.points, first.points);
    await page.getByRole("button", {name: "눈금 위치 초기화", exact: true}).click();
    await wait(260);
    assert(!(await get()).yAxis.labelShifts);
    await pick("편집 대상", "chart");
    await drag(h("(가) 원 중심"), 20, 14);
    const moved = await get();
    assert.ok(moved.points[0].x > first.points[0].x && moved.points[0].y < first.points[0].y);
    assert.equal(moved.points[0].value, first.points[0].value);
    await drag(h("(가) 크기 값"), 12, 0);
    const larger = await get();
    assert.ok(larger.points[0].value > moved.points[0].value);
    assert.deepEqual(larger.points[1], first.points[1]);
    await drag(h("모든 원의 배율"), 8, 0);
    const rescaled = await get();
    assert.ok(rescaled.referenceRadius > first.referenceRadius);
    assert.deepEqual(rescaled.points, larger.points);
    await btn("표 붙여넣기").click();
    const data = page.getByRole("textbox", {name: "거품 그래프 표 붙여넣기"});
    await data.fill("A\t1\t2\t-5");
    await data.press("Control+Enter");
    await page.locator('.plot-ink [role="alert"]').waitFor();
    await data.fill("기호\t기온\t인구\t연 강수량\nA\t10\t14\t2,000\nB\t25\t4\t500\nC\t14\t9\t800");
    await data.press("Control+Enter");
    await wait(310);
    const pasted = await get();
    assert.equal(pasted.points[0].value, 2000);
    assert.equal(pasted.legend.title.text, "연 강수량");
    assert.equal(pasted.xAxis.title.text, "기온");
    assert.equal(pasted.yAxis.title.text, "인구");
    assert(!pasted.xAxis.unit && !pasted.yAxis.unit);
    const edit = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    const title = await page.locator(".drawing text[data-label-index]").filter({hasText: /^A$/}).first().boundingBox();
    await page.mouse.dblclick(title.x + title.width / 2, title.y + title.height / 2);
    await edit.fill("갑");
    await edit.press("Enter");
    await wait(300);
    assert.equal((await get()).points[0].label.text, "갑");
    const board = await page.locator(".board").boundingBox();
    const z = board.width / 660;
    await btn("처음부터 원 그리기").click();
    await page.mouse.move(board.x + (first.x + first.width * 0.42) * z, board.y + (first.y - first.height * 0.42) * z);
    await page.mouse.down();
    await page.mouse.move(
      board.x + (first.x + first.width * 0.42 + 22) * z,
      board.y + (first.y - first.height * 0.42) * z,
      {steps: 7},
    );
    await wait(120);
    await shot("bubble-draw");
    await page.mouse.up();
    await wait(240);
    await page.keyboard.press("Escape");
    const drawn = await get();
    assert.equal(drawn.points.length, 1);
    assert.ok(drawn.points[0].value > 0);
    await page.keyboard.press("Control+z");
    await wait(300);
    assert.equal((await get()).points.length, 3);
  },
  async crossAxes({page, wait, shot, get, insert, pick, h, drag}) {
    await insert("편차와 비율 산점도");
    const m = await get();
    assert.equal(m.type, "signalPlot");
    assert.equal(m.xAxis.crossAt, "min");
    assert.equal(m.yAxis.min, 20);
    const x = h("가로축 교차 위치"),
      y = h("세로축 교차 위치");
    await pick("편집할 부분", "xAxis");
    await x.waitFor();
    await shot("axis-crossing");
    await page.keyboard.down("Shift");
    await drag(x, 0, -51);
    await page.keyboard.up("Shift");
    const snapped = await get();
    assert([30, 40, 50].includes(snapped.xAxis.crossAt), JSON.stringify(snapped.xAxis));
    assert.deepEqual(snapped.series, m.series);
    assert.equal(snapped.x, m.x);
    assert.equal(snapped.y, m.y);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(270);
    assert.deepEqual(await get(), m);
    await pick("편집할 부분", "yAxis");
    await pick("교차 위치", "max");
    assert.equal((await get()).yAxis.crossAt, "max");
    await y.waitFor();
    await page.keyboard.down("Control");
    await drag(y, -42, 0);
    await page.keyboard.up("Control");
    const free = await get();
    assert.equal(typeof free.yAxis.crossAt, "number");
    assert(free.yAxis.crossAt > 0 && free.yAxis.crossAt < 4 && free.yAxis.crossAt % 1 !== 0);
    assert.deepEqual(m.series, free.series);
    await shot("axis-crossing-free");
    await pick("교차 위치", "zero");
    assert.deepEqual(await get(), m);
  },
  async quadrantPlot({page, wait, shot, get, insert, pick}) {
    await insert("사분면 산점도");
    const initial = await get();
    assert.equal(initial.type,"signalPlot");
    const panel=page.locator(".plot-ink");
    const button = name => panel.getByRole("button",{name,exact:true});
    await button("좌표 붙여넣기").click();
    const area=panel.getByLabel("좌표 두 열");
    await area.fill("이름\tX\tY\n서울\t−7\t19\n대전\t2.1\t-8");
    await panel.getByLabel("기존 점 교체").check();
    await panel.getByLabel("좌표에 축 맞춤").check();
    await shot("quadrant-paste");
    await area.press("ControlOrMeta+Enter");
    await wait(240);
    const m=await get();
    assert.equal(m.series.length,1);
    assert.equal(m.series[0].markersOnly,true);
    assert.deepEqual(m.series[0].knots.map(k=>[k.label.text,k.x,k.y]),[["서울",-7,19],["대전",2.1,-8]]);
    assert.equal(m.x,initial.x);
    assert.equal(m.y,initial.y);
    assert.equal(m.xAxis.min,-m.xAxis.max);
    assert(m.xAxis.max>=7);
    assert(Math.abs(m.xAxis.max*m.xAxis.unit-initial.xAxis.max*initial.xAxis.unit)<1e-6);
    await shot("quadrant-result");
    await pick("편집할 부분", "knots:" + m.series[0].id + ":0");
    await page.getByText("점 표기 배치", {exact: true}).click();
    await page.getByText("글자 뒤 선 가리기", {exact: true}).locator("..").getByText("On", {exact: true}).click();
    await wait();
    assert.equal((await get()).series[0].knots[0].label.knockout, true);
    await page.keyboard.press("ControlOrMeta+z");
    await wait();
    assert.deepEqual(await get(),m);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(260);
    assert.deepEqual(await get(),initial);
  },
  async chartPanels({page, insert, get, wait, shot}) {
    await insert("시기별 강수량");
    const group = await get();
    assert.equal(group.type, "group");
    assert.equal(group.marks.length, 2);
    const button = (name) => page.getByRole("button", {name, exact: true}).first();
    const paste = async (cell, text) => {
      const input = page.locator('.right input[data-cell="' + cell + '"]');
      await input.click();
      await input.evaluate((el, text) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData("text/plain", text);
        el.dispatchEvent(new ClipboardEvent("paste", {bubbles: true, cancelable: true, clipboardData}));
      }, text);
      await wait(320);
    };
    await shot("rain-pair");
    await button("데이터").click();
    await paste("A1", "서해\t83\t211\n남해\t25\t54\n동해\t10\t0.5");
    const [a, b] = (await get()).marks;
    assert.equal(a.groups[0].label.text, "서해");
    assert.equal(b.groups[1].label.text, "남해");
    assert.equal(a.groups[1].values[0].value, 25);
    assert.equal(b.groups[2].values[0].value, 0.5);
    assert.equal(a.max, b.max);
    assert(a.max >= 211);
    await shot("rain-table");
    await paste("B1", "0\t오류");
    assert.deepEqual((await get()).marks, [a, b]);
    await button("속성").click();
    await page.keyboard.press("ControlOrMeta+z");
    await wait(310);
    assert.deepEqual(await get(), group);
    await button("세로").click();
    await wait(260);
    const [a1, b1] = (await get()).marks;
    assert.equal(a1.x, b1.x);
    assert(b1.y > a1.y + a1.height);
    assert.equal(b1.groups[1].values[0].value, 0.1);
    await shot("rain-vertical");
    const name = await page
      .locator(".drawing text[data-label-index]")
      .filter({hasText: /7월 강수량/})
      .first()
      .boundingBox();
    await page.mouse.dblclick(name.x + name.width / 2, name.y + name.height / 2);
    const edit = page.getByRole("textbox", {name: "라벨 편집"});
    await edit.fill("여름철 강수량");
    await edit.press("Enter");
    await wait(280);
    assert.equal((await get()).marks[1].title.text, "여름철 강수량");
  },
  async repeatChart({page, insert, get, wait, shot}) {
    await insert("월별 기온 비교");
    const m = await get();
    await page.getByRole("button", {name: "2 × 2", exact: true}).click();
    await wait(340);
    const q = await get();
    assert.equal(q.type, "group");
    assert.equal(q.marks.length, 4);
    assert.equal(q.marks[0].x, q.marks[2].x);
    assert.equal(q.marks[0].y, q.marks[1].y);
    for (const panel of q.marks)
      assert.deepEqual(
        panel.series.map((s) => s.values),
        m.series.map((s) => s.values),
      );
    await shot("repeat-grid");
    await page.keyboard.press("ControlOrMeta+z");
    await wait(310);
    assert.deepEqual(await get(), m);
  },
  async siteClimates({page, insert, get, wait, shot}) {
    await insert("지점별 기후 비교");
    const group = await get();
    assert.equal(group.marks.length, 4);
    await shot("site-grid");
    await page.getByRole("button", {name: "데이터", exact: true}).first().click();
    await page.getByRole("button", {name: "시트 확대"}).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator('input[data-cell="I2"]').fill("671");
    await dialog.locator('input[data-cell="I2"]').press("Enter");
    await wait(330);
    await shot("site-sheet");
    await page.keyboard.press("Escape");
    await dialog.waitFor({state:"hidden"});
    const q = await get();
    assert.equal(q.marks[3].series[1].values[1], 671);
    for (const row of q.marks) assert.equal(row.right.max, q.marks[3].right.max);
    assert(q.marks[0].right.max >= 671);
  },
  async monthlyChart({page, insert, get, shot, pick, h, drag, wait}) {
    await insert("월별 기온 비교");
    const m = await get();
    assert.equal(m.categories.length, 12);
    assert.equal(m.series[0].labelAt, 4.5);
    await pick("편집 대상", "series:0");
    const grip = h("(가) 이름표 연결점");
    await shot("climate-start");
    const first = await grip.boundingBox();
    assert(first);
    await drag(grip, 47, 0);
    const p = await get();
    assert(p.series[0].labelAt > 4.5);
    assert.notEqual(p.series[0].label.dx, m.series[0].label.dx);
    assert.deepEqual(p.series[0].values, m.series[0].values);
    await page.keyboard.down("Shift");
    await drag(grip, -29, 0);
    await page.keyboard.up("Shift");
    assert(Number.isInteger((await get()).series[0].labelAt));
    const v = await h("2 · (나) 값").boundingBox();
    await page.mouse.click(v.x + v.width / 2, v.y + v.height / 2, {button: "right"});
    await page.getByRole("menuitem", {name: "이름표를 이 값에 연결"}).click();
    await wait();
    assert.equal((await get()).series[1].labelAt, 1);
    await page.keyboard.press("ControlOrMeta+z");
    await wait();
    const name = await page
      .locator(".drawing text[data-label-index]")
      .filter({hasText: /^\(다\)$/})
      .first()
      .boundingBox();
    await page.mouse.dblclick(name.x + name.width / 2, name.y + name.height / 2);
    const field = page.getByRole("textbox", {name: "라벨 편집"});
    assert.equal(await field.inputValue(), "(다)");
    await field.fill("지점 C");
    await field.press("Enter");
    await wait(260);
    assert.equal((await get()).series[2].label.text, "지점 C");
    await shot("climate-label");
  },
  async categoryZero({page, get, insert, wait, h, shot, drag, pick}) {
    await insert("기온·강수량 차이");
    const current = await get();
    const grip = h("범주 이름 위치");
    const top = async (target) => (await target.boundingBox()).y;
    const labels = page.locator(".drawing text").filter({hasText: /^A$/}).first();
    const y = await top(labels);
    const start = await top(grip);
    await pick("편집 대상", "categories");
    await pick("범주 위치", "zero");
    const mid = await top(grip);
    assert.ok(start - mid > 45);
    assert.ok(Math.abs(y - (await top(labels)) - (start - mid)) < 0.5);
    await shot("category-zero");
    await page.keyboard.down("Shift");
    await drag(grip, 0, (start - mid) * 0.78);
    await page.keyboard.up("Shift");
    await wait();
    assert.equal((await get()).categoryAxis.onZero, false);
    assert.ok(Math.abs((await top(grip)) - start) < 0.5);
    await drag(grip, 0, mid - start + 2);
    const placed = await get();
    assert.equal(placed.categoryAxis.onZero, true);
    assert.deepEqual(placed.series, current.series);
    assert.ok(Math.abs((await top(grip)) - mid) < 0.5);
    await page.keyboard.down("Control");
    await drag(grip, 0, 6);
    await page.keyboard.up("Control");
    await wait();
    assert.ok(Math.abs((await top(grip)) - mid - 6) < 0.5);
    assert.equal((await get()).categoryAxis.onZero, true);
    await page.keyboard.press("Control+z");
    await wait();
    assert.deepEqual(await get(), placed);
  },
  async climateDelta({page, get, insert, tap, wait, h, shot, drag, pick}) {
    await insert("기온·강수량 차이");
    const m = await get();
    assert.equal(m.zeroLine, "center");
    const dot = h("C · 1월 기온 차이 값");
    const bar = h("C · 1월 강수량 차이 값", ".part-hit");
    const mid = async (target) => {
      const r = await target.boundingBox();
      return r.x + r.width / 2;
    };
    assert(Math.abs((await mid(dot)) - (await mid(bar))) < 0.1);
    await shot("climate-pair");
    await pick("편집 대상", "series:0");
    await pick("가로 위치", "center");
    assert(Math.abs((await mid(dot)) - (await mid(bar))) > 4);
    await tap(dot);
    await page.keyboard.down("Shift");
    await tap(bar);
    await page.keyboard.up("Shift");
    const b = await dot.boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, {button: "right"});
    await page.getByRole("menuitem", {name: "선택한 막대에 점 맞추기"}).click();
    await wait(215);
    assert.equal((await get()).series[0].alignBar, 2);
    assert(Math.abs((await mid(dot)) - (await mid(bar))) < 0.1);
    await tap(h("A · 1월 기온 차이 값"));
    await pick("편집 대상", "left");
    await drag(h("왼쪽 축 최댓값"), 0, -31);
    const out = await get();
    assert(out.left.max > 20);
    assert.equal(out.left.min, -out.left.max);
    assert.deepEqual(m.series, out.series);
    await shot("climate-axes");
    await pick("편집 대상", "chart");
    const minor = page.getByText("보조 눈금에도 격자", {exact: true});
    await minor.locator("..").getByText("On", {exact: true}).click();
    await wait();
    const fine = await get();
    assert.equal(fine.left.subdivisions, 2);
    assert.equal(fine.left.step, out.left.step);
    assert.equal(fine.gridMinor, true);
    assert.deepEqual(fine.right, out.right);
    await minor.locator("..").getByText("Off", {exact: true}).click();
    await wait();
    assert.equal((await get()).gridMinor, false);
  },
  async annualChart({page, insert, wait, shot, get, pick}) {
    await insert("연도별 추이");
    const tools = page.locator(".column-ink");
    const button = (name) => page.getByRole("button", {name, exact: true}).first();
    const m = await get();
    const labels = page.locator(".drawing text[data-label-index]");
    assert.equal(m.categoryAxis.spacing, "numeric");
    assert.equal(await labels.filter({hasText: /^2020$/}).count(), 0);
    await labels
      .filter({hasText: /^2023$/})
      .first()
      .waitFor();
    await shot("annual-chart");
    await pick("편집 대상", "series:0");
    await pick("선 종류", "chain");
    assert.equal((await get()).series[0].dash.length,4);
    await pick("편집 대상","chart");
    await button("가로축·묶음").click();
    await button("같은 간격").click();
    await wait();
    assert.equal((await get()).categoryAxis.spacing, "even");
    await button("연도·수치 간격").click();
    await wait();
    await button("전체 보기").click();
    await tools.getByRole("button", {name: "표 붙여넣기", exact: true}).click();
    const paste = page.getByRole("textbox", {name: "복합 그래프 표 붙여넣기"});
    await paste.fill("연도\t가구\t인구\n1980\t25\t40\n2000\t100\t100\n2023\t146\t138");
    await paste.press("Control+Enter");
    await wait(360);
    const x = await get();
    assert.deepEqual(x.categories, ["1980", "2000", "2023"]);
    assert.equal(x.series[0].label.text,"가구");
    const d = await page.locator(".drawing>svg").boundingBox();
    const z = d.width / 660;
    await pick("편집 계열", "0");
    await tools.getByRole("button", {name: "값 찍기", exact: true}).click();
    await page.keyboard.down("Alt");
    await page.mouse.click(d.x + (x.x + x.width * 0.738) * z, d.y + (x.y - x.height * 0.33) * z);
    await page.keyboard.up("Alt");
    await page.keyboard.press("Escape");
    await wait(250);
    assert.deepEqual((await get()).series[0].values, [25, 100, null]);
  },
  async groupedChart({page, insert, wait, get, drag, h, shot}) {
    await insert("묶음 누적 막대");
    const initial = await get();
    assert.equal(initial.categoryAxis.groups.span, 2);
    await drag(h("(가) 묶음 제목 간격"), 0, -16);
    const q = await get();
    assert(q.categoryAxis.groups.gap > initial.categoryAxis.groups.gap);
    assert.deepEqual(q.series, initial.series);
    const box = await page.locator(".drawing text[data-label-index]").filter({hasText: "(나)"}).first().boundingBox();
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    const edit = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    await edit.fill("충청");
    await edit.press("Enter");
    await wait(300);
    assert.deepEqual((await get()).categoryAxis.groups.labels, ["(가)", "충청", "(다)"]);
    await page.getByRole("button", {name: "가로축·묶음", exact: true}).click();
    await shot("grouped-chart");
    await page.getByRole("button", {name: "묶음 해제", exact: true}).click();
    await wait();
    assert.equal((await get()).categoryAxis.groups, undefined);
    await page.keyboard.press("Control+z");
    await wait(300);
    assert.equal((await get()).categoryAxis.groups.labels[1], "충청");
  },
  async comboBreak({page, wait, shot, h, get, drag, insert}) {
    await insert("기후 그래프");
    const before = await get();
    const action = name => page.locator(".right .science-row").getByText(name, {exact:true}).first();
    await action("축 생략").click();
    await wait();
    const m = await get();
    assert(m.cut && m.cut.right);
    await drag(h("생략선 위치", ".handle-target"), 0, -13);
    const moved = await get();
    assert(moved.cut.at > m.cut.at);
    assert.deepEqual(moved.cut.right, m.cut.right);
    assert.deepEqual(moved.series, before.series);
    await shot("combo-break");
    await action("빈 구간 다시 찾기").click();
    await wait();
    assert.deepEqual((await get()).cut, m.cut);
    await action("생략선 삭제").click();
    await wait();
    assert.deepEqual(await get(), before);
    await page.keyboard.press("ControlOrMeta+z");
    await wait();
    assert.deepEqual((await get()).cut, m.cut);
  },
  async comboStack({page, wait, shot, h, get, drag, pick, insert}) {
    await insert("누적 막대와 점");
    const before = await get();
    assert.equal(before.type, "comboChart");
    assert(before.stacked);
    await drag(h("(나) · 유소년층 값", ".part-hit"), 0, -21);
    const after = await get();
    const [a, b, c, d] = after.series.map((s) => s.values[1]);
    assert(a > 18 && b < 66 && a + b + c === 100);
    assert.equal(d, before.series[3].values[1]);
    await shot("combo-stack");
    await drag(h("(나) · 주택 중 아파트 비율 값"), 0, 26);
    const point = await get();
    assert(point.series[3].values[1] < d);
    assert.deepEqual(point.series.slice(0, 3), after.series.slice(0, 3));
    await pick("기준 축", "right");
    const right = await get();
    assert.equal(right.series[3].axis, "right");
    assert.equal(right.right.max, 100);
    assert(!right.right.title);
    await page.locator(".tabs").getByText("데이터").click();
    await wait();
    const cell = page.getByLabel("B1 유소년층", {exact: true});
    await cell.dblclick();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("7.5");
    await page.keyboard.press("Enter");
    await wait(280);
    assert.equal((await get()).series[0].values[0], 7.5);
  },
  async comboChart({page, wait, shot, h, get, drag, pick, insert}) {
    await insert("기후 그래프");
    const btn = (name) => page.locator(".column-ink").getByRole("button", {name, exact: true});
    const initial = await get();
    assert.equal(initial.type, "comboChart");
    assert.equal(initial.categories.length, 12);
    await shot("combo-graph");
    const edit = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    const tick = await page.locator(".drawing text[data-label-index]").filter({hasText: /^100$/}).first().boundingBox();
    await page.mouse.dblclick(tick.x + tick.width / 2, tick.y + tick.height / 2);
    await edit.fill("㉠");
    await edit.press("Tab");
    await wait(320);
    assert.equal(await edit.inputValue(), "200");
    await edit.press("Escape");
    assert.equal((await get()).right.labels["100"], "㉠");
    await wait();
    await drag(h("2 · 기온 값"), 0, 24);
    const colder = await get();
    assert(colder.series[1].values[1] < initial.series[1].values[1]);
    assert.deepEqual(colder.series[0], initial.series[0]);
    await drag(h("4 · 강수량 값", ".part-hit"), 0, -22);
    const rain = await get();
    assert(rain.series[0].values[3] > initial.series[0].values[3]);
    assert.deepEqual(rain.series[1], colder.series[1]);
    await btn("표 붙여넣기").click();
    const paste = page.getByRole("textbox", {name: "복합 그래프 표 붙여넣기"});
    await paste.fill("월\t기온\t강수량\n1\t-3\t15\n2\t2\t28\n3\t\t88");
    await paste.press("Control+Enter");
    await wait(300);
    const m = await get();
    assert.deepEqual(
      m.series.map((s) => [s.name, s.kind, s.axis, s.values]),
      [
        ["기온", "line", "left", [-3, 2, null]],
        ["강수량", "bar", "right", [15, 28, 88]],
      ],
    );
    const d = await page.locator(".drawing>svg").boundingBox();
    const z = d.width / 660;
    const paint = async (i, modifier) => {
      if (modifier) await page.keyboard.down(modifier);
      await page.mouse.click(d.x + (m.x + (m.width * (i + 0.5)) / 3) * z, d.y + (m.y - m.height * 0.74) * z);
      if (modifier) await page.keyboard.up(modifier);
      await wait(300);
    };
    await pick("편집 계열", "0");
    await btn("값 찍기").click();
    await paint(2, "Shift");
    assert.equal((await get()).series[0].values[2], 20);
    await paint(0, "Alt");
    assert.equal((await get()).series[0].values[0], null);
    await pick("편집 계열", "1");
    await paint(1, "Shift");
    assert.equal((await get()).series[1].values[1], 300);
    await btn("값 찍기 완료").click();
    await btn("점 계열로 전환").click();
    await wait(240);
    assert.equal((await get()).series[1].kind, "point");
    await btn("계열 값 비우기").click();
    await wait(240);
    assert.deepEqual((await get()).series[1].values, [null, null, null]);
    await paint(1, "Shift");
    await shot("combo-paint");
    await page.keyboard.press("Escape");
    await wait();
    const chart = await get();
    assert.deepEqual(chart.series[1].values, [null, 300, null]);
    assert.deepEqual(chart.series[0].values, [null, 2, 20]);
  },
  async tableAnswers({page, wait, get, drag, shot}) {
    const b = await page.locator(".drawing>svg").boundingBox();
    const btn = (name) => page.getByRole("button", {name, exact: true});
    const cell = (name) => page.getByRole("gridcell", {name, exact: true});
    const edit = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    const g = page.getByRole("slider", {name: "답란 너비"});
    const rendered = page.locator(".drawing text");
    const texts = async () => (await rendered.allTextContents()).join("");
    const popup = async (name, menu) => {
      await cell(name).click({button: "right", position: {x: 8, y: 7}});
      await page.getByRole("menuitem", {name: menu, exact: true}).click();
      await wait(245);
    };
    await page.keyboard.press("q");
    await btn("3행 3열").click();
    await page.mouse.move(b.x + 66, b.y + 66);
    await page.mouse.down();
    await page.mouse.move(b.x + 615, b.y + 330, {steps: 7});
    await page.mouse.up();
    await cell("A1").dblclick();
    await edit.fill("높은 산이 있는\n(가) 지역");
    const select = async (word) =>
      edit.evaluate((el, word) => {
        const idx = el.value.indexOf(word);
        el.setSelectionRange(idx, idx + word.length);
      }, word);
    await select("(가)");
    await btn("선택한 글자 답란").click();
    assert.equal(await edit.inputValue(), "높은 산이 있는\n[[(가)]] 지역");
    await select("높은 산");
    await edit.press("Control+u");
    await page.locator('[aria-label="셀 미리보기"] svg').waitFor();
    const raw = "__높은 산__이 있는\n[[(가)]] 지역";
    assert.equal(await edit.inputValue(), raw);
    await shot("table-answer-edit");
    await edit.press("Enter");
    await wait(280);
    await g.waitFor();
    const text = await texts();
    assert.ok(text.includes("(가)") && !text.includes("__") && !text.includes("[["), text);
    const before = +(await g.getAttribute("aria-valuenow"));
    await page.keyboard.down("Shift");
    await drag(g, 11, 0);
    await page.keyboard.up("Shift");
    const wider = (await get()).rows[0].cells[0];
    assert.equal(wider.text, raw);
    assert.ok(wider.blankWidth > before && wider.blankWidth % 5 === 0);
    await shot("table-answer");
    await cell("A1").dblclick({position: {x: 12, y: 10}});
    assert.equal(await edit.inputValue(), raw);
    await select("(가)");
    await page.keyboard.insertText("(나)");
    await edit.press("Enter");
    await wait();
    assert((await texts()).includes("(나)"));
    assert.equal((await get()).rows[0].cells[0].blankWidth, wider.blankWidth);
    await g.press("Shift+ArrowRight");
    await wait();
    assert.ok(await g.evaluate((el) => document.activeElement === el));
    await page.keyboard.press("ArrowLeft");
    await wait();
    assert.equal((await get()).rows[0].cells[0].blankWidth, wider.blankWidth + 4);
    await g.press("Home");
    await wait();
    assert.equal((await get()).rows[0].cells[0].blankWidth, undefined);
    await cell("B2").click();
    await cell("C2").click({modifiers: ["Shift"]});
    await popup("C2", "답란 만들기");
    assert.deepEqual((await get()).rows[1].cells.slice(1), ["[[(가)]]", "[[(나)]]"]);
    await drag(g, 12, 0);
    const two = (await get()).rows[1].cells.slice(1);
    assert.ok(two[0].blankWidth > 0 && two[0].blankWidth === two[1].blankWidth);
    await popup("C2", "답란 해제");
    assert.deepEqual(
      (await get()).rows[1].cells.slice(1).map((c) => c.text ?? c),
      ["(가)", "(나)"],
    );
    await page.keyboard.press("Control+z");
    await wait(210);
    assert.deepEqual((await get()).rows[1].cells.slice(1), two);
    await popup("C2", "셀 병합");
    await wait(220);
    assert.equal((await get()).rows[1].cells[1].colSpan, 2);
    assert.equal((await get()).rows[1].cells[1].text, "[[(가)]]\n[[(나)]]");
    await shot("table-answers-merged");
  },
  async diagonalHeader({page, wait, shot, get, drag, h}) {
    const box = await page.locator(".drawing>svg").boundingBox();
    const btn = (name) => page.getByRole("button", {name, exact: true});
    const cell = page.getByRole("gridcell", {name: "A1", exact: true});
    const edit = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    await page.keyboard.press("q");
    await btn("3행 3열").click();
    await page.mouse.move(box.x + 66, box.y + 73);
    await page.mouse.down();
    await page.mouse.move(box.x + 576, box.y + 289, {steps: 6});
    await page.mouse.up();
    await cell.click({button: "right"});
    await page.getByRole("menuitem", {name: "대각선 머리글", exact: true}).click();
    await cell.locator("[data-half=top]").waitFor();
    await wait();
    const pos = async (u, v) => {
      const b = await cell.boundingBox();
      await page.mouse.dblclick(b.x + b.width * u, b.y + b.height * v);
      await edit.waitFor();
    };
    await pos(0.86, 0.24);
    assert.equal(await edit.inputValue(), "열");
    await edit.fill("교육 기관");
    await edit.press("Tab");
    await wait(260);
    assert.equal(await edit.inputValue(), "행");
    await edit.fill("지역");
    await edit.press("Enter");
    await wait();
    const divider = async () => (await get()).rows[0].cells[0].diagonal;
    assert.deepEqual(await divider(), {top: "교육 기관", bottom: "지역", direction: "down"});
    await drag(h("열 너비"), 36, 0);
    await cell.click();
    await btn("대각선 방향 바꾸기").click();
    await wait();
    await shot("diagonal-up");
    await pos(0.84, 0.65);
    assert.equal(await edit.inputValue(), "지역");
    await edit.press("Shift+Tab");
    await wait();
    assert.equal(await edit.inputValue(), "교육 기관");
    await edit.press("Escape");
    await wait();
    await pos(0.16, 0.24);
    await edit.fill("연도");
    await edit.press("Enter");
    await wait();
    assert.deepEqual(await divider(), {top: "연도", bottom: "지역", direction: "up"});
    await cell.click({button: "right"});
    await page.getByRole("menuitem", {name: "꺾은 머리글", exact: true}).click();
    await wait();
    const grip = page.getByRole("slider", {name: "머리글 왼쪽 꺾임"});
    await grip.waitFor();
    const before = await divider();
    await page.keyboard.down("Shift");
    await drag(grip, 22, 0);
    await page.keyboard.up("Shift");
    await wait(220);
    const changed = await divider();
    assert.ok(changed.bend > before.bend);
    assert.equal(changed.bend * 20, Math.round(changed.bend * 20));
    await shot("table-bent-title");
    await pos(0.5, 0.28);
    assert.equal(await edit.inputValue(), "연도");
    await edit.press("Tab");
    await wait(230);
    assert.equal(await edit.inputValue(), "지역");
    await edit.press("Escape");
    await wait();
    await btn("꺾은 머리글").click();
    await wait();
    assert.deepEqual(await divider(), {top: "연도", bottom: "지역", direction: "up"});
    await cell.click();
    await btn("대각선 머리글").click();
    await wait();
    assert.equal((await get()).rows[0].cells[0].text, "연도\n지역");
  },
  async tableInk({page, wait, shot, get, drag, h}) {
    const d = await page.locator(".drawing>svg").boundingBox();
    const press = (k) => page.keyboard.press(k);
    const button = (name) => page.getByRole("button", {name, exact: true});
    const cell = (name) => page.getByRole("gridcell", {name, exact: true});
    const menu = (name) => page.getByRole("menuitem", {name, exact: true});
    const count = () => page.locator('.table-cell[aria-selected="true"]').count();
    const edit = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    await press("q");
    await button("3행 3열").click();
    await shot("table-size");
    await page.mouse.move(d.x + 98, d.y + 121);
    await page.mouse.down();
    await page.mouse.move(d.x + 512, d.y + 319, {steps: 6});
    await page.mouse.up();
    await cell("A1").waitFor();
    await wait();
    await shot("table-new");
    await cell("A1").dblclick();
    await edit.fill("시료");
    await edit.press("Tab");
    await wait(240);
    assert.equal(await edit.inputValue(), "");
    await edit.fill("농도");
    await edit.press("Tab");
    await wait(210);
    await edit.fill("부피");
    await edit.press("Enter");
    await wait();
    assert.deepEqual((await get()).rows[0].cells, ["시료", "농도", "부피"]);
    await cell("A2").click();
    await cell("C2").click({modifiers: ["Control"]});
    assert.equal(await count(), 2);
    const size = page.getByRole("spinbutton", {name:"셀 글자 크기", exact:true});
    await size.fill("7 + 7");
    await size.press("Enter");
    await wait();
    assert.equal(await size.inputValue(), "14");
    await size.fill("9999");
    await size.press("Escape");
    assert.equal(await size.inputValue(), "14");
    await button("셀 배경색").click();
    const hex = page.locator(".paint-picker").getByLabel("색상 코드");
    await hex.fill("84c");
    await shot("table-color");
    await hex.press("Enter");
    await hex.waitFor({state: "hidden"});
    await wait();
    assert.equal(await count(), 2);
    assert.equal(JSON.stringify(await get()).split("#8844cc").length - 1, 2);
    await button("연회색 셀 배경").click();
    await wait();
    await cell("A2").click();
    await cell("B3").click({modifiers: ["Shift"]});
    assert.equal(await count(), 4);
    await cell("B3").click({button: "right"});
    await wait(180);
    await shot("table-range");
    await menu("셀 병합").click();
    await wait(200);
    const m = await get();
    assert.deepEqual(m.rows[1].cells[0], {text: "", fill: "#e6e6e6", fontSize: 14, rowSpan: 2, colSpan: 2});
    assert.equal(m.rows[1].cells[1].fontSize, 14);
    assert.equal(m.rows[1].cells[1].fill, "#e6e6e6");
    assert.equal(m.rows[2].cells.length, 1);
    await button("병합 해제").click();
    await wait(220);
    assert.equal(await count(), 4);
    await cell("B2").click({button: "right"});
    await menu("위에 행 삽입").click();
    await wait();
    await button("오른쪽에 열 추가").click();
    await wait();
    assert.equal(await cell("D4").count(), 1);
    await cell("C2").click();
    await press("4");
    await edit.waitFor();
    assert.equal(await edit.inputValue(), "4");
    await press("2");
    await press("Enter");
    await wait();
    await press("ArrowRight");
    await press("Shift+ArrowDown");
    assert.equal(await count(), 2);
    await cell("A2").click();
    const clip = (type, text) =>
      page.evaluate(
        ({type, text}) => {
          const clipboardData = new DataTransfer();
          if (text) clipboardData.setData("text/plain", text);
          document.activeElement.dispatchEvent(
            new ClipboardEvent(type, {bubbles: true, cancelable: true, clipboardData}),
          );
          return clipboardData.getData("text/plain");
        },
        {type, text},
      );
    await clip("paste", "A\t1/3\nB\t2/3");
    await wait(200);
    const pasted = await get();
    assert.equal(pasted.rows[1].cells[2], "42");
    assert.equal(pasted.rows[2].cells[0].text, "B");
    assert.equal(pasted.rows[1].cells[1], "1/3");
    await cell("B2").click();
    await button("분수 셀").click();
    await wait();
    await cell("B2").dblclick({position: {x: 24, y: 15}});
    assert.equal(await edit.inputValue(), "1");
    await edit.fill("2");
    await press("Tab");
    await wait(240);
    assert.equal(await edit.inputValue(), "3");
    await press("Escape");
    await wait();
    assert.deepEqual((await get()).rows[1].cells[1].fraction, ["2", "3"]);
    await button("1행 선택").click();
    assert.equal(await count(), 4);
    await button("하늘색 셀 배경").click();
    await wait();
    await button("B열 선택").click();
    assert.equal(await count(), 4);
    assert.equal(await clip("copy"), "농도\n2/3\n2/3\n");
    await shot("table-edit");
    await press("Escape");
    await drag(h("열 너비"), -10, 0);
    const resized = await get();
    assert(resized.columns[0].width < resized.columns[1].width);
    await drag(page.locator(".table-grab"), 21, 5);
    assert((await get()).x > resized.x);
  },
  async rulerInk({page, key, wait, shot, h, get, drag, tap}) {
    const b = await page.locator(".drawing>svg").boundingBox();
    const press = (k) => page.keyboard.press(k);
    const move = (x, y) => page.mouse.move(b.x + x, b.y + y, {steps: 4});
    const stroke = async (x, y, u, v) => {
      await move(x, y);
      await page.mouse.down();
      await move(u, v);
      await page.mouse.up();
      await wait(190);
    };
    const button = (name) => page.locator(".ruler-ink").getByRole("button", {name, exact: true});
    await press("n");
    await stroke(80, 212, 540, 215);
    await button("점 놓기").click();
    for (const x of [172, 264, 448]) {
      await page.mouse.click(b.x + x, b.y + 210);
      await wait(170);
    }
    await page.mouse.click(b.x + 264, b.y + 210, {button: "right"});
    await wait();
    const m = await get();
    assert.deepEqual(
      m.points.map((q) => q.at),
      [2, 4, 8],
    );
    await tap(h("점 1 위치"));
    await page.keyboard.down("Shift");
    await tap(h("점 2 위치"));
    await tap(h("점 3 위치"));
    await page.keyboard.up("Shift");
    const menu = async (name) => {
      await page.mouse.click(b.x + 172, b.y + 212, {button: "right"});
      await page.getByRole("menuitem", {name}).click();
      await wait(200);
    };
    await menu("점 사이 간격 균등하게");
    await menu("빈 점으로 변경");
    const updated = await get();
    assert.deepEqual(
      updated.points.map((q) => q.at),
      [2, 5, 8],
    );
    assert(updated.points.every((q) => q.kind === "open"));
    await button("평행선 놓기").click();
    await stroke(220, 104, 400, 104);
    await press("Enter");
    await wait(150);
    await shot("ruler-span");
    const band = (await get()).spans[0];
    await drag(h("구간 1 끝"), 20, 0);
    assert((await get()).spans[0].to > band.to);
    await page.getByText("일부 구간 확대 표시", {exact: true}).locator("..").getByText("On", {exact: true}).click();
    await wait(200);
    const s = await get();
    assert(s.spans[0].zoom);
    await shot("ruler-zoom");
    await drag(h("구간 1 확대 원본 위치"), 12, 5);
    assert((await get()).spans[0].zoom.offset > s.spans[0].zoom.offset);
    await drag(h("수직선 끝"), 30, 0);
    const next = await get();
    assert(next.length > m.length);
    assert.deepEqual(next.points, updated.points);
    await shot("ruler-done");
  },
  async scatterInk({page, wait, shot, get, h, drag, tap}) {
    const b = await page.locator(".drawing>svg").boundingBox(),
      key = (k) => page.keyboard.press(k);
    const at = (x, y, opts) => page.mouse.click(b.x + 80 + x * 40, b.y + 305 - y * 24, opts);
    const button = (name) => page.locator(".plot-ink").getByRole("button", {name, exact: true});
    await key("g");
    for (const name of ["눈금과 숫자", "축 제목", "원점 표기"]) await page.getByRole("checkbox", {name}).click();
    await page.mouse.move(b.x + 80, b.y + 65);
    await page.mouse.down();
    await page.mouse.move(b.x + 480, b.y + 305, {steps: 7});
    await page.mouse.up();
    await wait(200);
    await button("점 찍기").click();
    await selectChoice(page.locator(".plot-ink [data-select-trigger]"), "letters");
    await button("X축 투영선").click();
    await button("Y축 투영선").click();
    await at(2, 3);
    await at(5, 7);
    await at(8, 4);
    await shot("series-names");
    await key("Enter");
    await wait(180);
    const m = await get();
    assert.equal(m.origin, undefined);
    assert.equal(m.yAxis.title, undefined);
    assert.deepEqual(
      m.series[0].knots.map((k) => k.label.text),
      ["A", "B", "C"],
    );
    await tap(h("S1 1번 점"));
    await page.keyboard.down("Shift");
    await tap(h("S1 2번 점"));
    await page.keyboard.up("Shift");
    await page.locator(".plot-ink").getByText("2점 선택").waitFor();
    await shot("series-multi");
    await at(2, 3, {button: "right"});
    await page.getByRole("menuitem", {name: "X축 투영선 제거"}).click();
    await wait(140);
    const knots = async () => (await get()).series[0].knots;
    assert.deepEqual(
      (await knots()).map((p) => !!p.xGuide),
      [false, false, true],
    );
    await button("축에 좌표 표시").click();
    await selectChoice(page.locator(".plot-ink [data-select-trigger]"), "coords");
    await wait(200);
    assert.deepEqual(
      (await knots()).map((p) => p.yGuide.label?.text),
      ["{y}", "{y}", undefined],
    );
    await tap(h("S1 1번 점"));
    await drag(h("S1 1번 점"), 18, -24);
    const [p] = await knots();
    assert(p.y > 3);
    const value = Number(p.y.toPrecision(5));
    await page
      .locator(".drawing text[data-label-index]")
      .filter({hasText: new RegExp("^" + value + "$")})
      .first()
      .waitFor();
    await shot("series-values");
  },
  async columnKey({page, wait, shot, h, get, drag, pick, insert}) {
    await insert("구성비 막대");
    const button = (name) => page.getByRole("button", {name, exact: true}).first();
    await button("범례").click();
    await button("아래에 맞춤").click();
    await wait(200);
    const placed = await get();
    assert.equal(placed.legend.columns, 4);
    assert.equal(placed.legend.width, placed.width);
    const a = await h("A 계열", ".handle-target").boundingBox();
    const b = await h("B 계열", ".handle-target").boundingBox();
    await drag(h("A 계열", ".handle-target"), b.x - a.x, 0);
    const reordered = await get();
    assert.deepEqual(reordered.legend.order, ["S2", "S1", "S3", "S4"]);
    assert.deepEqual(reordered.groups, placed.groups);
    assert.deepEqual(reordered.series, placed.series);
    await pick("편집할 부분", "legend");
    await drag(h("범례 너비", ".handle-target"), -28, 0);
    assert((await get()).legend.width < placed.width);
    await button("A 범례 앞쪽으로").click();
    await wait(220);
    assert.deepEqual((await get()).legend.order, ["S1", "S2", "S3", "S4"]);
    await shot("column-key");
    await button("오른쪽에 맞춤").click();
    await wait(210);
    assert.equal((await get()).legend.columns, 1);
    await page.keyboard.press("Control+z");
    await wait(170);
    assert.equal((await get()).legend.columns, 4);
  },
  async columnCallout({page, open, wait, h, get, pick, drag, shot}) {
    await open("JSON", "2026-JUN-hangukji-Q19-F01");
    await page.locator('.layer[data-layer-id="0"] .name').first().click();
    await wait();
    await pick("편집할 부분", "cell:1:5");
    const item = async () => (await get()).groups[1].values[5].label;
    const label = await item();
    assert.equal(label.leaderLine, 2);
    const name = "(나) · 화학물질 및 화학제품(의약품 제외)";
    await drag(h(name + " 지시선 시작"), 0, -8);
    const moved = await item();
    assert.ok(moved.leaderGap > label.leaderGap);
    assert.equal(moved.text, label.text);
    await drag(h(name + " 지시선 연결 줄"), 0, -30);
    assert.equal((await item()).leaderLine, 1);
    await page.keyboard.press("Control+z");
    await wait();
    assert.equal((await item()).leaderLine, 2);
    await page.getByText("값 대신 쓸 글자 배치", {exact: true}).click();
    await pick("지시선 연결 줄", "0");
    assert.equal((await item()).leaderLine, undefined);
    await pick("지시선 연결 줄", "2");
    await shot("column-callout");
    const row = async () => (await get()).groups[1].values.map((v) => v.value);
    const before = await row();
    await drag(h("(나) · A 비율 경계"), 9, 0);
    const after = await row();
    assert.ok(after[1] > before[1]);
    assert.deepEqual(after.slice(2, 5), [0, 0, 0]);
    assert.ok(after[5] < before[5]);
    assert.ok(Math.abs(after[1] + after[5] - (before[1] + before[5])) < 1e-9);
  },
  async columnSeparators({page, wait, shot, h, get, drag, pick, insert}) {
    await insert("구성비 막대");
    await pick("편집할 부분", "axes");
    await pick("범주 구분선", "on");
    const m = await get();
    assert.ok(m.categoryTickLength > 0);
    await drag(h("범주 구분선 1", ".handle-target"), 19, 0);
    assert.ok((await get()).categoryTickLength > m.categoryTickLength);
    assert.deepEqual((await get()).groups, m.groups);
    await shot("column-separators");
    await page.keyboard.press("Control+z");
    await wait(200);
    assert.equal((await get()).categoryTickLength, m.categoryTickLength);
    await pick("범주 구분선", "off");
    assert.equal((await get()).categoryTickLength, undefined);
  },
  async shareColumn({page, wait, shot, h, get, drag, pick, tap, insert}) {
    await insert("구성비 막대");
    const row = async () => (await get()).groups[0].values.map((c) => c.value);
    const first = h("(가) · A 비율 경계"),
      second = h("(가) · B 비율 경계");
    const undo = async () => {
      await page.keyboard.press("Control+z");
      await wait(250);
    };
    const a = await row();
    assert.deepEqual(a, [47, 17, 10, 26]);
    await drag(first, 23, 0);
    const b = await row();
    assert.ok(b[0] > a[0]);
    assert.equal(b[0] + b[1], 64);
    assert.deepEqual(b.slice(2), a.slice(2));
    await undo();
    assert.deepEqual(await row(), a);
    await tap(first);
    await page.keyboard.down("Shift");
    await tap(second);
    await page.keyboard.up("Shift");
    await drag(second, -23, 0);
    const c = await row();
    assert.ok(c[0] < a[0], JSON.stringify(c));
    assert.equal(c[1], 17);
    assert.equal(c[0] + c[2], 57);
    assert.equal(c[3], 26);
    await undo();
    await tap(h("(가) · C 비율 경계"));
    await pick("편집할 부분", "cell:0:2");
    await page.getByRole("button", {name: "위로 빼기", exact: true}).click();
    await wait();
    const out = (await get()).groups[0].values[2].label;
    assert.equal(out.text, "C");
    assert.equal(out.leaderPath, "yFirst");
    assert.ok(out.leader);
    assert.equal((await get()).groups[0].values[2].labelSide, "before");
    await shot("share-column");
    const box = await page.locator(".drawing text[data-label-index]").filter({hasText: /^47%$/}).first().boundingBox();
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    const field = page.getByRole("textbox", {name: "라벨 편집"});
    assert.equal(await field.inputValue(), "47%");
    await field.fill("30%");
    await field.press("Enter");
    await wait(250);
    const d = await row();
    assert.equal(d[0], 30);
    assert.ok(Math.abs(d.reduce((a, b) => a + b, 0) - 100) < 1e-7);
    await undo();
    assert.deepEqual(await row(), a);
    const tool = (name) => page.locator(".column-ink").getByRole("button", {name, exact: true});
    await tool("누적 막대").click();
    await wait();
    assert.equal((await get()).mode, "stacked");
    await tool("100% 누적 막대").click();
    await wait();
    assert.equal((await get()).mode, "percent");
    assert.deepEqual(await row(), a);
    await tool("표 붙여넣기").click();
    const input = page.locator(".column-ink textarea");
    await input.fill("지역\tA\tB\tC\t기타\n서부\t1%\t2%\t71%\t26%\n동부\t20%\t29%\t48%\t3%");
    await input.press("Control+Enter");
    await wait(340);
    assert.deepEqual(await row(), [1, 2, 71, 26]);
    await shot("share-paste");
  },
  async columns({page, wait, shot, h, get, drag, pick, tap}) {
    const b = await page.locator(".drawing>svg").boundingBox(),
      key = (k) => page.keyboard.press(k);
    const button = (name) => page.locator(".column-ink").getByRole("button", {name, exact: true});
    const at = (x, y) => page.mouse.move(b.x + x, b.y + y);
    const label = page.getByRole("textbox", {name: "라벨 편집"});
    const edit = async (word, next) => {
      const b = await page.locator(".drawing text[data-label-index]").filter({hasText: word}).first().boundingBox();
      await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
      await label.fill(next);
      await label.press("Enter");
      await wait(250);
    };
    await key("c");
    await at(90, 80);
    await page.mouse.down();
    await at(450, 320);
    await page.mouse.up();
    await wait(250);
    await button("막대 그리기 완료").waitFor();
    await at(150, 170);
    await page.mouse.down();
    await at(258, 212);
    await page.mouse.up();
    await wait(180);
    await page.keyboard.down("Shift");
    await page.mouse.click(b.x + 270, b.y + 125);
    await page.keyboard.up("Shift");
    await wait(180);
    await at(390, 170);
    await shot("column-paint");
    await page.mouse.click(b.x + 390, b.y + 176);
    await wait(170);
    await key("Enter");
    await wait(180);
    const after = await get();
    assert.equal(after.type, "columnChart");
    assert.deepEqual(
      after.groups.map((g) => g.values[0].value),
      [45, 80, 60],
    );
    await edit("100", "100%");
    assert.equal((await get()).ticks.at(-1).label.text, "100%");
    await key("Control+z");
    await wait(240);
    assert.equal((await get()).ticks, undefined);
    await edit("45", "160");
    assert.equal((await get()).max, 160);
    await edit("A", "서울");
    assert.equal((await get()).groups[0].label.text, "서울");
    await drag(h("B 값"), 0, -24);
    assert.equal((await get()).groups[1].values[0].value, 96);
    await page.keyboard.down("Shift");
    await tap(h("C 값"));
    await page.keyboard.up("Shift");
    await shot("column-multiple");
    await drag(h("C 값"), 0, 24);
    assert.deepEqual(
      (await get()).groups.map((g) => g.values[0].value),
      [160, 80, 44],
    );
    await key("Escape");
    await wait();
    await page.mouse.click(b.x + 267, b.y + 275);
    await wait();
    await button("표 붙여넣기").click();
    const area = page.getByLabel("막대 데이터 붙여넣기");
    await area.fill("비교\t봄\t가을\n서울\t24\txx\n부산\t33\t46");
    await button("표 적용").click();
    await page.getByRole("alert").filter({hasText: "C2"}).waitFor();
    await area.fill("비교\t봄\t가을\n서울\t24\t120\n부산\t33\t46\n강릉\t64\t110");
    await shot("column-paste");
    await area.press("Control+Enter");
    await wait(230);
    assert.deepEqual(
      (await get()).groups.map((g) => g.values.map((c) => c.value)),
      [
        [24, 120],
        [33, 46],
        [64, 110],
      ],
    );
    await button("누적 막대").click();
    await wait(200);
    assert.equal((await get()).max, 180);
    await button("가로 막대").click();
    await wait();
    await button("막대 그리기").click();
    await pick("그릴 계열", "1");
    await page.mouse.click(b.x + 270, b.y + 200);
    await wait(185);
    await page.mouse.click(b.x + 270, b.y + 200, {button: "right"});
    await wait();
    const q = await get();
    assert.equal(q.horizontal, true);
    assert.equal(q.groups[1].values[1].value, 57);
    assert.equal(q.groups[1].values[0].value, 33);
    await page.locator(".right .science-row").getByText("범례", {exact: true}).first().click();
    await wait(230);
    const loc = (await get()).legend;
    await drag(h("막대 범례"), -23, 46);
    assert(Math.abs((await get()).legend.y - loc.y - (46 * 660) / b.width) < 0.1);
    await shot("column-legend");
    await page.locator(".right .science-row").getByText("축 생략", {exact: true}).first().click();
    await wait(160);
    const cut = (await get()).cut;
    await drag(h("생략선 위치"), 20, 0);
    assert((await get()).cut.at > cut.at);
    await shot("column-done");
  },

  async plotInk({page, wait, shot, get, h, drag}) {
    const b = await page.locator(".drawing>svg").boundingBox(),
      key = (k) => page.keyboard.press(k);
    const at = (x, y) => page.mouse.click(b.x + 80 + 40 * x, b.y + 305 - 24 * y);
    const button = (name) => page.locator(".plot-ink").getByRole("button", {name, exact: true});
    await key("g");
    await page.getByRole("checkbox", {name: "격자선"}).click();
    await page.mouse.move(b.x + 80, b.y + 65);
    await page.mouse.down();
    await page.mouse.move(b.x + 480, b.y + 305, {steps: 8});
    await page.mouse.up();
    await wait(225);
    await shot("blank-graph");
    const initial = await get();
    assert.equal(initial.type, "signalPlot");
    assert.equal(initial.series.length, 0);
    assert.deepEqual(initial.grid.columns, [2, 4, 6, 8]);
    await button("곡선 그리기").click();
    await at(1, 1);
    await at(4, 8);
    await at(8, 5);
    await key("Backspace");
    await page.mouse.move(b.x + 400, b.y + 210);
    await shot("plot-ink");
    await at(8, 4);
    await key("Enter");
    await wait(200);
    const m = await get();
    assert.deepEqual(
      m.series[0].knots.map((p) => [p.x, p.y]),
      [
        [1, 1],
        [4, 8],
        [8, 4],
      ],
    );
    assert.equal(m.series[0].knots[1].out.y, 0);
    await drag(h("S1 2번 점"), 12, 8);
    assert((await get()).series[0].knots[1].y < 8);
    await button("점 찍기").click();
    await at(7, 7);
    await button("그래프에 추가").click();
    await wait(200);
    const one = (await get()).series[1];
    assert.equal(one.markersOnly, true);
    assert.equal(one.knots.length, 1);
    await button("좌표 붙여넣기").click();
    const area = page.getByLabel("좌표 두 열");
    await area.fill("X Y\n2 xx");
    await button("그래프에 추가").click();
    await page.getByRole("alert").filter({hasText: "2행"}).waitFor();
    await area.fill("X\tY\n0\t7\n4\t3\n7\t5");
    await button("점선으로 연결").click();
    await shot("plot-paste");
    await area.press("Control+Enter");
    await wait(185);
    const pasted = (await get()).series[2];
    assert.deepEqual(
      pasted.knots.map((p) => [p.x, p.y]),
      [
        [0, 7],
        [4, 3],
        [7, 5],
      ],
    );
    assert.deepEqual(pasted.dash, [6, 4]);
    await shot("plot-made");
    await button("꺾은선 그리기").click();
    await at(2, 6);
    await key("Escape");
    await wait();
    assert.equal((await get()).series.length, 3);
    await button("꺾은선 그리기").click();
    await at(3, 2);
    await page.keyboard.down("Shift");
    await at(6, 3);
    await page.keyboard.up("Shift");
    await page.mouse.click(b.x + 410, b.y + 150, {button: "right"});
    await wait(200);
    assert.deepEqual(
      (await get()).series[3].knots.map((p) => [p.x, p.y]),
      [
        [3, 2],
        [6, 2],
      ],
    );
    await key("Control+z");
    await wait(160);
    assert.equal((await get()).series.length, 3);
  },
  async signal({page, wait, click, shot, get, last, insert, drag, h, pick}) {
    await insert("파형과 구간별 그래프");
    const s = async (i) => (await get()).series[i];
    const initial = await s(0);
    await shot("signal-wave");
    await drag(h("S1 진폭"), 0, -15);
    assert((await s(0)).amplitude > initial.amplitude);
    await drag(h("S1 주기"), 15, 0);
    assert((await s(0)).period > initial.period);
    await drag(h("S1 끝"), -17, 0);
    assert((await s(0)).end < initial.end);
    await page.locator(".right").getByText("꺾은선", {exact: true}).first().click();
    await wait();
    const curve = await s(1);
    assert.equal(curve.kind, "curve");
    await drag(h("S2 2번 점"), 15, 11);
    const target = await s(1);
    assert(target.knots[1].x > curve.knots[1].x);
    assert(target.knots[1].y < curve.knots[1].y);
    await page.getByText("나가는 접선", {exact: true}).locator("..").getByText("On", {exact: true}).click();
    await wait();
    await shot("signal-knots");
    await drag(h("S2 2번 나가는 접선"), -12, -19);
    assert((await s(1)).knots[1].out.y > -1);
    await click("사이에 점 추가");
    await wait();
    assert.equal((await s(1)).knots.length, 4);
    await pick("편집할 부분", "xAxis");
    await drag(h("가로축 눈금 3"), 17, 0);
    assert((await get()).xAxis.ticks[2].at > 3);
    await pick("편집할 부분", "series:S1");
    await click("자유 곡선으로 변환");
    await wait();
    assert.equal((await s(0)).kind, "curve");
    await page.locator(".tabs").getByText("데이터").click();
    await wait();
    const cell = page.locator(".spreadsheet").last().locator('[data-cell="B1"]');
    await cell.dblclick();
    await page.keyboard.press("Meta+a");
    await page.keyboard.insertText("0.42");
    await page.keyboard.press("Enter");
    await wait();
    assert.equal((await s(1)).knots[0].x, 0.42);
  },
  async plots({page, fresh, wait, click, shot, json, get, last, open, insert, drag, h}) {
    await open("JSON", "2024-CSAT-physics2-Q05-F05");
    await page.locator('.layer[data-layer-id="3"] .name').filter({hasText: "그래프 계열"}).click();
    await wait();
    assert.equal(await page.locator('[data-gizmo="curveKnot"]').count(), 3);
    assert.equal(await page.locator('[data-gizmo="curveTrace"]').count(), 1);
    const values = async () => (await json()).data[0].values;
    const before = await values();
    await shot("series-nodes");
    await page.keyboard.down("Shift");
    await drag(h("데이터 2번 점"), 4, -24);
    await page.keyboard.up("Shift");
    const mid = await values();
    assert.equal(mid[1].time, before[1].time);
    assert(mid[1].force > before[1].force);
    assert.deepEqual(mid[2], before[2]);
    const target = page.getByRole("button", {name: "계열 전체 이동", exact: true});
    await target.focus();
    await page.keyboard.press("ArrowUp");
    await wait();
    const moved = await values();
    assert(moved.every((r, j) => r.force > mid[j].force && r.time === mid[j].time));
    await fresh();
    await insert("막대그래프");
    const row = page.locator(".layer .name").filter({hasText: "막대 계열"}).first();
    if (!(await row.isVisible())) await page.locator(".layer.picked .expander").click();
    await row.click();
    await wait();
    await shot("bars");
    const bar = page.locator('[data-gizmo="valueEdge"] .handle-target').first();
    await drag(bar, 0, -18);
    assert((await get()).data[0].values[0].amount > 40);
    await fresh();
    await insert("자료표");
    const size = (await get()).rows[0].height ?? (await get()).rowHeight;
    await drag(h("행 높이"), 0, 13);
    assert((await get()).rows[0].height > (size ?? 0));
    await shot("table-grids");
  },
  async probe({page, wait, click, shot, get, insert, drag, h, pick}) {
    await insert("파형과 구간별 그래프");
    await pick("편집할 부분", "series:S1");
    await click("관측점 추가");
    await wait();
    const s = async () => (await get()).series[0];
    assert.equal((await s()).probes[0].at, 0.5);
    await drag(h("S1 관측점 1"), 30, 7);
    assert((await s()).probes[0].at > 0.5);
    await shot("signal-probe");
    await page.keyboard.down("Shift");
    await drag(h("S1 관측점 1"), 32, 7);
    await page.keyboard.up("Shift");
    const w = await s();
    const x = w.start + (w.end - w.start) * w.probes[0].at;
    assert(Math.abs(x * 2 - Math.round(x * 2)) < 1e-5);
    await click("파형 전체");
    await wait();
    await page.getByText("파형 종류", {exact: true}).locator("..").click();
    await wait();
    await click("전파 정류");
    await wait();
    assert.equal((await s()).waveform, "rectified");
    await click("자유 곡선으로 변환");
    await wait();
    const c = await s();
    assert.equal(c.kind, "curve");
    assert(c.knots.some((k) => k.dot && Math.abs(k.x - x) < 1e-5 && k.xGuide));
    assert(!("probes" in c));
  },
  async steps({page, wait, click, shot, get, insert, drag, h}) {
    await insert("계단형 그래프");
    await shot("steps-editor");
    const before = (await get()).series[0];
    await drag(h("F 구간 2 높이"), 0, -16);
    const a = (await get()).series[0];
    assert.ok(a.intervals[1].value > before.intervals[1].value);
    assert.deepEqual(a.intervals[0], before.intervals[0]);
    await drag(h("F 경계 2"), 32, 0);
    const b = (await get()).series[0];
    assert.ok(b.intervals[1].end > 2 && b.intervals[1].end < 3);
    assert.equal(b.intervals[2].end, 3);
    await page.getByRole("button", {name: "구간 나누기", exact: true}).click();
    await wait();
    assert.equal((await get()).series[0].intervals.length, 5);
    await page.getByText("경사 구간", {exact: true}).locator("..").getByText("On", {exact: true}).click();
    await wait();
    await drag(h("F 구간 3 시작 높이"), 0, 19);
    const r = (await get()).series[0].intervals[2];
    assert.ok(r.startValue < r.value);
    await shot("steps-ramp");
  },
  async wind({page, wait, click, shot, get, insert, tap, drag, h, pick}) {
    await insert("바람과 해류 관측");
    await shot("wind-editor");
    const before = await get();
    await drag(h("2행 4열 방향과 세기"), 19, -10);
    const after = await get();
    assert.notEqual(after.samples[1][3][0], before.samples[1][3][0]);
    assert.deepEqual(after.samples[2], before.samples[2]);
    await pick("편집 대상", "diagram");
    await drag(h("풍속 배율"), 18, 0);
    assert.ok((await get()).scale > before.scale);
    await pick("편집 대상", "diagram");
    await drag(h("관측 열 간격"), 33, 0);
    assert.ok((await get()).pitchX > before.pitchX);
    await pick("관측 기호", "barb");
    const barbs = await get();
    assert.equal(Math.abs(barbs.samples[0][0][0] - before.samples[0][0][0]), 180);
    await tap(h("3행 3열 풍향"));
    await shot("wind-station");
    await drag(h("3행 3열 깃 개수"), -18, 0);
    assert.notEqual((await get()).samples[2][2][1], barbs.samples[2][2][1]);
    await page.getByRole("button", {name: "비우기", exact: true}).click();
    await wait();
    assert.equal((await get()).samples[2][2], null);
    await page.getByRole("button", {name: "관측값 추가", exact: true}).click();
    await wait();
    assert.equal((await get()).samples[2][2][1], 5);
  },
  async aux({page, wait, click, shot, get, open, insert, drag, h, pick}) {
    await insert("파형과 구간별 그래프");
    await page.getByRole("button", {name: "세로 보조축", exact: true}).click();
    await wait();
    let m = await get();
    assert.equal(m.aux[0].axis, "y");
    await drag(h("Y1 보조축 간격"), 23, 0);
    m = await get();
    assert.ok(m.aux[0].offset > 0);
    await page.getByRole("button", {name: "꺾은선", exact: true}).click();
    await wait();
    await pick("세로 눈금 기준", "Y1");
    const old = (await get()).series[1];
    assert.equal(old.yScale, "Y1");
    await drag(h("S2 2번 점"), 5, 12);
    assert.ok((await get()).series[1].knots[1].y < old.knots[1].y);
    await pick("편집할 부분", "aux:0");
    await shot("aux-side");
    await page.getByRole("button", {name: "보조축 삭제", exact: true}).click();
    await wait();
    assert.ok(!(await get()).series[1].yScale);
    await open("바람과 해류 관측", "2024-JUN-earth2-Q10-F01");
    await shot("coastal-wind");
    assert.equal((await get()).samples.length, 23);
  },
};
