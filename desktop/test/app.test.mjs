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
    await page.getByRole("button", {name: "Figure Studio 메뉴"}).click();
    await page.getByRole("menuitem", {name: "로컬 MCP 서버"}).click();
    const config = page.getByRole("textbox", {name: "MCP 설정"});
    const test = page.getByRole("button", {name: "연결 테스트"});
    await test.click();
    await page.getByText(/연결 성공 · 도구 8개/).waitFor();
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
    const {json, close} = await connect(params);
    try {
      const {files} = await json("list_figures");
      assert.equal(files.length, 1);
      const figure = await json("get_figure", {file: files[0].name});
      assert.equal(figure.page.width, 396);
      await json("save_figure", {figure, name: "MCP 사본"});
    } finally { await close(); }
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
    await menu("로컬 MCP 서버…");
    await test.waitFor();
    assert.equal(page.url(), "figure-studio://app/editor");
    assert.deepEqual(errors, []);
  } finally { await app.close(); }
});
