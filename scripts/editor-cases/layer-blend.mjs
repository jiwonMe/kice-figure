import assert from "node:assert/strict";
import {readChoices, selectChoice} from "./select.mjs";

export default {
  async layerBlend({page, attr, click, json, wait}) {
    const tile = (x, fill) => ({type: "rect", encode: {update: {
      x: {value: x}, y: {value: 30}, width: {value: 140}, height: {value: 100}, fill: {value: fill},
    }}});
    const doc = {figureVersion: 1, page: {width: 300, height: 180},
      marks: [tile(20, "#808080"), tile(100, "#4080fe")]};
    await attr("JSON 편집").click();
    await page.locator("textarea.code").fill(JSON.stringify(doc));
    await click("적용");
    const row = (id) => page.locator('.layer[data-layer-id="' + id + '"] .name');
    const layer = (id) => page.locator('.drawing [data-layer="' + id + '"]');
    const blend = page.getByRole("combobox", {name: "혼합 모드", exact: true});
    await row(1).click();
    await wait();
    const entries = await readChoices(blend);
    assert.equal(entries.length, 16);
    assert.equal(entries.find(item => item.selected)?.value, "normal");
    await selectChoice(blend, "multiply");
    await layer(1).and(page.locator('[style*="multiply"]')).waitFor();
    assert.equal(await layer(1).evaluate(el => getComputedStyle(el).mixBlendMode), "multiply");
    assert.equal((await json()).marks[1].blendMode, "multiply");
    await row(1).click();
    await row(0).click({modifiers:["Shift"]});
    await wait();
    assert.match(await blend.innerText(), /여러 값/);
    await selectChoice(blend, "screen");
    await wait();
    assert.deepEqual((await json()).marks.map(mark => mark.blendMode), ["screen","screen"]);
    await page.keyboard.press("ControlOrMeta+z");
    await wait();
    assert.deepEqual((await json()).marks.map(mark => mark.blendMode), [undefined,"multiply"]);
    await row(1).click();
    await wait();
    await selectChoice(blend, "normal");
    await wait();
    assert.equal(await layer(1).evaluate(el => getComputedStyle(el).mixBlendMode), "normal");
  },
};
