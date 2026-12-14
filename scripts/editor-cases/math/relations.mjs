import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {handles, position, moved} from "./points.mjs";
const dist = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]);

export default {
  async mathRuleEdges({page, get, wait, shot}) {
    await page.getByLabel("JSON 파일 열기").setInputFiles("test/math/fixtures/relations.kicedraw");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("D").waitFor();
    const along = async (a, b, button = "left") => {
      const p = await position(h(a)),
        q = await position(h(b));
      await page.mouse.click(p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25, {button});
    };
    await page.keyboard.down("Control");
    await direct.locator('[data-mid="AB"][data-part="body"]').waitFor({state: "attached"});
    await along("A", "B");
    await along("C", "D");
    await page.keyboard.up("Control");
    const button = direct.getByRole("button", {name: "AB · CD 작도 조건", exact: true});
    await button.waitFor();
    await wait(200);
    await shot("math-rule-edges");
    await along("C", "D", "right");
    const panel = page.getByRole("dialog", {name: "AB · CD 작도 조건", exact: true});
    await panel.waitFor();
    await page.keyboard.press("Escape");
    await panel.waitFor({state: "hidden"});
    await page.keyboard.press("Shift+F10");
    await panel.getByRole("button", {name: "평행", exact: true}).click();
    await direct.locator('[data-relation="ParallelConstraint"]').waitFor();
    await wait(180);
    await shot("math-rule-edge-preview");
    await panel.getByRole("button", {name: "변경", exact: true}).click();
    await panel.waitFor({state: "hidden"});
    await wait(380);
    await button.waitFor();
    const dsl = (await get()).dsl;
    assert.match(dsl, /eq: ParallelConstraint\(A, B, C, D\)/);
    assert.doesNotMatch(dsl, /EqualLength/);
    const [c, d] = await Promise.all(["C", "D"].map((k) => position(h(k))));
    assert(Math.abs(c[1] - d[1]) < 0.1);
  },
  async mathRuleList({page, get, wait, shot}) {
    await page.goto("http://figure.test/?math=mathTriangle");
    const before = (await get()).dsl;
    await page.locator(".mc-inspector .mc-primary").click();
    const studio = page.locator(".ms-dialog"),
      list = studio.locator(".ms-elements");
    await list.getByText("AB", {exact: true}).click();
    await list.getByText("CA", {exact: true}).click({modifiers: ["Shift"]});
    await studio.getByRole("button", {name: "AB · CA 작도 조건"}).click();
    const panel = page.getByRole("dialog", {name: "AB · CA 작도 조건"});
    await panel.getByRole("button", {name: "90°", exact: true}).click();
    await panel.getByText("∠BAC = 90°").waitFor();
    await panel.getByRole("button", {name: "적용", exact: true}).click();
    await panel.waitFor({state: "hidden"});
    const row = list.getByText("∠BAC = 90°", {exact: true});
    await row.click();
    await wait(230);
    await shot("math-rule-list");
    await studio.getByRole("button", {name: "∠BAC = 90° 작도 조건"}).click();
    const one = page.getByRole("dialog", {name: "∠BAC = 90° 작도 조건"});
    await one.getByRole("button", {name: "조건 해제"}).click();
    await one.waitFor({state: "hidden"});
    await row.waitFor({state: "hidden"});
    await wait(310);
    await studio.getByRole("button", {name: "적용", exact: true}).click();
    await studio.waitFor({state: "hidden"});
    await wait(300);
    const dsl = (await get()).dsl;
    assert.doesNotMatch(dsl, /FixedAngle|---constraints---/);
    assert.notEqual(dsl, before);
  },
  async mathRuleBlank({page, wait, shot, get, drag}) {
    const studio = page.locator(".ms-dialog"),
      h = handles(studio);
    const btn = (name) => studio.getByRole("button", {name, exact: true}).first();
    await page.getByRole("button", {name: "수학 작도", exact: true}).click();
    const paper = studio.locator(".mc-surface");
    await paper.waitFor();
    const box = await paper.boundingBox();
    await btn("삼각형").click();
    for (const [x, y] of [
      [0.42, 0.24],
      [0.26, 0.69],
      [0.76, 0.72],
    ])
      await page.mouse.click(box.x + x * box.width, box.y + y * box.height);
    await h("C").waitFor();
    for (const k of ["B", "A", "C"]) await h(k).click({modifiers: k === "B" ? [] : ["Shift"]});
    await btn("점 3개 작도 조건").click();
    const panel = page.getByRole("dialog", {name: "점 3개 작도 조건"});
    await panel.getByRole("button", {name: "같은 길이", exact: true}).click();
    await panel.getByText("AB = AC").waitFor();
    await panel.getByRole("button", {name: "적용", exact: true}).click();
    await panel.waitFor({state: "hidden"});
    await wait(300);
    const [a, b, c] = await Promise.all(["A", "B", "C"].map((k) => position(h(k))));
    assert(Math.abs(dist(a, b) - dist(a, c)) < 0.3);
    await h("C").click();
    await wait(300);
    await drag(h("C"), 50, -42);
    await wait(400);
    assert(dist(await position(h("C")), c) > 22);
    assert(Math.abs(dist(a, b) - dist(a, await position(h("C")))) < 0.3);
    await moved(h("A"), a, 0, 0, 0.3);
    await moved(h("B"), b, 0, 0, 0.3);
    await shot("math-rule-blank");
    await btn("도판에 넣기").click();
    await studio.waitFor({state: "hidden"});
    await wait(330);
    const dsl = (await get()).dsl;
    assert.match(dsl, /rule: EqualLength\(A, B, A, C\)/);
    assert.equal(dsl.match(/Segment\(/g).length, 3);
  },
  async mathRuleSix({page, wait, shot, get}) {
    const dsl =
      (await readFile("test/math/fixtures/relations.kicedraw", "utf8"))
        .replace(
          /---constraints---[\s\S]*?---annotations---/,
          "E: FreePoint(1, 6)\nF: FreePoint(5, 6)\n---annotations---",
        )
        .trimEnd() +
      '\nann_E: Annotation(E, visible=true, pointSize=3, label="E", labelPosition="top")\nann_F: Annotation(F, visible=true, pointSize=3, label="F", labelPosition="top")';
    await page
      .getByLabel("JSON 파일 열기")
      .setInputFiles({name: "six.kicedraw", mimeType: "text/plain", buffer: Buffer.from(dsl)});
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("F").waitFor();
    const ids = ["A", "B", "C", "D", "E", "F"];
    for (const id of ids) await h(id).click({modifiers: id === "A" ? [] : ["Shift"]});
    await direct.getByRole("button", {name: "점 6개 작도 조건", exact: true}).click();
    const panel = page.getByRole("dialog", {name: "점 6개 작도 조건"});
    await panel.getByText("∠ABC = ∠DEF").waitFor();
    await direct.locator('[data-relation="EqualAngle"]').waitFor();
    await wait(215);
    await shot("math-rule-six");
    await panel.getByRole("button", {name: "적용", exact: true}).click();
    await panel.waitFor({state: "hidden"});
    await wait(420);
    const cos = (a, b, c) => ((a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1])) / dist(a, b) / dist(b, c);
    const [a, b, c, d, e, f] = await Promise.all(ids.map((k) => position(h(k))));
    assert(Math.abs(cos(a, b, c) - cos(d, e, f)) < 0.0001);
    assert.match((await get()).dsl, /rule: EqualAngle\(A, B, C, D, E, F\)/);
  },
  async mathRulePhone({page, wait, shot, get}) {
    await page.setViewportSize({width: 360, height: 780});
    await page.goto("http://figure.test/?math=mathTriangle");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("B").tap();
    await direct.locator('[data-slot="point-motion"]').tap();
    await page.getByRole("menuitem", {name: "여러 점 선택", exact: true}).tap();
    await h("A").tap();
    await h("C").tap();
    await direct.locator('[data-slot="pick-points"]').getByRole("button", {name: "완료"}).tap();
    await direct.getByRole("button", {name: "점 3개 작도 조건", exact: true}).tap();
    const form = page.getByRole("dialog", {name: "점 3개 작도 조건"});
    await form.getByRole("button", {name: "90°", exact: true}).tap();
    await form.locator('form[aria-busy="false"]').waitFor();
    await wait(250);
    const b = await form.boundingBox();
    assert(b.x >= 0 && b.y >= 0 && b.x + b.width <= 360 && b.y + b.height <= 780, JSON.stringify(b));
    const primary = await form.getByRole("button", {name: "적용", exact: true}).boundingBox();
    assert(primary.y >= b.y && primary.y + primary.height <= b.y + b.height, JSON.stringify({b, primary}));
    await shot("math-rule-phone");
    await form.getByRole("button", {name: "적용", exact: true}).tap();
    await form.waitFor({state: "hidden"});
    await wait(300);
    const [a, b1, c] = await Promise.all(["A", "B", "C"].map((k) => position(h(k))));
    assert(
      Math.abs((b1[0] - a[0]) * (c[0] - a[0]) + (b1[1] - a[1]) * (c[1] - a[1])) / dist(a, b1) / dist(a, c) < 0.001,
    );
    await page.setViewportSize({width: 1390, height: 935});
    assert.match((await get()).dsl, /FixedAngle\(B, A, C, deg=90\)/);
  },
  async mathRuleCombine({page, wait, get, shot}) {
    await page.getByLabel("JSON 파일 열기").setInputFiles("test/math/fixtures/relations.kicedraw");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("D").waitFor();
    const before = (await get()).dsl;
    for (const k of ["A", "B", "C", "D"]) await h(k).click({modifiers: k === "A" ? [] : ["Shift"]});
    await direct.getByRole("button", {name: "점 4개 작도 조건"}).click();
    const edit = page.getByRole("dialog", {name: "점 4개 작도 조건"});
    const btn = (name) => edit.getByRole("button", {name, exact: true});
    await btn("다른 조건 추가").click();
    await edit.getByText(/이미 같은 조건/).waitFor();
    assert(await btn("적용").isDisabled());
    await btn("길이의 비").click();
    await edit.getByText(/함께 만족/).waitFor();
    assert(await btn("적용").isDisabled());
    await wait(230);
    await shot("math-rule-conflict");
    await btn("평행").click();
    await edit.getByText("AB ∥ CD").waitFor();
    await btn("적용").click();
    await edit.waitFor({state: "hidden"});
    await wait(360);
    const both = (await get()).dsl;
    assert.match(both, /D: FreePoint\(4, 3\)/);
    assert.match(both, /eq: EqualLength\(A, B, C, D\)\nrule: ParallelConstraint\(A, B, C, D\)/);
    await h("D").click();
    await h("D").click({button: "right"});
    const menu = page.getByRole("menuitem", {name: "작도 조건", exact: true});
    await menu.click();
    const one = page.getByRole("dialog", {name: "D 작도 조건", exact: true});
    const control = (name) => one.getByRole("button", {name, exact: true});
    await control("길이의 비").click();
    await one.getByText("AB ∶ CD = 2 ∶ 1").waitFor();
    await direct.locator('[data-relation="RatioLength"]').waitFor();
    await wait(200);
    await shot("math-rule-combine");
    await control("변경").click();
    await one.waitFor({state: "hidden"});
    await wait(450);
    const changed = (await get()).dsl;
    assert.match(changed, /D: FreePoint\(2, 3\) # adjustable/);
    assert.match(changed, /eq: RatioLength\(A, B, C, D, n=2, m=1\)/);
    assert.match(changed, /rule: ParallelConstraint/);
    assert.doesNotMatch(changed, /EqualLength/);
    for (const target of [both, before]) {
      await page.keyboard.press("ControlOrMeta+z");
      await wait(330);
      assert.equal((await get()).dsl, target);
    }
  },
  async mathRuleBuild({page, wait, shot, get, drag}) {
    const source = (await readFile("test/math/fixtures/relations.kicedraw", "utf8")).replace(
      /---constraints---[\s\S]*?---annotations---/,
      "---annotations---",
    );
    await page
      .getByLabel("JSON 파일 열기")
      .setInputFiles({name: "lines.kicedraw", mimeType: "text/plain", buffer: Buffer.from(source)});
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("D").waitFor();
    const before = (await get()).dsl;
    const original = await position(h("D"));
    for (const k of ["A", "B", "C", "D"]) await h(k).click({modifiers: k === "A" ? [] : ["Shift"]});
    const open = direct.getByRole("button", {name: "점 4개 작도 조건", exact: true});
    await open.click();
    const panel = page.getByRole("dialog", {name: "점 4개 작도 조건", exact: true});
    const button = (name) => panel.getByRole("button", {name, exact: true});
    await button("평행").click();
    await panel.getByText("AB ∥ CD").waitFor();
    await wait(360);
    const a = await position(h("A")),
      b = await position(h("B")),
      c = await position(h("C"));
    assert(Math.abs((await position(h("D")))[1] - c[1]) < 0.3);
    await shot("math-rule-parallel");
    await page.keyboard.press("Escape");
    await panel.waitFor({state: "hidden"});
    await moved(h("D"), original, 0, 0);
    assert.equal((await get()).dsl, before);
    await open.click();
    await button("길이의 비").click();
    await panel.getByLabel("앞 선분 길이 비").fill("3");
    await panel.getByLabel("뒤 선분 길이 비").fill("2");
    await panel.locator('form[aria-busy="false"]').waitFor();
    await wait(200);
    await direct.locator('[data-relation="RatioLength"] [data-relation-ghost="D"]').waitFor();
    await shot("math-rule-ratio");
    await button("적용").click();
    await panel.waitFor({state: "hidden"});
    await wait(400);
    const bound = (await get()).dsl;
    assert.match(bound, /rule: RatioLength\(A, B, C, D, n=3, m=2\)/);
    const radius = (dist(a, b) * 2) / 3;
    assert(Math.abs(radius - dist(await position(h("D")), c)) < 0.3);
    await h("D").click();
    await wait(360);
    await drag(h("D"), -38, -62);
    await wait(460);
    assert(Math.abs(radius - dist(await position(h("D")), c)) < 0.3);
    await moved(h("C"), c, 0, 0);
    const after = await position(h("D"));
    await h("D").click({button: "right"});
    await page.getByRole("menuitem", {name: "작도 조건", exact: true}).click();
    const one = page.getByRole("dialog", {name: "D 작도 조건", exact: true});
    await one.waitFor();
    await wait(190);
    const bounds = await one.boundingBox();
    const [x, y] = await position(h("D"));
    assert(
      x < bounds.x - 6 || x > bounds.x + bounds.width + 6 || y < bounds.y - 6 || y > bounds.y + bounds.height + 6,
      JSON.stringify({x, y, bounds}),
    );
    await shot("math-rule-release");
    await one.getByRole("button", {name: "조건 해제"}).click();
    await one.waitFor({state: "hidden"});
    await wait(420);
    assert.doesNotMatch((await get()).dsl, /---constraints---|RatioLength/);
    await moved(h("D"), after, 0, 0, 0.3);
    assert.equal(await h("D").getAttribute("data-motion"), "free");
    await page.keyboard.press("ControlOrMeta+z");
    await wait(320);
    assert.match((await get()).dsl, /RatioLength/);
  },
  async mathRuleMargins({page, wait, get, shot}) {
    await page.goto("http://figure.test/?math=mathTriangle");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const initial = (await get()).dsl;
    for (const k of ["B", "A", "C"]) await h(k).click({modifiers: k === "B" ? [] : ["Shift"]});
    await direct.getByRole("button", {name: "점 3개 작도 조건", exact: true}).click();
    const panel = page.getByRole("dialog", {name: "점 3개 작도 조건"});
    await panel.getByRole("button", {name: "60°", exact: true}).click();
    await panel.getByRole("button", {name: "여백 확인"}).click();
    const popup = direct.locator('[data-slot="math-margin"]');
    await popup.getByRole("button", {name: "변경 미리보기"}).click();
    await wait(350);
    await shot("math-rule-margin");
    await popup.getByRole("button", {name: "여백 늘리고 적용"}).click();
    await popup.waitFor({state: "hidden"});
    await wait(420);
    const result = (await get()).dsl;
    assert.match(result, /rule: FixedAngle\(B, A, C, deg=60\)/);
    assert.notEqual(result.match(/^@frame:.+$/m)[0], initial.match(/^@frame:.+$/m)[0]);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(420);
    assert.equal((await get()).dsl, initial);
  },
  async mathRuleTriangle({page, wait, shot, get, drag}) {
    await page.goto("http://figure.test/?math=mathTriangle");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("B").click();
    await h("A").click({modifiers: ["Shift"]});
    await h("C").click({modifiers: ["Shift"]});
    await h("C").click({button: "right"});
    const make = page.getByRole("dialog", {name: "점 3개로 작도"});
    await make.getByRole("button", {name: "작도 조건", exact: true}).click();
    const edit = page.getByRole("dialog", {name: "점 3개 작도 조건"});
    await edit.getByRole("button", {name: "60°"}).click();
    await edit.getByText("∠BAC = 60°").waitFor();
    await edit.getByRole("button", {name: "1번째 점 B"}).click();
    await edit.getByRole("button", {name: "3번째 점 C"}).click();
    await edit.getByText("∠CAB = 60°").waitFor();
    await edit.getByRole("button", {name: "조건 순서 뒤집기"}).click();
    await edit.getByText("∠BAC = 60°").waitFor();
    await edit.getByRole("button", {name: "여백 확인", exact: true}).waitFor();
    await edit.getByRole("button", {name: "90°", exact: true}).click();
    await edit.getByText("∠BAC = 90°").waitFor();
    await wait(280);
    await direct.locator('[data-relation="FixedAngle"]').getByText("90°").waitFor();
    const box = await edit.boundingBox();
    for (const k of ["A", "B", "C"]) {
      const [x, y] = await position(h(k));
      assert(
        x < box.x - 8 || x > box.x + box.width + 8 || y < box.y - 8 || y > box.y + box.height + 8,
        JSON.stringify({x, y, box}),
      );
    }
    await shot("math-rule-angle");
    await edit.getByRole("button", {name: "적용", exact: true}).click();
    await edit.waitFor({state: "hidden"});
    await wait(420);
    assert.match((await get()).dsl, /rule: FixedAngle\(B, A, C, deg=90\)/);
    await h("C").click();
    await wait(320);
    const [a, b, c] = await Promise.all(["A", "B", "C"].map((k) => position(h(k))));
    await drag(h("C"), -53, -44);
    await wait(350);
    const p = await position(h("C"));
    const cos = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (dist(p, a) * dist(b, a));
    assert(Math.abs(cos) < 0.0001 && Math.abs(dist(p, a) - dist(c, a)) > 5);
    await moved(h("A"), a, 0, 0, 0.4);
    await moved(h("B"), b, 0, 0, 0.4);
    await shot("math-rule-triangle");
  },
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
