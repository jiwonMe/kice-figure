import assert from "node:assert/strict";

export default {
  async presenter({page, insert, wait, h, shot, get, drag, tap}) {
    await insert("인물 삽화");
    const b = (name) => page.getByRole("button", {name, exact: true});
    const finger = h("손끝 위치");
    await finger.waitFor();
    assert.equal(await page.locator(".portrait-list button").count(), 9);
    await shot("presenter-start");
    const first = await get();
    assert.equal(first.type, "examPresenter");
    await drag(finger, 26, -16);
    const after = await get();
    assert.ok(after.x > first.x && after.y < first.y);
    assert.equal(after.height, first.height);
    await b("손끝 고정").click();
    const point = await finger.boundingBox();
    await b("안경을 쓴 발표자").click();
    await wait();
    const pinned = await finger.boundingBox();
    assert.ok(Math.abs(point.x - pinned.x) < 1 && Math.abs(point.y - pinned.y) < 1);
    assert.equal((await get()).pose, "seminar");
    await b("원본 크기").click();
    await wait();
    assert.equal((await get()).height, 203);
    await b("선화").click();
    await wait();
    assert.equal((await get()).shading, 0);
    await b("원본 명암").click();
    await wait();
    const [svgFile] = await Promise.all([page.waitForEvent("download"), b("SVG 저장").click()]);
    const text = Buffer.concat(await (await svgFile.createReadStream()).toArray()).toString();
    assert.match(text, /<path[^>]+d="M/);
    assert.doesNotMatch(text, /<image\b|data:image|base64/);
    assert.ok(svgFile.suggestedFilename().endsWith(".svg"));
    await shot("presenter-vector");

    await b("손끝 고정").click();
    await tap(h("인물 좌우 반전"));
    assert.equal((await get()).facing, "right");
    await drag(h("인물 비율 조절"), 0, -19);
    assert.ok((await get()).height > 203);
    await b("단발머리 학생").click();
    await wait();
    assert.equal(await finger.count(), 0);
    assert.equal((await get()).pose, "pupilC");
    await shot("presenter-students");
    await page.keyboard.press("ControlOrMeta+z");
    await wait();
    assert.equal((await get()).pose, "seminar");
  },
};
