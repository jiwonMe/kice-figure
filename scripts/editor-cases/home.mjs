import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const home = "http://figure.test/";
const button = (page, name) => page.getByRole("button", {name, exact: true});
const link = (page, name) => page.getByRole("link", {name, exact: true});

async function ready(page, suffix = "") {
  await page.locator(".insert-trigger").waitFor({state: "attached"});
  await page.locator("#startup").waitFor({state: "detached"});
  assert.equal(page.url(), home + "editor" + suffix);
}

const center = locator => locator.evaluate(el => el.scrollIntoView({block: "center", behavior: "instant"}));

export default {
  async homeOrganizations({page, shot}) {
    const section = page.getByRole("region", {name: "Figure Studio를 사용하는 곳들"});
    const logos = section.getByRole("img");
    assert.deepEqual(await logos.evaluateAll(images => images.map(img => img.alt)),
      ["메가스터디", "시대인재", "대성마이맥", "이투스", "서울특별시교육청", "경기도교육청"]);
    await logos.evaluateAll(images => Promise.all(images.map(img => img.decode())));
    for (const [width, columns] of [[1390, 6], [768, 3], [390, 2], [320, 2]]) {
      await page.setViewportSize({width, height: 844});
      await center(section);
      const rows = await logos.evaluateAll(images => images.map(img => {
        const box = img.getBoundingClientRect();
        if (!getComputedStyle(img).filter.includes("grayscale(1)") || box.width === 0 ||
          box.left < 0 || box.right > innerWidth) return null;
        return Math.round(box.y + box.height / 2);
      }));
      assert(!rows.includes(null));
      assert.equal(new Set(rows).size, 6 / columns);
      if (width === 1390 || width === 390) await shot(width === 1390 ? "home-organizations" : "home-organizations-phone");
    }
  },
  async homeDownloads({page, shot}) {
    const section = page.getByRole("region", {name: "앱 다운로드"});
    const releases = "https://github.com/jiwonMe/figure-studio-releases/releases";
    const {version} = JSON.parse(readFileSync(new URL("../../desktop/package.json", import.meta.url), "utf8"));
    const files = releases + "/download/v" + version + "/";
    await page.emulateMedia({reducedMotion: "reduce"});
    await page.evaluate(() => document.fonts.ready);
    const jump = link(page, "앱 다운로드");
    await jump.click();
    assert.equal(page.url(), home + "#download");
    assert.equal(await section.locator(".download-version").innerText(), `Figure Studio ${version} 프리뷰`);
    assert.match(await section.innerText(), /Apple 공증을 받았습니다/);
    assert.doesNotMatch(await section.innerText(), /자체 서명|테스트 버전|EXE/);
    assert.equal(await link(page, "릴리스 노트").getAttribute("href"), releases + "/tag/v" + version);
    assert.equal(await link(page, "SHA-256 체크섬").getAttribute("href"), files + "SHA256SUMS.txt");
    const downloads = section.locator(".download-files a");
    assert.equal(await section.locator('a[target="_blank"][rel~="noopener"]').count(), 4);
    assert.equal(await link(section, "macOS 다운로드, Apple Silicon · Intel, DMG").getAttribute("href"),
      files + "Figure-Studio-" + version + "-mac-universal.dmg");
    const windows = link(section, "Windows 다운로드, x64, Microsoft Store");
    assert.equal(await windows.getAttribute("href"), "https://apps.microsoft.com/detail/9p74d0qjkvvm?hl=ko-KR&gl=KR");
    assert.match(await windows.innerText(), /Microsoft Store/);
    await shot("home-download");
    for (const width of [980, 821, 390, 320]) {
      await page.setViewportSize({width, height: 844});
      await page.goto(home);
      await section.waitFor();
      if (width <= 820) await button(page, "메뉴").click();
      await jump.click();
      if (width <= 820) assert.equal(await button(page, "메뉴").getAttribute("aria-expanded"), "false");
      assert(await section.evaluate(el => el.getBoundingClientRect().top < innerHeight && document.documentElement.scrollWidth <= innerWidth));
      assert(await downloads.evaluateAll(nodes => nodes.every(a => a.clientWidth >= a.scrollWidth)));
      if (width === 390) await shot("home-download-phone");
    }
    await page.goto(home + "?utm_source=release#download");
    await section.waitFor();
    await page.waitForFunction(() => document.querySelector("#download")?.getBoundingClientRect().top < innerHeight);
  },
  async homeSharing({page}) {
    // Read the first HTML response as a crawler would, before React runs.
    const info = await page.evaluate(async () => {
      const html = await (await fetch("/")).text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      const meta = key => doc.querySelector(`meta[property="${key}"], meta[name="${key}"]`)?.content;
      const image = new URL(meta("og:image"));
      const png = new Image();
      png.src = image.pathname + image.search;
      await png.decode();
      return {
        canonical: doc.querySelector('link[rel="canonical"]')?.href,
        url: meta("og:url"), image: image.href, type: meta("og:image:type"),
        dimensions: [Number(meta("og:image:width")), Number(meta("og:image:height"))],
        actual: [png.naturalWidth, png.naturalHeight],
        title: doc.title, ogTitle: meta("og:title"), alt: meta("og:image:alt"),
        secure: meta("og:image:secure_url"), twitter: meta("twitter:image"),
        twitterAlt: meta("twitter:image:alt"), card: meta("twitter:card"),
      };
    });
    assert.equal(info.canonical, "https://kice-figure.vercel.app/");
    assert.equal(info.url, info.canonical);
    assert.equal(info.image, info.canonical + "og-image.png?v=2");
    assert.equal(info.secure, info.image);
    assert.equal(info.twitter, info.image);
    assert.equal(info.twitterAlt, info.alt);
    assert.equal(info.card, "summary_large_image");
    assert.equal(info.title, info.ogTitle);
    assert.match(info.alt, /Figure Studio.*문항에 꼭 맞는 도판을 그리세요/);
    assert.equal(info.type, "image/png");
    assert.deepEqual(info.dimensions, [1200, 630]);
    assert.deepEqual(info.actual, info.dimensions);
  },
  async homeRoutes({page}) {
    await page.goto(home + "?utm_source=share");
    await page.locator(".playground").waitFor();
    assert.equal(await link(page, "편집기 열기").getAttribute("href"), "/editor");
    assert.equal(await link(page, "새 도판 만들기").getAttribute("href"), "/editor?new");
    assert.equal(await link(page, "기출 둘러보기").getAttribute("href"), "/editor?library");
    assert.equal(await page.locator('.specimen[href^="/editor?figure="]').count(), 4);
    await page.goto(home + "editor");
    await ready(page);
    await page.reload();
    await ready(page);
    await page.goto(home + "?editor&from=bookmark#recent");
    await ready(page, "?from=bookmark#recent");
    await page.goto(home + "editor/?new");
    await ready(page);
  },
  async homeDirectory({page, shot}) {
    assert.equal(await page.getByRole("heading", {name: "과목별 기출 도판"}).count(), 0);
    assert.equal(await page.locator('a[href^="/editor?library="]').count(), 0);
    const search = page.getByRole("searchbox", {name: "기출 도판 검색"});
    const field = page.getByRole("textbox", {name: "기출 검색"});
    await search.fill("세계지리");
    await button(page, "기출 검색").click();
    await ready(page);
    await field.waitFor();
    assert.equal(await field.inputValue(), "세계지리");
    await page.locator(".library-card").first().waitFor();
    await page.goBack();
    await search.waitFor();
    await center(search);
    const art = page.locator(".library-landscape");
    await art.evaluate(img => img.decode());
    assert((await art.evaluate(img => img.naturalWidth)) >= 1440);
    await shot("home-library");
    const query = "27 수능 한국지리 11번";
    await search.fill(query);
    await search.press("Enter");
    await ready(page);
    await field.waitFor();
    assert.equal(await field.inputValue(), query);
    await page.getByAltText("2027-CSAT-hangukji-Q11-F01").first().waitFor();
    await page.reload();
    await ready(page);
    assert.equal(await field.count(), 0);
  },
  async homeExplore({page, drag, shot}) {
    const section = page.locator("#explore");
    const handle = section.getByRole("slider");
    const content = () => section.locator(".sample-art").innerHTML();
    const position = async () => Number(await handle.getAttribute("aria-valuenow"));
    await center(section);
    const studies = [
      ["함수 그래프", "curve", 0, -17, "2024-JUN-math_common-Q10-F01"],
      ["입체도형", "rotate", 13, 0, "2027-CSAT-math_geo-Q27-F01"],
      ["실험 장치", "level", 0, -12, "2026-CSAT-chem2-Q01-F02"],
      ["세계지도", "pin", 18, 0, "world-globe"],
    ];
    for (const [label, kind, dx, dy, id] of studies) {
      await button(page, label).click();
      await handle.waitFor();
      assert.equal(await link(page, "예제 열기").getAttribute("href"), "/editor?figure=" + id);
      const before = await content(), start = await position();
      await drag(handle, dx, dy);
      assert((await position()) > start, kind + " should follow the drag");
      assert.notEqual(await content(), before);
      await handle.press("End");
      assert.equal(await position(), 100);
      await handle.press("Home");
      assert.equal(await position(), 0);
      await handle.press("ArrowRight");
      assert.equal(await position(), 2);
      await button(page, "예제 처음으로").click();
      assert.equal(await content(), before);
    }
    await shot("home-explore");
    await page.setViewportSize({width: 390, height: 844});
    await center(section);
    assert.equal(await link(page, "예제 열기").getAttribute("href"), "/editor?figure=world-globe");
    await shot("home-explore-phone");
  },
  async homeCanvas({page, drag, shot}) {
    await page.evaluate(() => document.fonts.ready);
    const editorFiles = await page.evaluate(() => performance.getEntriesByType("resource")
      .map((entry) => entry.name).filter((url) => /\/(library\/|assets\/main-)/.test(url)));
    assert.deepEqual(editorFiles, []);
    assert.equal(await page.locator("#startup").count(), 0);
    const images = page.locator(".specimen .sample-art");
    assert.equal(await images.count(), 4);
    const monochrome = await images.evaluateAll(async (figures) => {
      const ctx = document.createElement("canvas").getContext("2d");
      for (const figure of figures) {
        // Rasterize the ink alone. The cursor and its editing guides stay in color.
        const image = new Image();
        // Give the SVG its destination size up front. Resampling the glass
        // gradient from a different intrinsic size can round channels apart.
        const copy = figure.cloneNode(true);
        copy.setAttribute("width", "150");
        copy.setAttribute("height", "150");
        const svg = new XMLSerializer().serializeToString(copy);
        image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
        await image.decode();
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, 150, 150);
        ctx.drawImage(image, 0, 0, 150, 150);
        const {data} = ctx.getImageData(0, 0, 150, 150);
        let ink = false;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] !== data[i + 1] || data[i] !== data[i + 2]) return false;
          if (data[i] < 128) ink = true;
        }
        if (!ink) return false;
      }
      return true;
    });
    assert(monochrome, "Every specimen should have visible, monochrome linework");
    await shot("home-desktop");
    await center(page.locator(".playground"));
    await shot("home-sheets");
    const graph = page.locator(".specimen.graph");
    const initial = await graph.boundingBox();
    await drag(graph, 90, 45);
    assert.equal(page.url(), home);
    assert(Math.abs((await graph.boundingBox()).x - initial.x - 90) < 2);
    await button(page, "실행 취소").click();
    assert.deepEqual(await graph.boundingBox(), initial);
    await button(page, "다시 실행").click();
    await button(page, "초기화").click();
    assert.deepEqual(await graph.boundingBox(), initial);
    await graph.press("Shift+ArrowRight");
    assert(Math.abs((await graph.boundingBox()).x - initial.x - 24) < 2);
    await page.keyboard.press("ControlOrMeta+z");
    assert.deepEqual(await graph.boundingBox(), initial);
    const strokes = page.locator(".sketches > svg");
    const area = await page.locator(".workarea").boundingBox();
    const x = area.x + 110, y = area.y + 95;
    for (const [i, tool] of ["연필", "화살표", "사각형", "타원"].entries()) {
      await button(page, tool).click();
      await page.mouse.move(x + i * 150, y);
      await page.mouse.down();
      await page.mouse.move(x + 95 + i * 150, y + 60, {steps: 4});
      await page.mouse.up();
      assert.equal(await strokes.count(), i + 1);
    }
    await button(page, "지우개").click();
    await page.mouse.click(x, y);
    assert.equal(await strokes.count(), 3);
    await page.keyboard.press("ControlOrMeta+z");
    assert.equal(await strokes.count(), 4);
    await button(page, "초기화").click();
    assert.equal(await strokes.count(), 0);
    await button(page, "사용 가이드").click();
    await page.getByRole("dialog").waitFor();
    await page.keyboard.press("Escape");
    await button(page, "도판 예제").click();
    assert.equal(await page.locator("#samples a:visible").count(), 4);
    await page.keyboard.press("Escape");
    await link(page, "새 도판 만들기").click();
    await ready(page);
    await button(page, "Figure Studio 메뉴").click();
    await page.getByRole("menuitem", {name: "Figure Studio 홈"}).click();
    await link(page, "기출 둘러보기").click();
    await page.locator(".library-card").first().waitFor();
    await page.reload();
    await ready(page);
    assert.equal(await page.locator(".library").count(), 0);
  },
  async homeGizmos({page, shot}) {
    // Use browser time so the assertions sample the same gesture on slow and fast machines.
    await page.clock.install({time: new Date(2026, 0, 1)});
    await page.clock.pauseAt(new Date(2026, 0, 1, 0, 0, 1));
    await page.reload();
    await page.locator(".playground").waitFor();
    const snapshot = () => page.locator(".workarea").innerHTML();
    const ink = () => page.locator(".specimen .sample-art").evaluateAll(nodes => nodes.map(n => n.outerHTML));
    const atGrip = async id => {
      assert.equal(await page.locator(".workarea .demo-handle").count(), 1);
      const gap = await page.locator(".specimen." + id).evaluate(el => {
        const point = (selector, x, y) => new DOMPoint(x, y).matrixTransform(el.querySelector(selector).getScreenCTM());
        const cursor = point(".presenter svg", 2.5, 2.5);
        const handle = point(".demo-handle", 0, 0);
        return Math.hypot(cursor.x - handle.x, cursor.y - handle.y);
      });
      assert(gap < 0.5, id + " pointer missed handle by " + gap + " px");
    };
    const initial = await ink();
    const order = ["globe", "graph", "prism", "titration"];
    for (let i = 0; i < order.length; i++) {
      const before = await ink();
      await page.clock.runFor(940);
      await atGrip(order[i]);
      await page.clock.runFor(900);
      await atGrip(order[i]);
      const current = await ink();
      assert.deepEqual(current.map((svg, j) => svg !== before[j]), order.map((_, j) => i === j));
      if (i === 0) {
        await shot("home-gizmo");
        await button(page, "애니메이션 일시 정지").click();
        const paused = await snapshot();
        await page.clock.runFor(800);
        assert.equal(await snapshot(), paused);
        await button(page, "애니메이션 재생").click();
      }
      await page.clock.runFor(1560);
    }
    await page.clock.runFor(13600);
    assert.deepEqual(await ink(), initial);
    assert.equal(await page.locator(".workarea .demo-handle").count(), 0);
    await button(page, "연필").click();
    const still = await snapshot();
    await page.clock.runFor(1300);
    assert.equal(await snapshot(), still);
    await button(page, "선택 및 이동").click();
    await page.clock.runFor(1250);
    await atGrip("globe");
    await page.emulateMedia({reducedMotion: "reduce"});
    await page.reload();
    await button(page, "애니메이션 재생").waitFor();
    const reduced = await snapshot();
    await page.clock.runFor(1600);
    assert.equal(await snapshot(), reduced);
  },
  async homeExamples({page, json}) {
    for (const [id, type] of [["graph", "mathDiagram"], ["prism", "mathDiagram"], ["titration", "glassware"], ["globe", "worldMap"]]) {
      await page.locator('[data-example="' + id + '"]').click();
      await ready(page);
      assert.equal((await json()).marks[0].type, type);
      await page.locator(".file-tab.active[data-status=saved]").waitFor();
      await page.goBack();
      await page.locator(".playground").waitFor();
    }
    await link(page, "편집기 열기").click();
    await ready(page);
    assert.equal((await json()).marks[0].projection, "orthographic");
  },
  async homePhone({page, shot}) {
    await page.setViewportSize({width: 390, height: 844});
    await page.evaluate(() => document.fonts.ready);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot("home-phone");
    await button(page, "메뉴").tap();
    await button(page, "애니메이션 일시 정지").tap();
    await button(page, "애니메이션 재생").tap();
    await button(page, "도판 예제").tap();
    await page.locator("#samples a").last().waitFor();
    await button(page, "사용 가이드").tap();
    await button(page, "사용 가이드 닫기").tap();
    await button(page, "연필").tap();
    await page.locator(".sketches").tap({position: {x: 120, y: 112}});
    assert.equal(await page.locator(".sketches > svg").count(), 1);
    await button(page, "초기화").tap();
    await page.locator(".specimen.globe").tap();
    await ready(page);
  },
};
