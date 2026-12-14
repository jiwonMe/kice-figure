import assert from "node:assert/strict";
import {handles, position, moved} from "./points.mjs";

export default {
  async mathPaperBoundaries({page, get, drag, wait, shot}) {
    const h = handles(page.locator(".mc-direct"));
    for (const [src, id, peer, varName, dx, dy] of [
      ["2028-SAMPLE-math_sample-Q17-F01", "R", "P", "b", 17, 0],
      ["2024-SEP-math_common-Q04-F01", "T", "F", "cap", 0, -14],
    ]) {
      await page.goto("http://figure.test/?figure=" + src);
      await h(id).waitFor();
      const start = (await get()).dsl;
      const pos = await position(h(id)),
        other = await position(h(peer));
      await h(id).click();
      await wait(260);
      await drag(h(id), dx, dy);
      await wait(380);
      await moved(h(id), pos, dx, dy);
      await moved(h(peer), other, 0, dy);
      const now = (await get()).dsl;
      const strip = (t) => t.replace(new RegExp("^@let: " + varName + " = .*$", "m"), "");
      assert.notEqual(now, start);
      assert.equal(strip(start), strip(now));
      await shot("math-paper-boundary-" + id);
      await page.keyboard.press("ControlOrMeta+z");
      await wait(280);
      assert.equal((await get()).dsl, start);
    }
  },
  async mathCubicControls({page, get, shot, drag, wait}) {
    await page.goto("http://figure.test/?math=CAL-07");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("I").waitFor();
    const initial = (await get()).dsl;
    const positions = () => Promise.all(["A", "B", "I"].map((id) => position(h(id))));
    const [a, b, i] = await positions();
    await h("A").click();
    await wait(230);
    await shot("math-cubic-extrema");
    await drag(h("A"), 16, 17);
    await wait(430);
    const shaped = (await get()).dsl;
    const strip = (text, keys) => text.replace(new RegExp("^@let: (" + keys + ") = .*$", "gm"), "");
    assert.notEqual(shaped, initial);
    assert.equal(strip(shaped, "gap|height"), strip(initial, "gap|height"));
    await moved(h("A"), a, 16, 17);
    await moved(h("B"), b, -16, -17);
    await moved(h("I"), i, 0, 0, 0.1);
    const [left, right] = await positions();
    await drag(h("I"), -17, 12);
    await wait(430);
    const shifted = (await get()).dsl;
    assert.notEqual(shifted, shaped);
    assert.equal(strip(shifted, "cx|cy"), strip(shaped, "cx|cy"));
    await moved(h("A"), left, -17, 12);
    await moved(h("B"), right, -17, 12);
    await moved(h("I"), i, -17, 12);
    await shot("math-cubic-center");
    for (const state of [shaped, initial]) {
      await page.keyboard.press("ControlOrMeta+z");
      await wait(280);
      assert.equal((await get()).dsl, state);
    }
  },
  async mathCatalogueHandles({page, get, shot, drag, wait}) {
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    for (const [code, id, other, key, dx, dy, ox, oy] of [
      ["CAL-03", "B", "A", "rightRoot", 13, 0, 0, 0],
      ["CAL-06", "B", "A", "level", 14, 0, -14, 0],
      ["CAL-09", "K", "H", "gap", 14, 0, -14, 0],
      ["EXP-01", "Q", "P", "base", 10, 0, 0, -10],
      ["EXP-02", "V1", "V2", "h", 19, 0, 19, 0],
      ["SPC-04", "C", "F", "radius", 18, 0, 18, 0],
    ]) {
      await page.goto("http://figure.test/?math=" + code);
      await h(id).waitFor();
      const initial = (await get()).dsl;
      const [p, q] = await Promise.all([position(h(id)), position(h(other))]);
      await h(id).click();
      await wait(240);
      await drag(h(id), dx, dy);
      await wait(420);
      const current = (await get()).dsl;
      const normalize = (t) => t.replace(new RegExp("^@let: " + key + " = .*$", "m"), "").replace(/^@frame:.*\n?/m, "");
      assert.notEqual(initial, current, code);
      assert.equal(normalize(initial), normalize(current), code);
      await moved(h(id), p, dx, dy);
      await moved(h(other), q, ox, oy);
      await shot("math-linked-" + code);
      await page.keyboard.press("ControlOrMeta+z");
      await wait(270);
      assert.equal((await get()).dsl, initial);
    }
  },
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
