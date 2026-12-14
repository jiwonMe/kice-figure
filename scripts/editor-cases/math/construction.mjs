import assert from "node:assert/strict";
import {handles, position, moved} from "./points.mjs";

export default {
  async mathSphere({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?math=mathSphere");
    const direct = page.locator(".mc-direct");
    const tool = (part) => direct.locator('[data-mid="sphere"][data-part="' + part + '"]');
    const radius = tool("radius");
    await radius.waitFor();
    const start = (await get()).dsl;
    await drag(radius, -35, 0);
    await wait(365);
    const size = (await get()).dsl;
    assert.notEqual(start, size);
    assert.equal(size.replace(/^@let: radius = .*$/m, "@let: radius = 3"), start);
    const focus = tool("lightFocus"),
      reach = tool("lightRadius");
    await focus.waitFor();
    const f = await position(focus);
    await drag(focus, -17, 19);
    await wait(350);
    await moved(focus, f, -17, 19);
    const lit = (await get()).dsl;
    assert.notEqual(size, lit);
    assert.equal(lit.replace(/^# light glow: .*$/m, "# light glow: 0.35 0.4 0.51"), size);
    await drag(reach, -40, 0);
    await wait(370);
    const narrow = (await get()).dsl;
    assert.notEqual(narrow, lit);
    await shot("math-sphere-light");
    await page.keyboard.press("ControlOrMeta+z");
    await wait(340);
    assert.equal((await get()).dsl, lit);
    const label = direct.locator('[data-mid="S"][data-part="label"]');
    const a = await position(label);
    await drag(label, 16, 5);
    await wait(390);
    await moved(label, a, 16, 5);
    assert.match((await get()).dsl, /originX\+[\d.]+\*radius\+[\d.]+\+\(/);
  },
  async mathCylinder({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?math=mathCylinder");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("B").click();
    await direct.locator('[data-motion-track="nearRim"]').waitFor();
    await direct.locator('[data-motion-track="farRim"]').waitFor();
    await wait(280);
    const before = (await get()).dsl;
    const [a, b, c, o] = await Promise.all(["A", "B", "C", "O"].map((id) => position(h(id))));
    await shot("math-cylinder-track");
    await drag(h("B"), -27, 9);
    await wait(350);
    const after = (await get()).dsl;
    assert.notEqual(after, before);
    assert.equal(after.replace(/^@let: turn = .*$/m, "@let: turn = -42"), before);
    const [x, y] = await position(h("B"));
    await moved(h("O"), o, 0, 0);
    await moved(h("A"), a, b[0] - x, b[1] - y);
    await moved(h("C"), c, x - b[0], y - b[1]);
    await h("B").click({button: "right"});
    await page.getByRole("menuitem", {name: "밑면 반지름만", exact: true}).click();
    await wait(185);
    await direct.locator("[data-motion-track]").waitFor({state: "detached"});
    await drag(h("B"), -16, -4);
    await wait(350);
    const radial = (await get()).dsl;
    assert.notEqual(after, radial);
    assert.equal(radial.replace(/^@let: radius = .*$/m, "@let: radius = 3"), after);
  },
  async mathCorner({page, get, wait, drag, shot}) {
    await page.goto("http://figure.test/?figure=2026-JUN-math_geo-Q30-F01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("D").waitFor();
    const [a, b, c, d] = await Promise.all(["A", "B", "C", "D"].map((id) => position(h(id))));
    await drag(h("D"), -36, 24);
    await wait(340);
    await moved(h("D"), d, -36, 24);
    await moved(h("A"), a, 0, 24);
    await moved(h("C"), c, -36, 0);
    await moved(h("B"), b, 0, 0);
    const before = await get();
    await h("D").click({button: "right"});
    const base = page.getByRole("menuitem", {name: "너비만", exact: true});
    await base.waitFor();
    assert(Number(await base.locator(".mc-variable").textContent()) < 8);
    await wait(230);
    await shot("math-corner-inputs");
    await base.click();
    await wait(200);
    await drag(h("D"), -27, -14);
    await wait(280);
    await moved(h("D"), d, -63, 24);
    await moved(h("C"), c, -63, 0);
    await moved(h("B"), b, 0, 0);
    const sameExceptBase = (dsl) => dsl.replace(/^@let: base = .*$/m, "");
    assert.equal(sameExceptBase(before.dsl), sameExceptBase((await get()).dsl));
  },
  async mathLocalMotion({page, get, drag, shot, wait}) {
    const code = `@version: "1.1.0"
@frame: x=-5, y=-4, width=10, height=8
@printWidthMm: 65
O: FreePoint(0,0)
U: FreePoint(-3,0)
P: Point3D(O, x=2, y=1, z=1)
V: VectorOffset(U, ux=0, uy=1, offset=1.6)
D: Division(U, O, m=2, n=1, kind=external)
a: Segment(O -> P)
b: Segment(U -> V)
---annotations---
av: Annotation(V, visible=true, pointSize=3)
ap: Annotation(P, visible=true, pointSize=3)
ad: Annotation(D, visible=true, pointSize=3)`;
    await page
      .getByLabel("JSON 파일 열기")
      .setInputFiles({name: "입력점.dsl", mimeType: "text/plain", buffer: Buffer.from(code)});
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    const tool = (k) => direct.locator('[data-part="' + k + '"]');
    await h("P").waitFor();
    const p = await position(h("P"));
    await h("P").click();
    await tool("depth").waitFor();
    await shot("math-space-drivers");
    await drag(tool("depth"), 20, -20);
    await moved(h("P"), p, 20, -20);
    const next = await get();
    assert.match(next.dsl, /Point3D\(O, x=2, y=1\.\d+, z=1\)/);
    await h("V").click();
    await wait();
    await tool("direction").waitFor();
    const v = await position(h("V"));
    await drag(h("V"), 26, -30);
    await moved(h("V"), v, 0, -30);
    await shot("math-offset-drivers");
    await drag(tool("direction"), 45, 0);
    const after = await get();
    assert(!after.dsl.includes("ux=0, uy=1"));
    assert.match(after.dsl, /VectorOffset\(U, ux=/);
    const d = await position(h("D"));
    await drag(h("D"), -29, 17);
    await moved(h("D"), d, -29, 0);
    assert((await get()).dsl.includes("kind=external"));
  },
  async mathInvariant({page, drag, wait, get, shot}) {
    await page.goto("http://figure.test/?figure=2027-CSAT-math_common-Q14-F01");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("P").click();
    await direct.locator('[data-mid="P"][data-motion="linked"]').waitFor();
    const p = await position(h("P"));
    const q = await position(h("Q"));
    const original = (await get()).dsl;
    await h("R").click();
    await wait(360);
    await shot("math-invariant-drivers");
    await drag(h("R"), -8, -16);
    await wait(420);
    const dsl = (await get()).dsl;
    assert.notEqual(dsl, original);
    assert.equal(dsl.replace(/^@let: r = .*$/m, "@let: r = 1.5"), original);
    await moved(h("P"), p, 0, 0, 0.1);
    await moved(h("Q"), q, 0, 0, 0.1);
    for (const [id, vars, dx, dy] of [
      ["P", "px|py", 6, -4],
      ["Q", "qx|qy", -6, -4],
    ]) {
      const x = await position(h(id));
      const prior = (await get()).dsl;
      await h(id).click();
      await wait(240);
      await drag(h(id), dx, dy);
      await wait(460);
      await moved(h(id), x, dx, dy);
      const change = (await get()).dsl;
      const strip = (t) => t.replace(new RegExp("^@let: (" + vars + ") = .*$", "gm"), "");
      assert.notEqual(prior, change);
      assert.equal(strip(prior), strip(change));
    }
    await shot("math-logged-controls");
  },
  async mathFoot({page, drag, get, wait, shot}) {
    await page.goto("http://figure.test/?math=mathTriangle");
    const direct = page.locator(".mc-direct"),
      h = handles(direct);
    await h("H").waitFor();
    const [A, B, C, H] = await Promise.all(["A", "B", "C", "H"].map((id) => position(h(id))));
    await h("H").hover();
    await direct.locator('[data-motion-guide="H"]').waitFor();
    await drag(h("H"), 37, 17);
    await wait(220);
    await shot("math-constraint-foot");
    await moved(h("A"), A, 37, 0);
    await moved(h("H"), H, 37, 0);
    await moved(h("B"), B, 0, 0);
    await moved(h("C"), C, 0, 0);
    assert((await get()).dsl.includes("Projection(A onto B -> C)"));
    await page.keyboard.press("Control+z");
    await wait();
    await moved(h("H"), H, 0, 0);
  },
  async mathParents({page, drag, get, wait, shot}) {
    await page.goto("http://figure.test/?math=mathCentroid");
    const h = handles(page.locator(".mc-direct"));
    await h("M").waitFor();
    const [B, C, M] = await Promise.all(["B", "C", "M"].map((id) => position(h(id))));
    await drag(h("M"), -22, -19);
    await wait();
    await moved(h("M"), M, -22, -19);
    await moved(h("B"), B, -22, -19);
    await moved(h("C"), C, -22, -19);
    await h("M").click({button: "right"});
    await page.getByRole("menuitem", {name: "B만", exact: true}).waitFor();
    await wait(230);
    await shot("math-constraint-parents");
    await page.getByRole("menuitem", {name: "B만", exact: true}).click();
    const [x, y] = await position(h("M"));
    assert.equal(
      await page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.closest("[data-mid]")?.getAttribute("data-mid"),
        [x, y],
      ),
      "M",
    );
    await drag(h("M"), 19, -6);
    await wait();
    await moved(h("M"), M, -3, -25);
    await moved(h("B"), B, 16, -31);
    await moved(h("C"), C, -22, -19);
    assert((await get()).dsl.includes("MidPoint(B, C)"));
  },
  async mathParameterDrag({page, drag, get, wait, shot}) {
    await page.goto("http://figure.test/?figure=2028-SAMPLE-math_sample-Q17-F01");
    const h = handles(page.locator(".mc-direct"));
    await h("P").waitFor();
    const before = (await get()).dsl;
    await drag(h("P"), -12, 56);
    await wait(650);
    const after = (await get()).dsl;
    const input = (dsl) => dsl.replace(/^@let: a = .*$/m, "");
    assert.equal(input(after), input(before));
    const a = Number(after.match(/^@let: a = (.*)$/m)?.[1]);
    assert(a < 1.99 && a > 1.4, String(a));
    await h("P").hover();
    await wait(520);
    await shot("math-constraint-expression");
    await page.locator(".mc-inspector .mc-primary").click();
    const modal = page.locator(".ms-dialog");
    const P = handles(modal)("P");
    await P.waitFor();
    await wait(290);
    const p = await position(P);
    await drag(P, -12, 51);
    await wait(520);
    await shot("math-constraint-studio");
    assert((await position(P))[1] > p[1] + 18);
    await modal.getByRole("button", {name: "작도 실행 취소", exact: true}).click();
    await wait(350);
    await moved(P, p, 0, 0);
  },
};
