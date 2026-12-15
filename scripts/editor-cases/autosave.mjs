import assert from "node:assert/strict";
const files = (page) => page.getByRole("tablist", {name: "작업 파일"}).getByRole("tab");
const active = (page) => page.getByRole("tablist", {name: "작업 파일"}).getByRole("tab", {selected: true});
const button = (page, name) => page.getByRole("button", {name, exact: true});
const saved = async (page) => page.locator(".document-state[data-state=saved]").waitFor();
const rename = async (page, title) => {
  await active(page).dblclick();
  const box = page.getByRole("textbox", {name: "탭 이름"});
  await box.fill(title);
  await box.press("Enter");
  await page.locator(".file-tab.active[data-status=saved]").filter({hasText: title}).waitFor();
};
const ready = async (page) => page.locator(".insert-trigger").waitFor();
const reload = async (page) => {
  await page.reload();
  await ready(page);
};
const info = async (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem("kice-figure.workspace.v1")));
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);
export default {
  async autoMissing({page, insert, wait, json}) {
    await insert("수직선과 구간");
    await rename(page, "열 수 있는 문서");
    await button(page, "새 탭").click();
    await insert("자료표");
    await rename(page, "삭제된 문서");
    const {files: opened} = await info(page);
    assert.equal(opened.length, 2);
    await page.evaluate(async (id) => {
      const db = await new Promise((resolve) => {
        const req = indexedDB.open("kice-figure-drafts");
        req.onsuccess = () => resolve(req.result);
      });
      const tx = db.transaction(["recents", "figures"], "readwrite");
      tx.objectStore("recents").delete(id);
      tx.objectStore("figures").delete(id);
      await new Promise((res) => (tx.oncomplete = res));
      db.close();
    }, opened[1].draft);
    await reload(page);
    await page.getByRole("alert").filter({hasText: "1개를 복원할 수 없습니다"}).waitFor();
    await button(page, "오류 닫기").click();
    assert.deepEqual(await files(page).allTextContents(), ["열 수 있는 문서"]);
    assert.equal((await json()).marks[0].type, "numberLine");
    await reload(page);
    await wait(220);
    assert.equal(await page.getByRole("alert").count(), 0);
    assert.equal((await json()).marks[0].type, "numberLine");
  },
  async autoWindows({page, wait, json, shot}) {
    const input = page.getByLabel("JSON 파일 열기");
    await input.setInputFiles(
      ["첫째", "둘째"].map((title, i) => ({
        name: title + ".figure.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify({figureVersion: 1, page: {width: 400 + i * 100, height: 200}, marks: []})),
      })),
    );
    await files(page).nth(1).waitFor();
    await page.locator(".file-tab[data-status=saved]").nth(1).waitFor();
    await files(page).first().click();
    const copy = page.context().newPage();
    const other = await copy;
    try {
      other.setDefaultTimeout(8000);
      await other.goto(page.url());
      await ready(other);
      assert.deepEqual(await files(other).allTextContents(), ["첫째", "둘째"]);
      assert.equal(await active(other).textContent(), "첫째");
      await files(other).last().click();
      await button(other, "새 탭").click();
      await files(other).nth(2).waitFor();
      await files(other).nth(1).click();
      await wait(180);
      await reload(page);
      assert.equal(await files(page).count(), 2);
      assert.equal(await active(page).textContent(), "첫째");
      assert.equal((await json()).page.width, 400);
      await reload(other);
      assert.equal(await files(other).count(), 3);
      assert.equal(await active(other).textContent(), "둘째");
      await active(page).click({button: "middle"});
      await files(page).nth(1).waitFor({state: "hidden"});
      await reload(page);
      assert.equal(await files(page).count(), 1);
      assert.equal((await json()).page.width, 500);
      await active(page).click({button: "middle"});
      await page.getByText("새 아트보드", {exact: true}).first().waitFor();
      await reload(page);
      assert.equal((await json()).page.width, 660);
      await shot("autosave-blank");
    } finally {
      await other.close();
    }
  },
  async autoOriginal({page, insert, shot, wait, json}) {
    const add = async () => {
      await page.keyboard.press("Shift+r");
      await page
        .locator(".library input[type=file]")
        .setInputFiles({name: "참조.png", mimeType: "image/png", buffer: png});
      await page.locator(".reference-image img").waitFor();
    };
    const keep = button(page, "원본 이미지도 브라우저에 저장");
    await insert("수직선과 구간");
    await saved(page);
    const original = await json();
    await add();
    assert.equal(await keep.getAttribute("aria-pressed"), "false");
    await reload(page);
    assert.equal(await page.locator(".reference-tools").count(), 0);
    await add();
    await keep.click();
    await button(page, "겹치기").click();
    await page.getByLabel("원본 불투명도", {exact: true}).press("ArrowRight");
    await wait(280);
    await saved(page);
    await shot("autosave-reference");
    const old = await page.locator(".trace-image").getAttribute("src");
    await reload(page);
    const trace = page.locator(".trace-image");
    await trace.waitFor();
    assert.notEqual(await trace.getAttribute("src"), old);
    assert.ok(await trace.evaluate((im) => im.naturalWidth > 0));
    assert.equal(await keep.getAttribute("aria-pressed"), "true");
    assert.equal(await page.getByLabel("원본 불투명도", {exact: true}).getAttribute("aria-valuenow"), "31");
    assert.deepEqual(await json(), original);
    await keep.click();
    await wait(220);
    await saved(page);
    await reload(page);
    assert.equal(await page.locator(".reference-tools").count(), 0);
    assert.deepEqual(await json(), original);
  },
  async autoWorkspace({page, json, insert, wait, shot}) {
    const tabs = files(page);
    await insert("자료표");
    await rename(page, "첫 작업");
    await page.locator(".layer .visibility").first().click({force: true});
    await wait(240);
    await saved(page);
    const first = await json();
    await button(page, "새 탭").click();
    await insert("포물선과 운동 경로");
    await insert("수직선과 구간");
    await saved(page);
    await rename(page, "둘째");
    await page.keyboard.press("Control+a");
    await wait();
    const picked = await page.locator(".layer.picked").count();
    assert.equal(picked, 2);
    const second = await json();
    await page.keyboard.press("Equal");
    await page.keyboard.press("Shift+u");
    await wait(230);
    const top = await button(page, "위쪽 눈금자").boundingBox();
    const board = await page.locator(".drawing>svg").boundingBox();
    await page.mouse.move(top.x + 90, top.y + 10);
    await page.mouse.down();
    await page.mouse.move(board.x + board.width * 0.4, board.y + board.height * 0.35, {steps: 5});
    await page.mouse.up();
    await page.locator("button.manual-guide").waitFor();
    const zoom = await page.locator(".zoom").innerText();
    await button(page, "새 탭").click();
    await tabs.nth(2).waitFor();
    await tabs.nth(1).click();
    await wait();
    const previous = await tabs.allTextContents();
    assert.equal((await info(page)).active, 1);
    await reload(page);
    assert.deepEqual(await tabs.allTextContents(), previous);
    assert.equal(await active(page).textContent(), "둘째");
    await shot("autosave-restore");
    assert.equal(await page.locator(".zoom").innerText(), zoom);
    assert.equal(await page.locator("button.manual-guide").count(), 1);
    assert.equal(await page.locator(".layer.picked").count(), picked);
    assert.deepEqual(await json(), second);
    await tabs.first().click();
    assert.deepEqual(await json(), first);
    assert.equal(await page.locator(".layer .visibility.off").count(), 1);
    await button(page, "자동 저장 상태").click();
    await wait(230);
    await shot("autosave-menu");
    const prefer = page.getByRole("menuitemcheckbox", {name: "시작할 때 이전 탭 복원"});
    assert.equal(await prefer.getAttribute("aria-checked"), "true");
    await prefer.click();
    await reload(page);
    assert.equal(await tabs.count(), 1);
    assert.equal((await json()).marks.length, 0);
    await button(page, "자동 저장 상태").click();
    await page.getByRole("menuitem", {name: "최근 문서 열기"}).click();
    await page.locator(".recent-dialog .draft-list[aria-busy=false]").waitFor();
    assert.equal(await page.locator(".draft-row").count(), 2);
    await button(page, "열기 · 첫 작업").click();
    await saved(page);
    await button(page, "자동 저장 상태").click();
    assert.equal(await prefer.getAttribute("aria-checked"), "false");
    await prefer.click();
    await reload(page);
    assert.deepEqual(await json(), first);
  },
};
