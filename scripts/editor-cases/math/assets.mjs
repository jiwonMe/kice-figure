import assert from "node:assert/strict";
import {handles} from "./points.mjs";
export default {
  async mathAssetLibrary({page, wait, shot, get, fresh, json}) {
    await fresh();
    await page.keyboard.press("i");
    const dialog = page.locator(".insert-dialog");
    await dialog.getByRole("button", {name: "수학 예제", exact: true}).click();
    const cards = dialog.locator('[data-asset^="math."]');
    assert.equal(await cards.count(), 48);
    const loaded = await cards.locator("img").evaluateAll(async (images) =>
      Promise.all(
        images.map(async (img) => {
          img.loading = "eager";
          await img.decode();
          return img.naturalWidth > 3 && img.naturalHeight > 3;
        }),
      ),
    );
    assert.equal(loaded.filter(Boolean).length, 48);
    await shot("math-assets-gallery");
    await dialog.getByRole("textbox").fill("CAL03");
    const card = dialog.locator('[data-asset="math.CAL-03"]');
    await card.waitFor();
    assert.equal(await card.getAttribute("aria-current"), "true");
    await page.keyboard.press("Enter");
    await dialog.waitFor({state: "hidden"});
    const direct = page.locator(".mc-direct");
    await handles(direct)("A").waitFor();
    await wait(280);
    const q = await json(),
      m = q.marks[0];
    assert.equal(m.type, "mathDiagram");
    assert(m.dsl.includes("Intersect("));
    const {width, height} = await direct.boundingBox();
    assert(
      m.x >= 0 &&
        m.y >= 0 &&
        m.x + m.width <= q.page.width + 1 &&
        m.y + (m.width * height) / width <= q.page.height + 1,
    );
    await shot("math-assets-tall");
    await page.keyboard.press("ControlOrMeta+z");
    await wait(260);
    assert.equal((await json()).marks?.length ?? 0, 0);
    await page.keyboard.press("i");
    await dialog.getByRole("textbox").fill("기출 재현");
    assert.equal(await cards.count(), 6);
    await dialog.locator('[data-asset="math.GE27"]').click();
    await wait(400);
    await direct.waitFor();
    assert.equal((await get()).type, "mathDiagram");
    await shot("math-assets-prism");
  },
};
