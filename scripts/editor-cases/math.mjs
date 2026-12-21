import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {gzipSync} from "node:zlib";

export default {
  async mathKicedrawLink({page, get}) {
    const open = async (dsl) => {
      const hash = "#kicedraw=v1." + gzipSync(dsl).toString("base64url");
      await page.goto("http://figure.test/editor?new" + hash);
      await page.locator(".mc-direct [data-part=axisLabel]").first().waitFor();
      await page.waitForURL("http://figure.test/editor");
      return get();
    };
    const source = '# @code: CAL-03\n@printWidthMm: 78\n@axes: xMin=-3, xMax=4, yMin=-5, yMax=4\n' +
      '# 새 조건\n@let: rightRoot = 2.4\nf: Function("(x+1)*(x-${rightRoot})", xMin=-2, xMax=3)';
    const mark = await open(source);
    assert.equal(mark.dsl, source);
    assert.equal(mark.width, Math.round(78 * 300 / 25.4));
    const fallback = await open(source + '\n---annotations---\nt: Text(x=0, y=1, text="$k_{97343}$", isLatex=true)');
    assert.match(fallback.dsl, /@mathRenderer: "mathjax"/);
    assert.match(fallback.dsl, /rightRoot = 2.4/);
  },
  async mathAxes({page, wait, drag, get, shot}) {
    await page.goto("http://figure.test/?math=mathAxes");
    const part = (id, k) => page.locator('.mc-direct [data-part="' + k + '"][data-mid="' + id + '"]');
    const sheet = async () => (await get()).dsl;
    await part("xLabel", "axisLabel").waitFor();
    const saved = page.waitForEvent("download");
    await page.locator(".mc-inspector").getByRole("button", {name: "SVG", exact: true}).click();
    const svg = await readFile(await (await saved).path(), "utf8");
    assert.doesNotMatch(svg, /<text\b/);
    assert.equal(svg.match(/data-math-renderer="upmath"/g)?.length, 3);
    const xTip = await part("xMax", "axisEnd").boundingBox();
    const yTip = await part("yMax", "axisEnd").boundingBox();
    const xName = await part("xLabel", "axisLabel").boundingBox();
    const yName = await part("yLabel", "axisLabel").boundingBox();
    assert(xName.y > xTip.y + xTip.height / 2 && xName.x + xName.width < xTip.x + xTip.width);
    assert(yName.x + yName.width < yTip.x + yTip.width / 2 && yName.y > yTip.y);
    await shot("math-axis-outlines");
    await part("xLabel", "axisLabel").dblclick();
    const input = page.locator(".mc-inline");
    await input.fill("t");
    await input.press("Enter");
    await wait(250);
    assert((await sheet()).includes('xLabel="t"'));
    const end = part("xMax", "axisEnd");
    const x = async () => (await end.boundingBox()).x;
    const before = await x();
    await drag(end, -50, 0);
    assert(Math.abs((await x()) - before + 50) < 1);
    const y = part("yLabel", "axisLabel");
    await drag(y, 14, 17);
    assert((await sheet()).includes('yLabel=""'));
    await part("axis_yLabel", "label").waitFor();
    await part("originLabel", "axisLabel").dblclick();
    await input.fill("Q");
    await input.press("Escape");
    await wait();
    assert(!(await sheet()).includes('originLabel="Q"'));
    await shot("math-axis-controls");
    await page.locator(".mc-inspector .mc-primary").click();
    const modal = page.locator(".ms-dialog");
    const label = modal.locator('[data-part="axisLabel"][data-mid="xLabel"]');
    await label.dblclick();
    await modal.locator(".mc-inline").fill("$t_1$");
    await page.keyboard.press("Enter");
    await modal.locator('[data-mid="axis_xLabel"][data-part="label"]').waitFor();
    await modal.getByRole("button", {name: "적용", exact: true}).click();
    await modal.waitFor({state: "hidden"});
    assert((await sheet()).includes('text="$t_1$"'));
    await page.keyboard.press("Control+z");
    await wait();
    assert((await sheet()).includes('xLabel="t"'));
  },
  async mathPhone({page, wait, shot}) {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto("http://figure.test/?figure=2028-SAMPLE-math_sample-Q17-F01");
    const shell = page.locator(".ms-dialog");
    const primary = page.locator(".mc-inspector .mc-primary");
    if (!(await primary.isVisible())) await page.getByRole("button", {name: "속성 패널", exact: true}).click();
    await primary.click();
    await shell.waitFor();
    const quick = shell.getByRole("toolbar", {name: "작도 바로 조절"});
    await quick.waitFor();
    await wait(420);
    const b = await shell.boundingBox(),
      bar = await quick.boundingBox(),
      paper = await shell.locator(".mc-surface").boundingBox();
    assert(bar.x >= b.x - 1 && bar.x + bar.width <= b.x + b.width + 1 && bar.y + bar.height < b.y + b.height);
    assert(paper.y + paper.height < bar.y);
    await shot("math-quick-phone");
    await shell.getByRole("button", {name: "뒤 속성", exact: true}).click();
    await wait(380);
    assert(await shell.locator(".ms-dials-track").evaluate((el) => el.scrollLeft > 0));
  },
  async mathHandles({page, wait, drag, shot, get}) {
    await page.goto("http://figure.test/?math=mathTriangle");
    const direct = page.locator(".mc-direct");
    const part = (id, k, area = direct) => area.locator('[data-mid="' + id + '"][data-part="' + k + '"]');
    const mark = async () => (await get()).dsl;
    await part("A", "point").click();
    await part("A", "labelSize").waitFor();
    await shot("math-point-tools");
    const before = await mark();
    const label = part("A", "labelSize");
    const p = await part("A", "label").boundingBox(),
      tip = await label.boundingBox();
    const sign = tip.x > p.x ? 1 : -1;
    await drag(label, 18 * sign, -14 * sign);
    assert.notEqual(await mark(), before);
    assert.match(await mark(), /labelSize=/);
    await part("A", "pointSize").dblclick();
    await wait();
    assert((await mark()).includes("pointSize=3"));
    await page.keyboard.down("Control");
    const path = part("AB", "body");
    await path.waitFor();
    const pos = await path.evaluate((el) => {
      const p = el.getPointAtLength(el.getTotalLength() * 0.45).matrixTransform(el.getScreenCTM());
      return [p.x, p.y];
    });
    await page.mouse.click(...pos);
    await page.keyboard.up("Control");
    await part("AB", "lineWidth").waitFor();
    await drag(part("AB", "lineWidth"), 0, -17);
    assert.match(await mark(), /Annotation\(AB, .*lineWidth=/);
    await part("AB", "lineWidth").dblclick();
    await wait();
    assert.match(await mark(), /Annotation\(AB, .*lineDash=/);
    await shot("math-line-tools");
    await page.locator(".mc-inspector .mc-primary").click();
    const modal = page.locator(".ms-dialog");
    await part("B", "point", modal).click();
    await part("C", "point", modal).click({modifiers: ["Shift"]});
    const quick = modal.getByRole("toolbar", {name: "작도 바로 조절"});
    await quick.waitFor();
    const chip = quick.locator('.numeric-field[data-chip="점 크기"] .num-handle');
    await drag(chip, 25, 0);
    await shot("math-pair-tools");
    await modal.getByRole("button", {name: "적용", exact: true}).click();
    await modal.waitFor({state: "hidden"});
    assert.match(await mark(), /Annotation\(B, .*pointSize=2.5/);
    assert.match(await mark(), /Annotation\(C, .*pointSize=2.5/);
    assert((await mark()).includes("Projection(A onto B -> C)"));
  },
  async mathInputs({page, wait, drag, get, shot}) {
    await page.goto("http://figure.test/?figure=2028-SAMPLE-math_sample-Q17-F01");
    const a = page.locator(".right").getByRole("spinbutton", {name: "변수 a", exact: true});
    await a.waitFor();
    await page.locator(".mc-inspector .mc-primary").click();
    const modal = page.locator(".ms-dialog");
    const quick = modal.getByRole("toolbar", {name: "작도 바로 조절"});
    const marker = modal.locator('[data-mid="P"][data-part="point"]');
    const x = async () => (await marker.boundingBox()).x;
    await wait(350);
    const before = await x();
    await page.keyboard.down("Shift");
    await drag(quick.locator('.numeric-field[data-chip="a"] .num-handle'), -20, 0);
    await page.keyboard.up("Shift");
    await wait(400);
    assert((await x()) < before - 4);
    await shot("math-exam-parameter");
    await modal.getByRole("button", {name: "작도 실행 취소", exact: true}).click();
    await wait();
    assert(Math.abs((await x()) - before) < 1);
    await modal.getByRole("button", {name: "작도 다시 실행", exact: true}).click();
    await wait();
    await modal.getByRole("button", {name: "적용", exact: true}).click();
    await modal.waitFor({state: "hidden"});
    assert((await get()).dsl.includes("@let: a = 1.8"));
    assert.equal(await a.inputValue(), "1.8");
  },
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
    const origin = modal.locator('[data-mid="originLabel"][data-part="axisLabel"]');
    await origin.waitFor();
    const vertical = await modal.locator('[data-mid="yMax"][data-part="axisEnd"]').boundingBox();
    assert((await origin.boundingBox()).x > vertical.x + vertical.width / 2);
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
