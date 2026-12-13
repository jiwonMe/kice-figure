import assert from "node:assert/strict";

const id = "2027-CSAT-hangukji-Q11-F01";
const base = "http://figure.test/";
export default {
  async libraryLinks({page, json, wait, shot}) {
    const tabs = page.getByRole("tablist", {name: "작업 파일"}).getByRole("tab");
    const open = async (query) => {
      await page.goto(base + query);
      await page.locator(".insert-trigger").waitFor();
      await wait(400);
      assert.equal(page.url(), base);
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
    assert.equal(await page.evaluate(() => window.copied), base + "?figure=" + id);
    await card.hover();
    await page.locator(".library-item").filter({has: card}).getByRole("button", {name: /작업$/}).click();
    await wait();
    await shot("library-actions");
    await page.getByRole("menuitem", {name: "백지로 시작하는 링크 복사"}).click();
    await page.getByText("원본과 백지를 여는 링크를 복사했습니다.").waitFor();
    assert.equal(await page.evaluate(() => window.copied), base + "?recreate=" + id);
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
