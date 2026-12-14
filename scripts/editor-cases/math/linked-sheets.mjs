import assert from "node:assert/strict";
import {handles, position, moved} from "./points.mjs";

export default {
  async mathLinkedGraphs({page, get, shot, drag, wait}) {
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    for (const [code, id, other, variable, dx, dy] of [
      ["math=mathLimits", "P", "Q", "split", 18, -9],
      ["figure=2025-JUN-math_common-Q13-F01", "A", "B", "R", -23, 5],
      ["figure=2026-CSAT-math_common-Q07-F01", "B", "A", "R", 17, 4],
      ["figure=2027-SEP-math_calc-Q26-F01", "V", "U", "b", -21, 3],
    ]) {
      await page.goto("http://figure.test/?" + code);
      await h(id).waitFor();
      const before = (await get()).dsl;
      await h(id).click();
      await direct.locator('[data-motion-locus="sampled"]').first().waitFor();
      const [one, two] = await Promise.all([position(h(id)), position(h(other))]);
      await drag(h(id), dx, dy);
      await wait(360);
      const delta = variable === "split" ? dy : 0;
      await moved(h(id), one, dx, delta);
      await moved(h(other), two, dx, delta * 2);
      const after = (await get()).dsl;
      const pattern = new RegExp("^@let: " + variable + " = .+$", "m");
      assert.notEqual(after, before);
      assert.equal(after.replace(pattern, ""), before.replace(pattern, ""));
      await shot("math-linked-" + variable + "-" + id);
      await page.keyboard.press("ControlOrMeta+z");
      await wait(250);
      assert.equal((await get()).dsl, before);
    }
  },
  async mathTangentControls({page, get, shot, drag, wait}) {
    await page.goto("http://figure.test/?figure=2027-SEP-math_calc-Q26-F01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("Q").click();
    await direct.locator('[data-motion-locus="sampled"]').first().waitFor();
    const start = await position(h("P"));
    const before = (await get()).dsl;
    await drag(h("Q"), 15, 10);
    await wait(310);
    const after = (await get()).dsl;
    assert.notEqual(before, after);
    assert.equal(after.replace(/^@let: a = [\d.]+/m, "@let: a = 1"), before);
    const p = await position(h("P"));
    assert(p[0] > start[0] + 4 && p[1] > start[1] + 4);
    await h("Q").click({button: "right"});
    await page.getByRole("menuitem", {name: "연결값 조절", exact: true}).click();
    await page.getByRole("slider", {name: "접점의 x좌표 조절"}).waitFor();
    await shot("math-tangent-link");
    await page.keyboard.press("Escape");
  },
  async mathVertexControls({page, get, shot, drag, wait}) {
    await page.goto("http://figure.test/?figure=2026-CSAT-math_common-Q07-F01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("V").click();
    const old = await position(h("V")),
      gate = await position(h("A"));
    const dsl = (await get()).dsl;
    await drag(h("V"), 4, 29);
    await wait(370);
    await moved(h("A"), gate, 0, 0);
    await moved(h("V"), old, 0, 29, 2.1);
    const next = (await get()).dsl;
    assert.notEqual(next, dsl);
    assert.equal(next.replace(/^@let: h = [\d.]+/m, "@let: h = 3"), dsl);
    await shot("math-moving-both-functions");
  },
};
