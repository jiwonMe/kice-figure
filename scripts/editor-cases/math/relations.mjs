import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {handles, position, moved} from "./points.mjs";
const dist = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]);

export default {
  async mathRuleSource({page, wait, get, shot}) {
    const read = async (source) => page.getByLabel("JSON 파일 열기").setInputFiles(source);
    const write = async () => {
      const save = page.waitForEvent("download");
      await page
        .locator(".mc-inspector")
        .getByRole("button", {name: /원본 저장/})
        .click();
      const download = await save;
      return readFile(await download.path(), "utf8");
    };
    await read("test/math/fixtures/relations.kicedraw");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("D").waitFor();
    const solved = await write();
    assert.match(solved, /D: FreePoint\(3\.7947/);
    assert.equal(solved.trimEnd(), (await get()).dsl.trimEnd());
    await h("D").click();
    const inspector = page.locator(".mc-inspector");
    const dial = inspector.getByRole("spinbutton", {name: "C 중심 방향각", exact: true});
    await dial.waitFor();
    assert.equal(await inspector.getByRole("spinbutton", {name: "점 X", exact: true}).count(), 0);
    assert(Math.abs(Number(await dial.getAttribute("aria-valuenow")) - 18.434949) < 0.001);
    await dial.fill("45");
    await dial.press("Enter");
    await wait(480);
    const after = await write();
    assert.match(after, /D: FreePoint\(2\.8284.+, 5\.8284/);
    const old = await position(h("D"));
    await read({name: "again.kicedraw", mimeType: "text/plain", buffer: Buffer.from(after)});
    await wait(450);
    await moved(h("D"), old, 0, 0, 0.2);
    assert.equal(after.trimEnd(), (await get()).dsl.trimEnd());
    await h("D").click();
    await wait(340);
    await shot("math-rule-roundtrip");
  },
  async mathRuleImport({page, wait, get, shot, drag}) {
    await page.getByLabel("JSON 파일 열기").setInputFiles("test/math/fixtures/relations.kicedraw");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("D").waitFor();
    const [a, b, c, d] = await Promise.all(["A", "B", "C", "D"].map((k) => position(h(k))));
    const radius = dist(a, b);
    assert(Math.abs(radius - dist(c, d)) < 0.1);
    await h("D").click();
    const angle = direct.getByRole("button", {name: "D C 중심 방향각 조절", exact: true});
    await angle.waitFor();
    await wait(430);
    await direct.locator('circle[data-part="locus"][data-mid="D"]').waitFor();
    await shot("math-rule-import");
    await angle.click();
    const dialog = page.getByRole("dialog", {name: "D 위치 입력"});
    const entry = dialog.getByRole("textbox", {name: "C 중심 방향각", exact: true});
    await entry.fill("90");
    await entry.press("Enter");
    await dialog.waitFor({state: "hidden"});
    await wait(380);
    await moved(h("D"), c, 0, -radius);
    const next = (await get()).dsl;
    assert.match(next, /D: FreePoint\(0, 7\) # adjustable/);
    assert.match(next, /eq: EqualLength\(A, B, C, D\)/);
    await drag(h("D"), -radius, radius);
    await wait(340);
    await moved(h("D"), c, -radius, 0, 2.5);
    await moved(h("C"), c, 0, 0, 0.2);
    const after = (await get()).dsl;
    assert.match(after, /eq: EqualLength\(A, B, C, D\)/);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(350);
    assert.equal((await get()).dsl, next);
  },
};
