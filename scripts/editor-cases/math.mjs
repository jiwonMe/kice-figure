import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";

export default {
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
