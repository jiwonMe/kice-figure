import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const people = JSON.parse(readFileSync(new URL("../../src/diagrams/presenter/originals.json", import.meta.url)));

export default {
  async portraitGallery({page, insert, wait, h, shot, get}) {
    const packs = new Set();
    page.on("request", (request) => {
      const key = request.url().match(/assets\/(teaching|class|speech|talkers|studio|life|east|west)-\d+/)?.[0];
      if (key) packs.add(key);
    });
    assert.equal(packs.size, 0);
    await insert("인물 삽화");
    const b = (name) => page.getByRole("button", {name, exact: true});
    await h("손끝 위치").waitFor();
    const q = page.getByRole("searchbox", {name: "인물 검색", exact: true});
    await q.fill("2023 수능 사문 16번");
    const tile = page.locator(".portrait-list button");
    assert.equal(await tile.count(), 1);
    await tile.first().locator("img").waitFor();
    await q.press("Enter");
    await wait();
    assert.equal((await get()).pose, "athlete");
    await b("인물 즐겨찾기").click();
    await b("인물 검색 지우기").click();
    await b("즐겨찾기 1").click();
    assert.equal(await tile.count(), 1);
    assert.equal(await tile.first().getAttribute("data-portrait"), "athlete");
    await b("즐겨찾기 1").click();
    await b("인물 목록 크게 보기").click();
    const modal = page.locator(".portrait-dialog");
    await modal.waitFor();
    await modal.getByRole("button", {name: "학생", exact: true}).click();
    await modal.getByRole("searchbox").fill("교복");
    const students = modal.locator(".portrait-list button");
    assert.ok((await students.count()) > 10);
    await modal.getByRole("searchbox").press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    assert.equal(await students.nth(1).evaluate((el) => el === document.activeElement), true);
    await page.keyboard.press("Enter");
    const next = await students.nth(1).getAttribute("data-portrait");
    await modal.locator("aside .portrait-preview img").waitFor();
    await wait();
    await shot("portrait-gallery");
    await modal.getByRole("button", {name: "이 인물로 변경", exact: true}).click();
    await wait();
    assert.equal((await get()).pose, next);
    await page.keyboard.press("ControlOrMeta+z");
    await wait();
    assert.equal((await get()).pose, "athlete");
    await b("인물 목록 크게 보기").click();
    await modal.getByRole("button", {name: "전체", exact: true}).click();
    await modal.getByRole("searchbox").fill("한복");
    await modal.locator("[data-portrait=hanbok]").dblclick();
    await wait();
    assert.equal((await get()).pose, "hanbok");
    await shot("portrait-hanbok");
    assert.ok(
      packs.size > 0 && packs.size < new Set(Object.values(people).map((p) => p.pack)).size,
      "load only the visible packs",
    );
  },
  async presenter({page, insert, wait, h, shot, get, drag, tap}) {
    await insert("인물 삽화");
    const b = (name) => page.getByRole("button", {name, exact: true});
    const finger = h("손끝 위치");
    await finger.waitFor();
    assert.equal(await page.locator(".portrait-list button").count(), Object.keys(people).length);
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
