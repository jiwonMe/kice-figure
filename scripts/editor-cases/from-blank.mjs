import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

// Reproduce the originals from empty artboards. These exercises deliberately
// use only the same gestures, inputs and downloads available to the author.
async function board({page, wait, click, shot, h, drag}, id, width, height) {
  const button = (name) => page.getByRole("button", {name, exact: true});
  const tool = (key) => page.keyboard.press(key);
  const edit = page.getByRole("textbox", {name: "라벨 편집"});
  await click("기출 보며 그리기");
  await page.locator(".library .search input").fill(id);
  await page.locator(".results button").first().click();
  await button("겹치기").click();
  await wait();
  assert.equal(await page.locator(".drawing [data-layer]").count(), 0);
  const b = await page.locator(".drawing > svg").boundingBox();
  const z = b.width / width;
  assert(Math.abs(b.height - z * height) < 0.03);
  const numbers = async (name, v) => {
    const el = page.getByRole("spinbutton", {name, exact: true}).first();
    await el.fill(String(v));
    await el.press("Enter");
    await wait(75);
  };
  const color = async (name, v) => {
    const el = page.locator(".paint-field").getByLabel(name, {exact: true});
    await el.fill(v);
    await el.press("Enter");
  };
  const stroke = async (x, y, x2, y2) => {
    await page.keyboard.down("Control");
    await page.mouse.move(b.x + z * x, b.y + z * y);
    await page.mouse.down();
    await page.mouse.move(b.x + z * x2, b.y + z * y2, {steps: 5});
    await page.mouse.up();
    await page.keyboard.up("Control");
    await wait(120);
  };
  const clickAt = async (x, y) => {
    await page.keyboard.down("Control");
    await page.mouse.click(b.x + z * x, b.y + z * y);
    await page.keyboard.up("Control");
  };
  const enter = async (text) => {
    await edit.fill(text);
    await edit.press("Enter");
    await wait(155);
  };
  const write = async (x, y, text, fs) => {
    await tool("t");
    if (fs) await numbers("글자 크기", fs);
    await clickAt(x, y);
    await enter(text);
  };
  const dimension = async (x, y, x2, y2, base, dx, dy, text) => {
    await tool("d");
    await stroke(x, y, x2, y2);
    await numbers("치수선 위치", base);
    await wait(100);
    await drag(h("보조선 1 표기", ".part-outline"), dx * z, dy * z);
    const label = page.locator(".drawing text[data-label-index]").last();
    const pos = await label.boundingBox();
    await page.mouse.dblclick(pos.x + pos.width / 2, pos.y + pos.height / 2);
    await enter(text);
    await numbers("화살촉 크기", 10.8);
    await numbers("연장 길이", 4.5);
  };
  async function finish() {
    await shot(id + "-tracing");
    await tool("Shift+r");
    await page.locator(".board-label").click();
    await page.mouse.move(15, 10);
    await wait();
    await shot(id + "-drawn");
    const save = async (pattern, ext) => {
      await button("내보내기").click();
      const pending = page.waitForEvent("download");
      await page.getByRole("menuitem", {name: pattern}).click();
      const file = await pending;
      const name = "test-results/science-editor/" + id + ext;
      await file.saveAs(name);
      const contents = await readFile(name, "utf8");
      assert.doesNotMatch(contents, /<image\b|\/library\/|data:image|trace-image|data-label-index/);
      return contents;
    };
    const doc = JSON.parse(await save(/^Figure JSON/, ".figure.json"));
    const svg = await save(/^SVG/, ".svg");
    assert.match(svg, new RegExp('viewBox="0 0 ' + width + " " + height + '"'));
    assert.deepEqual(doc.page, {width, height});
    assert(!doc.marks.some((m) => m.type === "image"));
    return doc.marks;
  }
  return {stroke, numbers, color, write, tool, clickAt, dimension, finish, button};
}
export default {
  async equilibrium(ctx) {
    const {tool, numbers, color, clickAt, stroke, dimension, write, finish} = await board(
      ctx,
      "2024-CSAT-physics2-Q19-F01",
      441,
      378,
    );
    await tool("p");
    await color("선 색상", "000000");
    await numbers("선 굵기", 1.45);
    for (const [left, right, top] of [
      [36.8, 389, 10],
      [48.6, 377, 22.2],
    ]) {
      for (const [x, y] of [
        [left, 296.8],
        [left, top],
        [right, top],
        [right, 296.8],
      ])
        await clickAt(x, y);
      assert.equal(await ctx.page.locator(".pen-preview circle").count(), 4);
      await tool("Enter");
      await ctx.wait(160);
      if (top === 10) await tool("p");
    }
    await tool("r");
    await color("채움 색", "E5E5E5");
    await numbers("선 굵기", 1.3);
    await stroke(144.5, 92, 279.7, 227.5);
    for (const p of [
      [11.5, 296.8, 414.5, 296.8],
      [48.6, 92, 144.5, 92],
      [178.8, 22.2, 178.8, 92],
      [279.7, 126.3, 377, 126.3],
    ]) {
      await tool("l");
      await stroke(...p);
    }
    for (const pts of [
      [
        [178.8, 83.5],
        [187.4, 83.5],
        [187.4, 92],
      ],
      [
        [135.9, 92],
        [135.9, 100.8],
        [144.5, 100.8],
      ],
      [
        [279.7, 117.9],
        [288.1, 117.9],
        [288.1, 126.3],
      ],
    ]) {
      await tool("p");
      await numbers("선 굵기", 0.95);
      for (const p of pts) await clickAt(...p);
      await tool("Enter");
      await ctx.wait(160);
    }
    await write(185.1, 60.2, "a", 28);
    await write(90, 83.8, "b");
    await write(323, 119.4, "c");
    await tool("d");
    await numbers("선 굵기", 0.85);
    await numbers("글자 크기", 26);
    await tool("v");
    await dimension(144.5, 92, 144.5, 227.5, -12.5, -18, 0, "4*l*");
    await dimension(279.7, 126.3, 279.7, 227.5, 8.5, 18, -4, "3*l*");
    await dimension(144.5, 227.5, 279.7, 227.5, 8.1, 0, 16, "4*l*");
    await dimension(144.5, 92, 178.8, 92, -8.5, 0, -20, "*l*");
    await write(312.3, 322.2, "수평면", 24);
    await write(187.3, 360.4, "(가)", 30);
    const marks = await finish();
    assert.equal(marks.length, 19);
    assert.equal(marks.filter((m) => m.type === "contourDrawing").length, 5);
    assert.deepEqual(
      marks.filter((m) => m.type === "drawingGuide").map((m) => m.guides[0].label),
      ["4*l*", "3*l*", "4*l*", "*l*"],
    );
  },
};
