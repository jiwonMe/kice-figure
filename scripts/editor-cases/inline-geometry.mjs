import assert from "node:assert/strict";
import {PNG} from "pngjs";
import {loadBoard, primitive} from "./edit-motion.mjs";

// WebKit can report the origin of an SVG text wrapper instead of the ink
// inside a transformed tspan. Project the glyph box to the viewport.
export function textPoint(line) {
  return line.evaluate(t => {
    const r = t.getBBox();
    const p = new DOMPoint(r.x + r.width / 2, r.y + r.height / 2).matrixTransform(t.getScreenCTM());
    return [p.x, p.y];
  });
}

function sameInk(before, after, message) {
  assert.equal(before.width, after.width);
  assert.equal(before.height, after.height);
  let ink = 0, diff = 0;
  for (let i = 0; i < before.data.length; i += 4) {
    ink += 255 - before.data[i];
    diff += Math.abs(before.data[i] - after.data[i]);
  }
  assert(ink > 255 * 20, message + " has no visible glyphs");
  // Allow a small amount of raster rounding, but fail on displaced baselines,
  // wrong font routing or height, even if the outer bounds happen to agree.
  assert(diff / ink < 0.045, message + " ink difference " + diff / ink);
}

export async function inlineGeometry({page}) {
  const text = props => primitive("text", {x: 300, fontSize: 24, baseline: "middle", align: "center", ...props});
  const board = await loadBoard(page, [
    text({y: 40, x: 410, align: "right", text: "기온 12.5℃ ABC"}),
    {...primitive("group", {x: 173, y: 92, opacity: 0.65}), marks: [text({x: 0, y: 0, lineHeight: 32, align: "left", text: "한 줄"})]},
    text({y: 199, angle: -21, text: "서울시"}),
    text({y: 260, fontSize: 7, text: "작은 글씨"}),
    {type: "flowDiagram", x: 300, y: 335, nodes: [
      {id: "A", x: 0, y: 0, shape: "text", width: 235, height: 92, label: {text: "실험\n시작하기", fontSize: 22}},
    ]},
    {type: "verticalText", x: 84, y: 170, text: "가나 다", fontSize: 17, lineHeight: 22, wordGap: 7},
  ]);
  // Keep the real drawing, editing glyphs and zoom. Hide only editing chrome.
  await page.addStyleTag({content: `
    .inline-tip, .text-tools, .gizmo { visibility: hidden !important }
    .inline-field textarea { outline: none !important; caret-color: transparent !important }
    /* WebKit can paint the previous selection for one frame after collapse. */
    .inline-field textarea::selection { background-color: transparent !important }
  `});
  const edit = page.getByRole("textbox", {name: "라벨 편집", exact: true});
  const cases = [
    [0, 14, 65, "기온 11.1℃ Test"],
    [1, 70, 148, "여러 줄\n둘째 줄"],
    [2, 158, 237, "구름속", 205, 390],
    [3, 246, 274, "작은 나라"],
    [4, 285, 385, "조건\n비교하기"],
    [5, 148, 238, "강 수량", 55, 114],
  ];
  for (const [id, top, bottom, next, left = 15, right = 585] of cases) {
    const layer = page.locator(`.drawing [data-layer="${id}"]`);
    const line = layer.locator("text").first();
    const capture = async () => {
      await page.evaluate(() => document.fonts.ready);
      return PNG.sync.read(await page.screenshot({caret: "hide", animations: "disabled", clip: {
        x: Math.round(board.x + board.width * left / 600), width: Math.round(board.width * (right - left) / 600),
        y: Math.round(board.y + board.height * top / 400), height: Math.round(board.height * (bottom - top) / 400),
      }}));
    };
    await page.mouse.click(board.x + 7, board.y + 8);
    const before = await capture();
    await page.mouse.dblclick(...await textPoint(line));
    await edit.evaluate(el => el.setSelectionRange(el.value.length, el.value.length));
    sameInk(before, await capture(), "enter " + id);
    if (id === 0) {
      const boundary = await line.evaluate(t => {
        const p = t.getStartPositionOfChar(2);
        p.y -= 6;
        const point = p.matrixTransform(t.getScreenCTM());
        return [point.x, point.y];
      });
      await page.mouse.click(...boundary);
      assert.equal(await edit.evaluate(el => el.selectionStart), 2);
    }
    await edit.fill(next);
    if (id === 4) await edit.press("Control+Alt+l");
    const editing = await capture();
    await edit.press("Enter");
    await edit.waitFor({state: "hidden"});
    const first = id === 5 ? next[0] : next.split("\n")[0];
    await layer.locator("text").filter({hasText: first}).first().waitFor({state: "attached"});
    await page.mouse.click(board.x + 7, board.y + 8);
    sameInk(editing, await capture(), "commit " + id);
  }
  // Fit-to-window can change underneath a focused, partially selected label.
  const right = page.locator('.drawing [data-layer="0"] text').first();
  await page.mouse.dblclick(...await textPoint(right));
  await edit.evaluate(el => el.setSelectionRange(1, 4));
  await page.setViewportSize({width: 1220, height: 850});
  await page.waitForFunction(oldWidth => {
    const t = document.querySelector('.drawing [data-layer="0"] text');
    const r = document.querySelector(".inline-field textarea").getBoundingClientRect();
    const m = t.getScreenCTM(), b = t.getBBox();
    return Math.abs(t.ownerSVGElement.getBoundingClientRect().width - oldWidth) > 10 &&
      Math.abs(r.right - m.e) < 1 && Math.abs((r.top + r.bottom) / 2 - m.f - (b.y + b.height / 2) * m.d) < 1;
  }, board.width);
  assert.deepEqual(await edit.evaluate(el => [el.selectionStart, el.selectionEnd]), [1, 4]);
  await edit.press("Escape");
}
