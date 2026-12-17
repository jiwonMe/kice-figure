import test from "node:test";
import assert from "node:assert/strict";
import {copyFile, readFile, readdir, realpath, writeFile} from "node:fs/promises";
import {join} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import electron from "electron";
import {_electron} from "playwright";
import {connect, id, root, temporary} from "./client.mjs";

async function saved(path) {
  for (let i = 0; i < 160; i++) {
    const text = await readFile(path, "utf8").catch(() => undefined);
    if (text) return text;
    await delay(50);
  }
  throw Error("Missing file: " + path);
}

test("native file commands, isolated renderer and desktop ↔ MCP round trip", {timeout: 90000}, async t => {
  const tmp = await temporary(t);
  const profile = join(tmp, "profile");
  const source = join(tmp, "원본.figure.json");
  const copy = join(tmp, "보존본.figure.json");
  const shape = join(tmp, "도판.svg");
  const math = join(tmp, "수학.figure.json");
  const example = name => join(root, "examples/reference", name + ".figure.json");
  await copyFile(example(id), source);
  await copyFile(example("2023-JUN-math_common-Q04-F01"), math);
  const env = {...process.env};
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await _electron.launch({
    executablePath: electron, args: [join(root, "dist/desktop"), "--user-data-dir=" + profile, source], env,
    timeout: 25000,
  });
  const menu = label => app.evaluate(({Menu}, label) => {
    const item = Menu.getApplicationMenu().items.flatMap(menu => menu.submenu?.items ?? []).find(i => i.label === label);
    if (!item) throw Error("Missing native menu " + label);
    item.click();
  }, label);
  try {
    // Replace only the OS pickers. Exercise the actual menu, IPC, editor and disk I/O.
    await app.evaluate(({dialog}, {copy, shape, math}) => {
      dialog.showMessageBox = async () => ({response: 0});
      dialog.showSaveDialog = async (_win, options) => ({
        canceled: false, filePath: options.defaultPath.endsWith(".svg") ? shape : copy,
      });
      dialog.showOpenDialog = async () => ({canceled: false, filePaths: [math]});
    }, {copy, shape, math});
    const page = await app.firstWindow();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(15000);
    const tab = name => page.locator(".file-tab.active").filter({hasText: name}).waitFor();
    await tab("원본");
    assert.equal(page.url(), "figure-studio://app/editor");
    assert.equal(await page.evaluate(() => typeof window.require + "/" + typeof window.process), "undefined/undefined");
    assert.equal(await page.evaluate(async () => (await fetch("/%2e%2e%2fpackage.json")).status), 404);
    const prefs = await app.evaluate(({BrowserWindow}) => BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences());
    assert.equal(prefs.sandbox, true);
    assert.equal(prefs.contextIsolation, true);
    assert.equal(prefs.nodeIntegration, false);
    assert.equal(prefs.webSecurity, true);
    const chrome = await app.evaluate(({BrowserWindow}) => {
      const window = BrowserWindow.getAllWindows()[0];
      return process.platform === "darwin" ? window.getWindowButtonPosition() : window.isMenuBarVisible();
    });
    if (process.platform === "darwin") assert.deepEqual(chrome, {x: 14, y: 13});
    else assert.equal(chrome, false);
    const bar = await page.locator(".document-tabs").evaluate(row => {
      const area = selector => getComputedStyle(row.querySelector(selector)).getPropertyValue("app-region");
      const first = row.querySelector(".tab-list").getBoundingClientRect();
      const last = row.querySelector(".workspace-save").getBoundingClientRect();
      return {height: row.offsetHeight, draggable: getComputedStyle(row).getPropertyValue("app-region"),
        tab: area(".tab-strip"), search: area(".workspace-search"), add: area(".new-tab"),
        left: first.left, right: innerWidth - last.right};
    });
    assert.equal(bar.height, 40);
    assert.equal(bar.draggable, "drag");
    for (const value of [bar.tab, bar.search, bar.add]) assert.equal(value, "no-drag");
    if (process.platform === "darwin") assert(bar.left >= 80);
    else assert(bar.right > 100);
    await page.getByRole("button", {name: "Figure Studio 메뉴"}).click();
    await page.getByRole("menuitem", {name: "로컬 MCP 서버"}).click();
    const config = page.getByRole("textbox", {name: "MCP 설정"});
    const test = page.getByRole("button", {name: "연결 테스트"});
    await test.click();
    await page.getByText(/연결 성공 · 도구 16개/).waitFor();
    const params = JSON.parse(await config.inputValue()).mcpServers["figure-studio"];
    const folder = params.args.at(-1);
    assert.equal(folder, await realpath(join(profile, "MCP")));
    assert.deepEqual(await readdir(folder), []);
    await page.getByRole("button", {name: "Codex · TOML"}).click();
    assert.match(await config.inputValue(), /^\[mcp_servers\.figure-studio\]/);
    await page.evaluate(() => {
      Object.defineProperty(navigator.clipboard, "writeText", {value: async text => { window.testCopy = text; }});
    });
    await page.getByRole("button", {name: "설정 복사"}).click();
    await page.getByText(/설정을 복사했습니다/).waitFor();
    assert.equal(await page.evaluate(() => window.testCopy), await config.inputValue());
    await page.getByRole("button", {name: "현재 도판 보내기"}).click();
    await page.getByText(/사본을 공유 폴더/).waitFor();
    const {json, close, invalid} = await connect(params);
    try {
      await invalid("get_canvas");
      const {files} = await json("list_figures");
      assert.equal(files.length, 1);
      const figure = await json("get_figure", {file: files[0].name});
      assert.equal(figure.page.width, 396);
      await invalid("show_figure", {file: "../원본.figure.json"});
      const saved = await json("save_figure", {figure, name: "MCP 사본"});
      assert.equal(saved.opened, true);
      await tab("MCP 사본");
      await page.locator(".mcp-dialog").waitFor({state: "detached"});
      await menu("탭 닫기");
      await tab("원본");
      const background = await json("create_figure", {name: "순환과 표", open: false, elements: [
        {preset: "flowCycle", at: {x: 150, y: 175}},
        {preset: "table", at: {x: 482, y: 175}, set: {rows: [{cells: ["㉠", "ⓐ"]}]}},
      ]});
      assert.equal(background.opened, false);
      await tab("원본");
      assert.equal((await json("show_figure", {file: background.file})).opened, true);
      await tab("순환과 표");
      await menu("로컬 MCP 서버…");
      await page.getByRole("button", {name: "현재 탭 편집 허용"}).click();
      await page.locator(".mcp-dialog").waitFor({state: "detached"});
      const state = await json("get_canvas", {preview: true});
      assert.equal(state.layers[1].type, "table");
      const patch = [{op: "replace", path: "/marks/1/rows/0/cells/0", value: "수정"}];
      const edit = {revision: state.revision, change: {patch}};
      const next = await json("edit_canvas", edit);
      assert.notEqual(next.revision, state.revision);
      await invalid("edit_canvas", edit);
      const cell = async () => (await json("get_canvas", {layer: "1"})).mark.rows[0].cells[0];
      assert.equal(await cell(), "수정");
      await page.keyboard.press(process.platform === "darwin" ? "Meta+z" : "Control+z");
      await delay(150);
      assert.equal(await cell(), "㉠");
      await page.locator(".mcp-live").click();
      await invalid("get_canvas");
      await menu("로컬 MCP 서버…");
      await page.getByRole("button", {name: "현재 탭 편집 허용"}).click();
      await page.locator(".mcp-dialog").waitFor({state: "detached"});
      await cell();
      await menu("탭 닫기");
      await tab("원본");
      await invalid("get_canvas");
    } finally { await close(); }
    await menu("로컬 MCP 서버…");
    await page.getByRole("button", {name: "공유 폴더 새로고침"}).click();
    await page.getByRole("button", {name: /MCP 사본.figure.json/}).click();
    await tab("MCP 사본");
    await menu("SVG 내보내기…");
    assert.match(await saved(shape), /<svg\b/);
    await menu("탭 닫기");
    await tab("원본");
    await writeFile(source, "changed elsewhere");
    await page.keyboard.press(process.platform === "darwin" ? "Meta+s" : "Control+s");
    assert.equal(JSON.parse(await saved(copy)).page.width, 396);
    assert.equal(await readFile(source, "utf8"), "changed elsewhere");
    await tab("보존본");
    await menu("열기…");
    await tab("수학");
    await menu("다른 이름으로 저장…");
    await tab("보존본");
    assert.equal(JSON.parse(await readFile(copy, "utf8")).marks[0].type, "mathDiagram");
    await page.goto("figure-studio://app/");
    await page.locator(".open-editor").waitFor();
    assert.equal(await page.locator(".download-files a, a[href='#download']").count(), 0);
    await menu("로컬 MCP 서버…");
    await test.waitFor();
    assert.equal(page.url(), "figure-studio://app/editor");
    await page.keyboard.press("Escape");
    await test.waitFor({state: "detached"});
    const add = page.getByRole("button", {name: "새 탭", exact: true});
    for (let i = 0; i < 6; i++) await add.click();
    await page.waitForFunction(() => document.querySelectorAll(".file-tab").length >= 7);
    await app.evaluate(({BrowserWindow}) => BrowserWindow.getAllWindows()[0].setSize(900, 640));
    await page.waitForFunction(() => {
      const active = document.querySelector(".file-tab.active").getBoundingClientRect();
      const strip = document.querySelector(".tab-strip").getBoundingClientRect();
      return innerWidth <= 900 && active.left >= strip.left - 1 && active.right <= strip.right + 1;
    });
    assert(await page.locator(".empty-tab-space").evaluate(el => el.clientWidth >= 60));
    assert(await page.locator(".tab-strip").evaluate(el => el.scrollWidth > el.clientWidth));
    await page.locator(".file-tab.active .tab-trigger").dblclick();
    await page.getByRole("textbox", {name: "탭 이름"}).fill("탭 편집");
    await page.keyboard.press("Enter");
    await tab("탭 편집");
    await page.getByRole("button", {name: "빠른 검색", exact: true}).first().click();
    await page.locator(".command-palette").waitFor();
    await page.keyboard.press("Escape");
    assert.deepEqual(errors, []);
  } finally { await app.close(); }
});
