import assert from "node:assert/strict";
import {handles, position, moved} from "./points.mjs";

export default {
  async mathDragCoefficient({page, get, drag, wait, shot}) {
    await page.goto("http://figure.test/?math=TRI-05");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("A").waitFor();
    const dsl = (await get()).dsl;
    const [a, b, m] = await Promise.all(["A", "B", "M"].map((id) => position(h(id))));
    await h("A").click();
    await direct.locator('[data-motion-guide="A"] [data-motion-locus="sampled"]').waitFor();
    assert.equal(await h("A").getAttribute("data-motion"), "coefficient");
    await shot("math-first-coefficient");
    assert.equal((await get()).dsl, dsl);
    await page.mouse.move(...a);
    await page.mouse.down();
    await page.mouse.move(a[0] + 15, a[1] - 12, {steps: 5});
    await direct
      .locator(".mc-coord")
      .filter({hasText: /g의 0.55 →/})
      .waitFor();
    await shot("math-coefficient-live");
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await wait(200);
    assert.equal((await get()).dsl, dsl);
    await drag(h("A"), 15, -12);
    await wait(400);
    const after = (await get()).dsl;
    assert.match(after, /@let: coef_g =/);
    assert.doesNotMatch(after, /@let: coef_g = 0.55\n/);
    const [x, y] = await position(h("A"));
    assert(x > a[0] + 6 && y < a[1] - 5);
    await moved(h("B"), b, a[0] - x, y - a[1], 0.5);
    await moved(h("M"), m, 0, y - a[1], 0.5);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(270);
    assert.equal((await get()).dsl, dsl);
    await h("M").click();
    await page.keyboard.press("Shift+ArrowUp");
    await wait(410);
    const zoom = await direct.locator(".mc-surface").evaluate((el) => el.getScreenCTM().d);
    await moved(h("M"), m, 0, -10 * zoom, 0.15);
    assert.match((await get()).dsl, /@let: coef_g =/);
  },
  async mathChooseCoefficient({page, get, drag, wait, shot}) {
    await page.getByLabel("JSON 파일 열기").setInputFiles("test/math/fixtures/two-coefficients.kicedraw");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("P").waitFor();
    const initial = (await get()).dsl;
    const start = await position(h("P"));
    const action = page.getByRole("menuitem", {name: "f의 1 연결", exact: true});
    await drag(h("P"), 19, 6);
    await action.waitFor();
    await page.getByText(/놓은 위치로 옮길 때/).waitFor();
    await wait(250);
    await shot("math-choose-coefficient");
    await page.keyboard.press("Escape");
    await action.waitFor({state: "hidden"});
    assert.equal((await get()).dsl, initial);
    await drag(h("P"), 19, 6);
    await action.click();
    await wait(430);
    await moved(h("P"), start, 19, 0);
    const after = (await get()).dsl;
    assert.match(after, /2\*x-\(\$\{coef_f2\}\)/);
    assert.doesNotMatch(after, /@let: coef_f = /);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(270);
    assert.equal((await get()).dsl, initial);
    await h("P").click({button: "right"});
    await action.click();
    await wait(410);
    await moved(h("P"), start, 0, 0, 0.1);
    const single = (await get()).dsl;
    assert.match(single, /@let: coef_f2 = 1\n/);
    await h("P").click({button: "right"});
    const slope = page.getByRole("menuitem", {name: "f의 2 연결", exact: true});
    await slope.waitFor();
    await page.getByText("함수 상수 연결", {exact: true}).waitFor();
    await shot("math-link-second-coefficient");
    await slope.click();
    await wait(400);
    const linked = (await get()).dsl;
    assert.match(linked, /@let: coef_f = 2\n/);
    assert.match(linked, /@let: coef_f2 = 1\n/);
    await moved(h("P"), start, 0, 0, 0.1);
    await drag(h("P"), 14, 6);
    await wait(430);
    await moved(h("P"), start, 14, 0);
    assert.equal((await get()).dsl.replace(/^@let: coef_f = .*$/m, "@let: coef_f = 2"), linked);
    await h("P").click({button: "right"});
    await page.getByRole("menuitem", {name: "f의 상수 2만"}).click();
    const another = (await get()).dsl;
    await drag(h("P"), 10, -5);
    await wait(430);
    await moved(h("P"), start, 24, 0);
    assert.equal((await get()).dsl.replace(/^@let: coef_f2 = .*$/m, "@let: coef_f2 = 1"), another);
    for (const before of [another, linked, single]) {
      await page.keyboard.press("ControlOrMeta+z");
      await wait(270);
      assert.equal((await get()).dsl, before);
    }
  },
  async mathNearby({page, get, shot, wait, drag}) {
    await page.getByLabel("JSON 파일 열기").setInputFiles("test/math/fixtures/chord.kicedraw");
    const direct = page.locator(".mc-direct"),
      h = handles(direct),
      panel = direct.locator('[data-slot="math-nearby"]');
    const apply = panel.getByRole("button", {name: "가까운 위치 적용"});
    await h("A").click();
    await h("B").click({modifiers: ["Shift"]});
    const before = (await get()).dsl;
    const [a, b] = await Promise.all(["A", "B"].map((id) => position(h(id))));
    await drag(h("A"), 0, -128);
    await apply.waitFor();
    assert.equal((await get()).dsl, before);
    const preview = panel.getByRole("button", {name: "변경 미리보기"});
    await preview.click();
    await wait(150);
    const p = await position(h("A"));
    assert(p[1] < a[1] - 25 && p[1] > a[1] - 100);
    await moved(h("B"), b, 0, p[1] - a[1]);
    await shot("math-nearby-preview");
    await preview.click();
    await wait(110);
    await moved(h("A"), a, 0, 0);
    await page.keyboard.press("Escape");
    await panel.waitFor({state: "hidden"});
    await moved(h("A"), a, 0, 0);
    assert.equal((await get()).dsl, before);
    await drag(h("A"), 0, -128);
    await apply.waitFor();
    await apply.hover();
    await page.keyboard.press("Enter");
    await wait(360);
    await moved(h("A"), p, 0, 0);
    const after = (await get()).dsl;
    assert.notEqual(after, before);
    const clean = (t) => t.replace(/^[AB]: FreePoint.*$/gm, "");
    assert.equal(clean(after), clean(before));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(370);
    assert.equal((await get()).dsl, before);
  },
  async mathTrace({page, wait, get, shot}) {
    await page.goto("http://figure.test/?math=mathArea");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("Q").click({button: "right"});
    await page.getByRole("menuitem", {name: "직선의 기울기만", exact: true}).click();
    const tracks = direct.locator('[data-motion-locus="sampled"] [data-part="locus"]');
    await tracks.first().waitFor();
    await wait(230);
    const start = await position(h("Q"));
    const before = (await get()).dsl;
    const points = await tracks.evaluateAll((arr) =>
      arr.map((el) => {
        const v = el.getPointAtLength(el.getTotalLength() * 0.66).matrixTransform(el.getScreenCTM());
        const hit = document.elementFromPoint(v.x, v.y);
        return [v.x, v.y, hit?.getAttribute("data-part")];
      }),
    );
    const [x, y, part] = points.sort((a, b) => b[1] - a[1])[0];
    assert.equal(part, "locus", JSON.stringify(points));
    assert(y > start[1] + 25 && x > start[0]);
    await page.mouse.move(x, y);
    await wait(180);
    await shot("math-trace-curve");
    await page.mouse.click(x, y);
    await wait(500);
    await moved(h("Q"), [x, y], 0, 0, 1);
    const after = (await get()).dsl;
    const fixed = (s) => s.replace(/^@let: slope = .*$/m, "");
    assert.notEqual(before, after);
    assert.equal(fixed(before), fixed(after));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(440);
    await moved(h("Q"), start, 0, 0);
    assert.equal((await get()).dsl, before);
    await page.goto("http://figure.test/?math=mathFunction");
    await h("P").click();
    const graph = direct.locator("[data-motion-track=f] [data-part=locus]");
    await graph.waitFor();
    const [x1, y1] = await graph.evaluate((el) => {
      const p = el.getPointAtLength(el.getTotalLength() * 0.28).matrixTransform(el.getScreenCTM());
      return [p.x, p.y];
    });
    await page.mouse.click(x1, y1);
    await wait(490);
    await moved(h("P"), [x1, y1], 0, 0, 1);
    await page.keyboard.down("Control");
    await graph.waitFor({state: "hidden"});
    assert.equal(
      (await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.getAttribute("data-part"), [x1, y1 + 14])) ===
        "locus",
      false,
    );
    await page.keyboard.up("Control");
  },
  async mathGraphDrag({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?math=mathFunction");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("P").click();
    await direct.locator('[data-motion-track="f"]').waitFor();
    const dsl = (await get()).dsl;
    const [p, x, y] = await Promise.all(["P", "H", "K"].map((id) => position(h(id))));
    await drag(h("P"), 0, -48);
    await wait(370);
    const [px, py] = await position(h("P"));
    assert(px > p[0] + 9 && py < p[1] - 23 && py > p[1] - 48, JSON.stringify({p, px, py}));
    await moved(h("H"), x, px - p[0], 0);
    await moved(h("K"), y, 0, py - p[1]);
    const next = (await get()).dsl;
    assert.equal(next.replace(/P: PointOnPath.*\n/, ""), dsl.replace(/P: PointOnPath.*\n/, ""));
    await shot("math-graph-projection");
    await page.keyboard.press("ControlOrMeta+z");
    await wait(340);
    assert.equal((await get()).dsl, dsl);
    await moved(h("P"), p, 0, 0);
  },
  async mathSlider({page, get, drag, wait, shot}) {
    await page.getByLabel("JSON 파일 열기").setInputFiles("test/math/fixtures/projected-slider.kicedraw");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const menu = (name) => page.getByRole("menuitem", {name, exact: true});
    await h("T").waitFor();
    const initial = (await get()).dsl;
    const [a, b, p, t] = await Promise.all(["A", "B", "P", "T"].map((id) => position(h(id))));
    await h("T").click({button: "right"});
    await menu("A · B 평행이동").waitFor();
    await wait(360);
    assert.equal(await menu("P만").count(), 0);
    await shot("math-slider-options");
    await menu("A · B 평행이동").click();
    for (const id of ["A", "B"]) await direct.locator('[data-motion-guide="T"] [data-drives="' + id + '"]').waitFor();
    await shot("math-slider-translate");
    await drag(h("T"), 10, -31);
    await wait(350);
    for (const [id, start] of Object.entries({A: a, B: b, P: p, T: t})) await moved(h(id), start, 0, -31);
    assert((await get()).dsl.includes("P: PointOnPath(AB,t=0.25)"));
    await h("T").click({button: "right"});
    await menu("A 이동").click();
    await drag(h("T"), -9, 18);
    await wait(400);
    await moved(h("T"), t, 0, -13);
    await moved(h("A"), a, 0, -7);
    await moved(h("B"), b, 0, -31);
    await moved(h("P"), p, 0, -13);
    await shot("math-slider-pin");
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press("ControlOrMeta+z");
      await wait(320);
    }
    assert.equal((await get()).dsl, initial);
    await h("P").click({button: "right"});
    await menu("A · B 평행이동").click();
    await drag(h("P"), 28, 13);
    await wait(320);
    for (const [id, start] of Object.entries({A: a, B: b, P: p})) await moved(h(id), start, 28, 13);
    await moved(h("T"), t, 0, 13);
    assert((await get()).dsl.includes("P: PointOnPath(AB,t=0.25)"));
  },
  async mathJoinedArc({page, get, drag, wait, shot}) {
    await page.goto("http://figure.test/?math=GE30");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("A").waitFor();
    const a = await position(h("A"));
    const b = await position(h("B"));
    await h("A").click({button: "right"});
    const pair = page.getByRole("menuitem", {name: "lip · rim의 2.4573227 연결", exact: true});
    await pair.waitFor();
    await shot("math-section-curve");
    await pair.click();
    await wait(460);
    await moved(h("A"), a, 0, 0);
    await moved(h("B"), b, 0, 0);
    const single = (await get()).dsl;
    assert.equal(single.match(/\$\{coef_lip\}/g).length, 2);
    await drag(h("A"), 11, 4);
    await wait(590);
    await moved(h("A"), a, 11, 0);
    assert(Math.abs((await position(h("B")))[0] - b[0]) > 1);
    const next = (await get()).dsl;
    assert.equal(next.replace(/^@let: coef_lip = .*$/m, "@let: coef_lip = 2.4573227"), single);
    await shot("math-section-redrawn");
  },
  async mathAncestors({page, get, drag, wait, shot}) {
    await page.goto("http://figure.test/?math=SEQ-04");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("Q").waitFor();
    const initial = (await get()).dsl;
    const q = await position(h("Q"));
    const menu = page.getByRole("menuitem", {name: "A 이동", exact: true});
    const guide = (name) => direct.locator('[data-motion-guide="Q"][data-motion-drive="' + name + '"]');
    await h("Q").click({button: "right"});
    await menu.hover();
    await guide("A").locator('[data-drives="A"]').waitFor();
    await shot("math-deep-preview");
    await page.keyboard.press("ArrowUp");
    await guide("O").waitFor();
    await page.keyboard.press("Escape");
    await guide("Q").waitFor();
    assert.equal((await get()).dsl, initial);
    await h("Q").click({button: "right"});
    await menu.click();
    await guide("A").waitFor();
    await drag(h("Q"), 15, 8);
    await wait(460);
    await moved(h("Q"), q, 15, 8);
    const next = (await get()).dsl;
    assert.notEqual(initial, next);
    assert.equal(next.replace(/^A: .*$/m, initial.match(/^A: .*$/m)[0]), initial);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(340);
    assert.equal((await get()).dsl, initial);
  },
  async mathSupport({page, get, drag, wait, shot}) {
    await page.goto("http://figure.test/?math=mathSemicircle");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const menu = (name) => page.getByRole("menuitem", {name, exact: true});
    await h("P").waitFor();
    const before = (await get()).dsl;
    const [p, o, a] = await Promise.all(["P", "O", "A"].map((k) => position(h(k))));
    await h("P").click({button: "right"});
    await menu("A 이동").waitFor();
    await wait(180);
    await shot("math-angle-modes");
    await menu("A 이동").click();
    await direct.locator('[data-motion-guide="P"] [data-drives="A"]').waitFor();
    assert.equal(await direct.locator('[data-motion-guide="P"] circle[stroke-dasharray]').count(), 0);
    await shot("math-angle-locked");
    await drag(h("P"), 18, 12);
    await wait(450);
    await moved(h("P"), p, 18, 12);
    await moved(h("O"), o, 0, 0);
    const changed = (await get()).dsl;
    assert.notEqual(changed, before);
    assert.equal(changed.replace(/^A: FreePoint.*$/m, before.match(/^A: FreePoint.*$/m)[0]), before);
    const shifted = await position(h("A"));
    assert(Math.hypot(shifted[0] - a[0], shifted[1] - a[1]) > 18);
    await h("P").focus();
    await page.keyboard.press("Shift+F10");
    await menu("회전각 조절").click();
    await direct.locator('[data-motion-guide="P"] circle[stroke-dasharray]').waitFor();
    await page.keyboard.down("Shift");
    await drag(h("P"), 23, -4);
    await page.keyboard.up("Shift");
    await wait(300);
    const turned = (await get()).dsl;
    assert.notEqual(turned, changed);
    assert.equal(turned.replace(/^P: RotatePoint.*$/m, changed.match(/^P: RotatePoint.*$/m)[0]), changed);
    assert.equal(+turned.match(/P: RotatePoint\(.*angle=([-\d.]+)/)[1] % 15, 0);
    await moved(h("A"), shifted, 0, 0);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(300);
    assert.equal((await get()).dsl, changed);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(350);
    assert.equal((await get()).dsl, before);
  },
  async mathSecondary({page, get, wait}) {
    await page.goto("http://figure.test/?math=mathCylinder");
    const direct = page.locator(".mc-direct");
    const b = handles(direct)("B");
    await b.waitFor();
    const initial = await get();
    const [x, y] = await position(b);
    await page.mouse.move(x, y);
    await page.mouse.down({button: "right"});
    const rename = page.getByRole("menuitem", {name: "라벨 편집", exact: true});
    await rename.waitFor();
    await wait(180);
    // The menu can open above the point, under the held mouse button.
    // Releasing that same button must never invoke a command.
    await page.mouse.move(...(await position(rename)));
    await page.mouse.up({button: "right"});
    await wait(140);
    assert.equal(await direct.locator(".mc-inline").count(), 0);
    assert(await rename.isVisible());
    await rename.click();
    await direct.locator(".mc-inline").waitFor();
    await page.keyboard.press("Escape");
    await wait(210);
    assert.deepEqual(await get(), initial);
  },
  async mathLink({page, get, drag, wait, shot}) {
    await page.goto("http://figure.test/?math=TRI-05");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("A").waitFor();
    const dsl = (await get()).dsl;
    const [a, b] = await Promise.all(["A", "B"].map((id) => position(h(id))));
    await h("A").click({button: "right"});
    const link = page.getByRole("menuitem", {name: "g의 0.55 연결", exact: true});
    await link.waitFor();
    await wait(180);
    await shot("math-link-coefficient");
    await link.click();
    await direct.locator('[data-mid="A"][data-motion="linked"]').waitFor();
    await moved(h("A"), a, 0, 0, 0.1);
    await moved(h("B"), b, 0, 0, 0.1);
    const joined = (await get()).dsl;
    assert(joined.includes("@let: coef_g = 0.55"));
    await drag(h("A"), 14, -11);
    await wait(410);
    const [x, y] = await position(h("A"));
    assert(x > a[0] + 6 && y < a[1] - 5);
    await moved(h("B"), b, a[0] - x, y - a[1], 0.3);
    const changed = (await get()).dsl;
    assert.notEqual(changed, joined);
    assert.equal(changed.replace(/^@let: coef_g = .*$/m, "@let: coef_g = 0.55"), joined);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(310);
    assert.equal((await get()).dsl, joined);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(310);
    assert.equal((await get()).dsl, dsl);
    await page.locator(".mc-inspector .mc-primary").click();
    const modal = page.locator(".ms-dialog");
    await handles(modal)("B").click();
    await page.keyboard.press("Shift+F10");
    await link.click();
    await modal.locator('[data-mid="B"][data-motion="linked"]').waitFor();
    await modal.getByRole("button", {name: "적용", exact: true}).click();
    await modal.waitFor({state: "hidden"});
    assert.equal((await get()).dsl, joined);
  },
  async mathCoefficients({page, drag, get, wait, shot}) {
    await page.goto("http://figure.test/?figure=2023-CSAT-math_prob-Q28-F01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("P").waitFor();
    const a = await get();
    const [start, base, left] = await Promise.all(["P", "B", "C"].map((id) => position(h(id))));
    await drag(h("P"), 17, -6);
    await wait(490);
    await moved(h("P"), start, 17, -6);
    await moved(h("B"), base, 17, 0);
    await moved(h("C"), left, 0, -6);
    const b = await get();
    assert.notEqual(a.dsl, b.dsl);
    assert.match(b.dsl, /@let: c = 2\/a/);
    await shot("math-density-peak");
    await page.goto("http://figure.test/?math=mathArea");
    await h("Q").waitFor();
    const q = await position(h("Q"));
    await drag(h("Q"), -19, 26);
    await wait(420);
    await moved(h("Q"), q, -19, 26);
    const c = await get();
    await h("Q").click({button: "right"});
    const slope = page.getByRole("menuitem", {name: "직선의 기울기만", exact: true});
    await slope.waitFor();
    await wait(210);
    await shot("math-area-drivers");
    await slope.click();
    await wait(180);
    await drag(h("Q"), 8, 28);
    await wait(420);
    const d = await get();
    assert.notEqual(c.dsl, d.dsl);
    const fixed = (s) => s.replace(/^@let: slope = .*$/m, "");
    assert.equal(fixed(c.dsl), fixed(d.dsl));
    await page.keyboard.press("ControlOrMeta+z");
    await wait(350);
    assert.deepEqual(await get(), c);
  },
  async mathMargins({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?figure=2026-SEP-math_geo-Q28-F01");
    const sheet = page.locator(".mc-direct");
    const o = handles(sheet)("O");
    await o.waitFor();
    const start = await position(o);
    const before = await get();
    const panel = sheet.locator('[data-slot="math-margin"]');
    const apply = panel.getByRole("button", {name: "여백 늘리고 적용"});
    await drag(o, 28, 20);
    await apply.waitFor();
    assert.deepEqual(await get(), before);
    await apply.hover();
    await wait(160);
    assert((await position(o))[0] > start[0] + 13);
    await shot("math-margin-preview");
    await page.keyboard.press("Escape");
    await panel.waitFor({state: "detached"});
    await moved(o, start, 0, 0);
    assert.deepEqual(await get(), before);
    await drag(o, 28, 20);
    await apply.click();
    await wait(380);
    const after = await get();
    const unchanged = ({dsl, ...mark}) => ({...mark, dsl: dsl.replace(/^(@frame:|@let: origin[XY] =).*$/gm, "")});
    assert.deepEqual(unchanged(after), unchanged(before));
    const span = (dsl) => Number(dsl.match(/^@frame: .*?width=([\d.]+)/m)[1]);
    assert(Math.abs(span(after.dsl) / span(before.dsl) - 1.2) < 1e-6);
    await moved(o, start, 28 / 1.2, 20 / 1.2);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(360);
    assert.deepEqual(await get(), before);
    await page.locator(".mc-inspector .mc-primary").click();
    const modal = page.locator(".ms-dialog");
    const rim = modal.locator('[data-mid="sphere"][data-part="radius"]');
    const p = await position(rim);
    const undo = modal.getByRole("button", {name: "작도 실행 취소", exact: true});
    await modal.getByRole("button", {name: "여백 늘리기", exact: true}).click();
    await wait(350);
    assert((await position(rim))[0] < p[0] - 15);
    await undo.click();
    await wait(320);
    await moved(rim, p, 0, 0);
    await drag(rim, 18, 0);
    await modal.getByRole("button", {name: "여백 늘리고 적용"}).click();
    await wait(320);
    await undo.click();
    await wait(320);
    await moved(rim, p, 0, 0);
  },
  async mathUnmarked({page, get, drag, wait, shot}) {
    await page.goto("http://figure.test/?figure=2023-CSAT-math_geo-Q30-F01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("B").waitFor();
    for (const k of "ABCDPQR") await h(k).waitFor();
    assert.equal(await h("O").count(), 0);
    await h("B").hover();
    await direct.locator('[data-motion-track="front"]').waitFor();
    await wait(220);
    await shot("math-tetrahedron-controls");
    const before = (await get()).dsl,
      apex = await position(h("A"));
    await drag(h("B"), 28, -10);
    await wait(340);
    const after = (await get()).dsl;
    assert.notEqual(after, before);
    assert.equal(after.replace(/^@let: turn = .*$/m, "@let: turn = 16.91"), before);
    await moved(h("A"), apex, 0, 0);
    await drag(h("Q"), 5, 24);
    await wait(360);
    const shrunk = (await get()).dsl;
    assert.notEqual(shrunk, after);
    assert.equal(shrunk.replace(/^@let: radius = .*$/m, "@let: radius = 6"), after);
    assert(shrunk.includes("Q: Division(A, C,"));
  },
  async mathLoci({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?math=mathLoci");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("P").waitFor();
    await h("P").hover();
    await direct.locator('[data-motion-track="locusP"]').waitFor();
    assert.equal(await direct.locator('[data-mid="locusP"]').count(), 0);
    const q = await position(h("Q")),
      p = await position(h("P"));
    const a = await get();
    await drag(h("P"), 41, 12);
    await wait(415);
    const b = await get();
    const withoutP = (s) => s.replace(/^P: PointOnPath.*$/m, "");
    assert.notEqual(b.dsl, a.dsl);
    assert.equal(withoutP(a.dsl), withoutP(b.dsl));
    await moved(h("Q"), q, 0, 0);
    const reached = await position(h("P"));
    assert(reached[0] > p[0] + 25);
    await shot("math-hidden-locus");
    await h("Q").click();
    await wait(215);
    await direct.locator('[data-motion-track="locusQ"]').waitFor();
    assert.equal(await direct.locator('[data-motion-track="locusP"]').count(), 0);
    await page.keyboard.press("ControlOrMeta+z");
    await wait(325);
    assert.equal((await get()).dsl, a.dsl);
  },
};
