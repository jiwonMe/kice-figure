import assert from "node:assert/strict";

const id = "2027-CSAT-hangukji-Q11-F01";
const base = "http://figure.test/";
async function hold(page, pattern) {
  const {promise, resolve} = Promise.withResolvers();
  await page.route(pattern, async (route) => {
    await promise;
    await route.fallback();
  });
  return resolve;
}
export default {
  async startupProgress({page, shot}) {
    const loadEditor = await hold(page, "**/assets/*.js");
    const loadIndex = await hold(page, "**/library/index.json");
    const loadFigure = await hold(page, "**/library/" + id + ".json");
    const bar = page.getByRole("progressbar", {name: "편집기 시작 진행률"});
    const progress = async () => Number(await bar.getAttribute("aria-valuenow"));
    await page.goto(base + "?new&figure=" + id, {waitUntil: "commit"});
    await bar.waitFor();
    assert.equal(await bar.getAttribute("aria-valuenow"), null);
    await page.getByRole("status").filter({hasText: "편집기를 불러오는 중"}).waitFor();
    await shot("startup-editor");
    loadEditor();
    await page.getByRole("status").filter({hasText: "기출 목록"}).waitFor();
    const first = await progress();
    assert(first > 0);
    loadIndex();
    await page.getByRole("status").filter({hasText: "기출 도판"}).waitFor();
    const next = await progress();
    assert(next > first && next < 100);
    assert.equal(await page.locator(".document-tabs").count(), 0);
    await bar.evaluate((el) => Promise.all(el.getAnimations({subtree: true}).map((a) => a.finished)));
    await shot("startup-figure");
    loadFigure();
    await page.locator(".drawing > svg").waitFor();
    await bar.waitFor({state: "detached"});
    await page.getByRole("button", {name: "새 탭", exact: true}).click();
    await page.locator(".file-tab").nth(1).waitFor();
    assert.equal(await bar.count(), 0);
  },
  async startupLocal({page}) {
    // Neither the library index nor a third-party font is required to draw a blank artboard.
    await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
    await page.emulateMedia({reducedMotion: "reduce"});
    const loadIndex = await hold(page, "**/library/index.json");
    await page.goto(base + "?new");
    await page.locator(".drawing > svg").waitFor();
    assert.equal(await page.locator("#startup").count(), 0);
    loadIndex();
  },
  async libraryPreview({page, wait, shot, json}) {
    const card = page.locator(".library-card").filter({has: page.getByAltText(id)});
    const peek = page.locator(".library-preview");
    const field = page.getByRole("textbox", {name: "기출 검색"});
    const library = page.locator(".library");
    await page.locator(".filename").click();
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "기출 검색");
    await field.fill("27 수능 한지 11번");
    await field.press("ArrowDown");
    assert(await card.evaluate((el) => document.activeElement === el));
    await card.press("Space");
    await peek.getByText("2027 수능 · 한국지리 11번").waitFor();
    await peek.getByRole("button", {name: "비교", exact: true}).click();
    const split = peek.getByRole("slider");
    await split.waitFor();
    await split.press("ArrowRight");
    assert.equal(await split.getAttribute("aria-valuenow"), "51");
    await peek.getByRole("button", {name: "즐겨찾기"}).click();
    await wait();
    await shot("library-wipe");
    await page.keyboard.press("Escape");
    await peek.waitFor({state: "hidden"});
    await page.waitForFunction(() => document.activeElement?.classList.contains("library-card"));
    await page.keyboard.press("/");
    assert(await field.evaluate((el) => document.activeElement === el));
    await field.fill("ㅎㄱㅈㄹ");
    await field.press("Enter");
    const title = peek.getByRole("heading");
    const first = await title.innerText();
    await page.keyboard.press("ArrowRight");
    assert.notEqual(await title.innerText(), first);
    await page.keyboard.press("ArrowLeft");
    assert.equal(await title.innerText(), first);
    await page.keyboard.press("Space");
    await peek.waitFor({state: "hidden"});
    await page.keyboard.press("Escape");
    await library.waitFor({state: "hidden"});
    assert.equal((await json()).marks.length, 0);
    await page.reload();
    await page.locator(".filename").click();
    await library.locator("nav").getByText("즐겨찾기").click();
    assert.equal(await page.locator(".library-card").count(), 1);
    await card.hover();
    await wait();
    await shot("library-star");
    await page.locator(".library-peek").click();
    await peek.getByRole("button", {name: "원본만 참조"}).click();
    await page.locator(".reference-image img").waitFor();
    assert.equal((await json()).marks.length, 0);
    await page.locator(".filename").click();
    await library.locator("nav").getByText("최근 사용").click();
    await card.waitFor();
    await library.getByText("기록 지우기").click();
    await library.getByText("사용한 기출이 여기에 표시됩니다.").waitFor();
    await library.locator("nav").getByText("즐겨찾기").click();
    await library.locator(".library-save").click();
    await library.getByText("기출 카드의 별을 눌러", {exact: false}).waitFor();
  },
  async libraryPhone({page, wait, shot}) {
    await page.setViewportSize({width: 390, height: 780});
    await page.getByRole("button", {name: "기출 보며 그리기"}).tap();
    const grid = page.locator(".library .results");
    const peek = page.locator(".library-preview");
    await grid.locator(".library-card").first().waitFor();
    await wait(300);
    await shot("library-grid-mobile");
    await grid.locator(".library-peek").first().tap();
    await peek.getByRole("button", {name: "편집본", exact: true}).tap();
    await peek.locator(".peek-vector svg").waitFor();
    await wait(240);
    await shot("library-vector-mobile");
    await page.setViewportSize({width: 320, height: 516});
    await wait();
    assert(await peek.evaluate((el) => el.scrollWidth === el.clientWidth));
    await peek.getByRole("button", {name: "다음 기출"}).tap();
    await peek.getByRole("button", {name: "백지에서 그리기"}).tap();
    await page.locator(".reference-image img").waitFor();
  },
  async libraryLinks({page, json, wait, shot}) {
    const tabs = page.getByRole("tablist", {name: "작업 파일"}).getByRole("tab");
    const open = async (query) => {
      await page.goto(base + query);
      await page.locator(".insert-trigger").waitFor();
      await wait(400);
      assert.equal(page.url(), base + "editor");
    };
    await open("?figure=" + id);
    assert.equal(await tabs.count(), 1);
    const marks = (await json()).marks;
    assert.equal(marks[0].type, "koreaMap");
    await open("?recreate=" + id);
    assert.equal(await tabs.count(), 2);
    await page.locator(".reference-image img").waitFor();
    const blank = await json();
    assert.deepEqual(blank.page, {width: 643, height: 260});
    assert.deepEqual(blank.marks, []);
    await shot("library-recreate");
    await page.reload();
    await page.locator(".reference-image img").waitFor();
    assert.equal(await tabs.count(), 2);
    await tabs.first().click();
    await wait();
    assert.deepEqual((await json()).marks, marks);
    await open("?figure=unknown");
    assert.equal(await tabs.count(), 2);
    await page.getByText("이 링크의 기출을 찾을 수 없습니다.", {exact: false}).first().waitFor();
    assert.deepEqual((await json()).marks, marks);
  },
  async libraryActions({page, wait, shot, json}) {
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: (s) => {
            window.copied = s;
            return Promise.resolve();
          },
        },
      });
    });
    await page.locator(".filename").click();
    const search = page.locator(".library .search input");
    await search.fill("11번 2027 한국지리 지도 수능");
    const card = page.locator(".library-card").filter({has: page.getByAltText(id)});
    await card.click({button: "right"});
    await page.getByRole("menuitem", {name: "기출 링크 복사"}).click();
    await page.getByText("기출 도판 링크를 복사했습니다.").waitFor();
    assert.equal(await page.evaluate(() => window.copied), base + "editor?figure=" + id);
    await card.hover();
    await page.locator(".library-item").filter({has: card}).getByRole("button", {name: /작업$/}).click();
    await wait();
    await shot("library-actions");
    await page.getByRole("menuitem", {name: "백지로 시작하는 링크 복사"}).click();
    await page.getByText("원본과 백지를 여는 링크를 복사했습니다.").waitFor();
    assert.equal(await page.evaluate(() => window.copied), base + "editor?recreate=" + id);
    await search.fill("검색결과없음1234");
    await page.getByRole("button", {name: "검색과 필터 지우기"}).click();
    assert.equal(await search.inputValue(), "");
    await search.fill(id);
    await card.click({button: "right"});
    await page.getByRole("menuitem", {name: "백지에서 그리기"}).click();
    await page.locator(".reference-image img").waitFor();
    assert.deepEqual((await json()).marks, []);
  },
};
