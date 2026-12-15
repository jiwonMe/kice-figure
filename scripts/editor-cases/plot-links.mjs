import assert from "node:assert/strict";

export default {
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
