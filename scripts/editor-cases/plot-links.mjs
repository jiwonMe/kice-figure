import assert from "node:assert/strict";

export default {
  async waterDensity({page, insert, get, drag, h, wait, shot, pick}) {
    await insert("물과 얼음의 밀도");
    const a = await get();
    assert.equal(a.yAxis.breakStyle, "across");
    await drag(h("세로축 전체 생략선 위치"), 0, 21);
    const b = await get();
    assert(b.yAxis.breakAt < a.yAxis.breakAt);
    assert.deepEqual(b.series, a.series);
    await shot("density-cut");
    await drag(h("세로축 생략선 길이"), -45, 0);
    assert((await get()).yAxis.breakSpan < 94);
    await drag(h("세로축 물결 개수"), 27, 0);
    assert((await get()).yAxis.breakWaves > 7);
    await drag(h("세로축 생략선 높이"), 0, -6);
    assert((await get()).yAxis.breakSize > 13);
    await pick("생략 기호 모양", "slashes");
    assert.equal((await get()).yAxis.breakStyle, "slashes");
    await page.keyboard.press("Control+z");
    await wait(250);
    assert.equal((await get()).yAxis.breakStyle, "across");
    await shot("density-drag");
  },
  async vaporPressure({page, insert, get, drag, h, wait, shot}) {
    await insert("증기 압력 곡선");
    const a = await get();
    assert.equal(a.name, "증기 압력 곡선");
    await shot("vapor-insert");
    await drag(h("가로축 교점 읽기 1"), 32, 0);
    const b = await get();
    assert(b.xAxis.ticks[0].at > 34);
    assert.equal(await page.locator(".plot-reading-values > div").count(), 2);
    await shot("vapor-moved");
    await page.keyboard.press("Control+z");
    await wait(270);
    assert.deepEqual(await get(), a);
  },
  async readGraph({page, insert, get, wait, drag, h, shot, pick}) {
    await insert("상평형도");
    const add = async (axis) => {
      await page.getByRole("button", {name: "교점 읽기", exact: true}).first().click();
      await page.getByRole("menuitem", {name: new RegExp(axis + "값 고정")}).click();
      await wait(230);
    };
    await add("Y");
    const initial = await get();
    const tick = initial.yAxis.ticks.find((t) => t.reading);
    assert.equal(tick.at, 50);
    assert.equal(await page.locator(".plot-reading-values > div").count(), 2);
    await shot("reading-live");
    await drag(h("세로축 교점 읽기 2"), 0, 72);
    const after = await get();
    assert(after.yAxis.ticks[1].at < 34);
    assert.deepEqual(after.series, initial.series);
    assert.equal(await page.locator(".plot-reading-values > div").count(), 1);
    await page.keyboard.press("Control+z");
    await wait(250);
    assert.deepEqual(await get(), initial);
    await pick("교점 이름", "letters");
    assert.deepEqual(
      (await get()).yAxis.ticks[1].reading.markers.map((l) => l.text),
      ["A", "B"],
    );
    await pick("읽을 계열", "기화");
    assert.equal(await page.locator(".plot-reading-values > div").count(), 1);
    await add("X");
    const m = await get();
    assert(m.xAxis.ticks.some((t) => !!t.reading));
    assert.equal(m.yAxis.ticks[1].reading.series, "기화");
  },
  async phaseBoundary({page, insert, wait, get, shot, h, drag}) {
    await insert("상평형도");
    const button = (name) => page.getByRole("button", {name, exact: true}).first();
    const a = await get();
    assert.equal(a.dataView, "phaseBoundary");
    await button("삼중점").click();
    await wait();
    await shot("phase-triple");
    await drag(h("승화 2번 점"), 34, -28);
    const b = await get(),
      p = b.series[0].knots[1];
    assert(p.x > a.series[0].knots[1].x && p.y > a.series[0].knots[1].y);
    assert.equal(p.x, b.xAxis.ticks[0].at);
    assert.equal(p.y, b.yAxis.ticks[0].at);
    for (const s of b.series.slice(1)) {
      assert.equal(s.knots[0].x, p.x);
      assert.equal(s.knots[0].y, p.y);
    }
    await page.keyboard.press("Control+z");
    await wait(270);
    assert.deepEqual(await get(), a);
    await button("융해선 기울기 반전").click();
    await wait();
    const c = await get();
    assert(c.series[1].knots[1].x < c.series[1].knots[0].x);
    await shot("phase-reversed");
  },
  async reactionPath({page, insert, wait, get, shot, h, drag, pick, tap}) {
    await insert("반응 경로와 엔탈피");
    const button = (name) => page.getByRole("button", {name, exact: true}).first();
    const a = await get();
    assert.equal(a.dataView, "reactionPath");
    await button("촉매 경로 추가").click();
    await wait();
    assert.equal((await get()).series.length, 2);
    await shot("reaction-catalyst");
    await drag(h("촉매 1번 점"), -12, -25);
    const b = await get();
    const p = b.series[1].knots[0];
    assert(p.y > a.series[0].knots[0].y);
    assert.equal(p.y, b.series[0].knots[0].y);
    assert.equal(p.x, b.series[0].knots[1].x);
    assert.equal(p.y, b.yAxis.ticks[1].at);
    await page.keyboard.press("Control+z");
    await wait(250);
    await page.keyboard.press("Control+z");
    await wait(250);
    assert.deepEqual(await get(), a);
    await pick("편집할 부분", "knots:반응:1");
    await button("좌표 연결").click();
    await page.getByRole("menuitem", {name: "Y값 연결 풀기"}).click();
    await wait();
    assert.equal((await get()).series[0].knots[1].linkY, undefined);
    await drag(h("반응 2번 점"), 0, -30);
    const q = (await get()).series[0].knots[1];
    assert(q.y > a.series[0].knots[1].y);
    await page.keyboard.down("Shift");
    await tap(h("반응 1번 점"));
    await page.keyboard.up("Shift");
    await button("좌표 연결").click();
    await shot("reaction-link");
    await page.getByRole("menuitem", {name: /Y값 연결 · 같은 높이/}).click();
    await wait();
    const c = await get();
    assert.equal(c.series[0].knots[1].y, q.y);
    assert.equal(c.series[0].knots[0].y, q.y);
    assert.equal(c.yAxis.ticks[1].at, q.y);
  },
};
