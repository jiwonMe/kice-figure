import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";

export default {
  async mathStudio({page, wait, shot, get, drag}) {
    const modal = page.locator(".ms-dialog");
    const paper = modal.locator(".mc-surface");
    const btn = (name) => modal.getByRole("button", {name, exact: true}).first();
    const part = (k, id) => modal.locator('[data-part="' + k + '"][data-mid="' + id + '"]');
    await page.getByRole("button", {name: "수학 작도", exact: true}).click();
    await paper.waitFor();
    const b = await paper.boundingBox();
    const at = (x, y) => page.mouse.click(b.x + x * b.width, b.y + y * b.height);
    await shot("math-studio-blank");
    await btn("삼각형").click();
    await at(0.41, 0.22);
    await at(0.2, 0.83);
    await at(0.79, 0.83);
    await part("point", "C").waitFor();
    await shot("math-studio-triangle");
    await btn("점 도구 더 보기").click();
    await modal.getByRole("menuitem", {name: /수선의 발/}).click();
    await part("point", "A").click();
    await at(0.52, 0.83);
    await part("point", "H").waitFor();
    const pos = async (id) => (await part("point", id).boundingBox()).x;
    const before = await pos("H");
    await drag(part("point", "A"), 34, 0);
    assert(Math.abs((await pos("H")) - before - 34) < 1.5);
    await part("label", "A").dblclick();
    await modal.locator(".mc-inline").fill("Z");
    await page.keyboard.press("Enter");
    await wait();
    await part("point", "B").click();
    await part("point", "C").click({modifiers: ["Shift"]});
    await part("point", "C").click({button: "right"});
    await shot("math-studio-tools");
    await btn("중점 만들기").click();
    await part("point", "M").waitFor();
    await btn("작도 실행 취소").click();
    await part("point", "M").waitFor({state: "hidden"});
    await btn("작도 다시 실행").click();
    await part("point", "M").waitFor();
    await btn("원문").click();
    const code = modal.getByLabel("KICEDraw 원문");
    const valid = await code.inputValue();
    assert(valid.includes("\\mathrm{Z}"));
    assert(valid.includes("H: Projection(A onto B -> C)"));
    await code.fill(valid + "\nwrong: Segment(A -> ABCDE)");
    await btn("원문 적용").click();
    await modal.getByRole("alert").waitFor();
    assert(await part("point", "H").isVisible());
    await btn("되돌리기").click();
    await btn("디자인").click();
    await shot("math-studio-drawn");
    await btn("도판에 넣기").click();
    await modal.waitFor({state: "hidden"});
    const created = await get();
    assert.equal(created.type, "mathDiagram");
    assert.equal(created.dsl, valid);
    const inline = page.locator(".mc-direct");
    await inline.locator('[data-mid="B"][data-part="label"]').dblclick();
    await inline.locator(".mc-inline").fill("Y");
    await page.keyboard.press("Enter");
    await wait();
    assert((await get()).dsl.includes("mathrm{Y}"));
    await drag(inline.locator('[data-mid="A"][data-part="point"]'), -18, 0);
    assert.notEqual(
      (await get()).dsl.split("A: FreePoint(")[1].split(")")[0],
      created.dsl.split("A: FreePoint(")[1].split(")")[0],
    );
    await shot("math-placed");
  },
  async mathFunctions({page, wait, shot, get}) {
    const modal = page.locator(".ms-dialog");
    const btn = (name) => modal.getByRole("button", {name, exact: true}).first();
    await page.getByRole("button", {name: "수학 작도", exact: true}).click();
    await btn("함수 그리기").click();
    await modal.getByLabel("함수식").fill("sin(x)");
    await modal.locator("form button[type=submit]").click();
    await modal.locator("[data-mid=f][data-part=body]").waitFor();
    await wait();
    await shot("math-function");
    await btn("예제").click();
    await modal.getByLabel("작도 예제 검색").fill("2028 19번");
    await modal.locator(".ms-list button").first().click();
    await modal.locator("[data-mid=omega]").waitFor();
    await btn("도판에 넣기").click();
    await modal.waitFor({state: "hidden"});
    assert((await get()).dsl.includes("RotatePoint(B about A"));
  },
  async mathFiles({page, wait, get, shot}) {
    const a = "examples/math/start/mathTriangle.kicedraw";
    const b = "examples/math/reproductions/GE27.kicedraw";
    const content = await readFile(b, "utf8");
    const tabs = page.locator(".document-tabs [role=tab]");
    await page.getByLabel("JSON 파일 열기").setInputFiles([a, b]);
    await tabs.filter({hasText: "GE27"}).waitFor();
    assert.deepEqual(await tabs.allTextContents(), ["mathTriangle", "GE27"]);
    const m = await get();
    assert.equal(m.type, "mathDiagram");
    assert.equal(m.width, 1181);
    assert.equal(m.dsl, content.trimEnd());
    assert((await page.locator(".drawing [data-layer='0'] path").count()) > 13);
    assert.equal(await page.locator(".drawing image").count(), 0);
    await shot("math-hexagon");
    await tabs.first().click();
    await wait();
    assert((await get()).dsl.includes("Projection(A onto B -> C)"));
    await page
      .getByLabel("JSON 파일 열기")
      .setInputFiles({name: "수학 연습.dsl", mimeType: "text/plain", buffer: Buffer.from(content)});
    await tabs.filter({hasText: "수학 연습"}).waitFor();
    await wait(1100);
    await page.reload();
    await tabs.filter({hasText: "수학 연습"}).waitFor();
    assert.equal((await get()).dsl, content.trimEnd());
    assert.equal(await tabs.count(), 3);
    await page.goto("http://figure.test/?math=C04");
    await tabs.filter({hasText: "C04"}).waitFor();
    const c = await get();
    assert(c.dsl.includes("open") && c.dsl.includes("closed"));
    assert.equal(c.width, 992);
  },
};
