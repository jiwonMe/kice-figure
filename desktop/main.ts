import {matchLocale, setLocale, t, type Locale} from "../src/i18n/index";
import {dictionary} from "../editor/i18n/dictionary";
import {app, BrowserWindow, dialog, ipcMain, Menu, protocol, session, shell,
  type IpcMainEvent, type IpcMainInvokeEvent, type MenuItemConstructorOptions} from "electron";
import {join, resolve} from "node:path";
import {assets, origin, ownPage, scheme} from "./protocol.js";
import {clearFiles, openFiles, saveFile} from "./files.js";
import {canvasHost} from "./canvas.js";
import {check, connection, workspace} from "./connection.js";
import {chatGPT, stopChatGPT} from "./chatgpt.js";
import {displayed, displaySwitch, receivePresentation, requestId} from "./presentation.js";
import {limit, suggestedName} from "./shared.js";
import type {Command, DesktopEvent, SaveFile} from "./api.js";

const mac = process.platform === "darwin";
protocol.registerSchemesAsPrivileged([{
  scheme, privileges: {standard: true, secure: true, supportFetchAPI: true, corsEnabled: true},
}]);
let window: BrowserWindow | undefined;
let installed = false;
let ready = false;
let pending: string[] = [];
const commands: Command[] = [];
const presentations: string[] = [];
const externalSites = new Set(["wdown.ebsi.co.kr", "cdn.kice.re.kr", "suneung-files.hdh061224.workers.dev",
  "chatgpt.com", "openai.com", "www.kiceditor.com", "data.public.lu", "creativecommons.org"]);

function authorized(event: IpcMainEvent | IpcMainInvokeEvent) {
  return window && event.sender === window.webContents && event.senderFrame &&
    event.senderFrame === window.webContents.mainFrame && ownPage(event.senderFrame.url);
}
function sender(event: IpcMainInvokeEvent) {
  if (!authorized(event)) throw Error(t('이 창에서는 사용할 수 없는 작업입니다.'));
  return window!;
}

function send(event: DesktopEvent) {
  if (ready && window) window.webContents.send("studio:event", event);
}
async function flush() {
  if (!ready || !window) return;
  for (const command of commands.splice(0)) send({command});
  for (const id of presentations.splice(0))
    receivePresentation(id, workspace, file => {
      if (!ready || !window) return displayed(id, false);
      window.show();
      window.focus();
      send({presentation: id, file});
    });
  if (!pending.length) return;
  const paths = [...new Set(pending)];
  pending = [];
  const files = await openFiles(window, paths);
  if (files.length) send({files});
}

const canvas = canvasHost(app.getPath("userData"), send);
const speak = (locale: Locale) => setLocale(locale, locale === "ko" ? {} : dictionary);

function installBridge() {
  ipcMain.on("studio:locale", (event, value) => {
    if (!authorized(event) || (value !== "ko" && value !== "en")) return;
    speak(value);
    menus();
  });
  ipcMain.handle("studio:canvas", (event, enabled) => {
    sender(event);
    return canvas.enable(enabled === true);
  });
  ipcMain.on("studio:canvas-reply", (event, id, state) => {
    if (authorized(event)) canvas.reply(id, state);
  });
  ipcMain.on("studio:displayed", (event, id, ok) => {
    if (authorized(event)) displayed(id, ok === true);
  });
  ipcMain.on("studio:ready", event => {
    if (!authorized(event)) return;
    ready = true;
    void flush();
  });
  ipcMain.handle("studio:open", event => openFiles(sender(event)));
  ipcMain.handle("studio:save", (event, file: SaveFile) => saveFile(sender(event), file));
  ipcMain.handle("studio:connection", event => { sender(event); return connection(); });
  ipcMain.handle("studio:check", event => { sender(event); return check(); });
  ipcMain.handle("studio:folder", async event => {
    sender(event);
    const error = await shell.openPath((await workspace()).folder);
    if (error) throw Error(error);
  });
  ipcMain.handle("studio:share", async (event, title, text) => {
    sender(event);
    if (typeof title !== "string" || typeof text !== "string" || Buffer.byteLength(text) > limit)
      throw Error(t('공유할 도판은 8 MiB까지 지원합니다.'));
    if (JSON.parse(text)?.figureVersion !== 1)
      throw Error(t('Figure JSON 문서가 필요합니다.'));
    const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "");
    return (await workspace()).create(suggestedName(title) + "-" + stamp, text);
  });
  ipcMain.handle("studio:read", async (event, name) => {
    sender(event);
    return {name, text: await (await workspace()).read(name)};
  });
  ipcMain.handle("studio:chatgpt", async event => {
    sender(event);
    return (await chatGPT()).endpoint;
  });
  ipcMain.handle("studio:login", async (event, attempt) => {
    sender(event);
    return (await chatGPT()).login(attempt);
  });
}

function menus() {
  const action = (label: string, command: Command, accelerator?: string): MenuItemConstructorOptions =>
    ({label, accelerator, click: () => { commands.push(command); request([]); }});
  const items: MenuItemConstructorOptions[] = [
    {label: t('파일'), submenu: [
      action(t('새 도판'), "new", "CmdOrCtrl+N"), action(t('열기…'), "open", "CmdOrCtrl+O"),
      action(t('기출 라이브러리'), "library"), {type: "separator"},
      action(t('저장'), "save", "CmdOrCtrl+S"), action(t('다른 이름으로 저장…'), "saveAs", "CmdOrCtrl+Shift+S"),
      action(t('SVG 내보내기…'), "svg", "CmdOrCtrl+Shift+E"), {type: "separator"},
      action(t('탭 닫기'), "close", "CmdOrCtrl+W"), mac ? {role: "close", label: t('창 닫기'), accelerator: "Cmd+Shift+W"}
        : {role: "quit", label: t('종료')},
    ]},
    {label: t('편집'), submenu: [
      {role: "undo", label: t('실행 취소')}, {role: "redo", label: t('다시 실행')}, {type: "separator"},
      {role: "cut", label: t('잘라내기')}, {role: "copy", label: t('복사')},
      {role: "paste", label: t('붙여넣기')}, {role: "selectAll", label: t('모두 선택')},
    ]},
    {label: t('보기'), submenu: [
      {role: "resetZoom", label: t('기본 크기')}, {role: "zoomIn", label: t('확대')}, {role: "zoomOut", label: t('축소')},
      {role: "togglefullscreen", label: t('전체 화면')},
    ]},
    {label: t('연결'), submenu: [action(t('ChatGPT 연결…'), "chatgpt"), action(t('로컬 MCP 서버…'), "mcp")]},
  ];
  if (mac) items.unshift({role: "appMenu"});
  Menu.setApplicationMenu(Menu.buildFromTemplate(items));
}

function show() {
  if (window) {
    if (window.isMinimized()) window.restore();
    window.focus();
    return;
  }
  const win = window = new BrowserWindow({
    title: "Figure Studio", width: 1440, height: 940, minWidth: 900, minHeight: 600,
    titleBarStyle: "hidden", autoHideMenuBar: !mac,
    ...(mac ? {trafficLightPosition: {x: 14, y: 13}} : {
      titleBarOverlay: {color: "#181818", symbolColor: "#dedede", height: 40},
    }),
    backgroundColor: "#1e1e1e", show: false,
    webPreferences: {
      preload: join(__dirname, "preload.cjs"), sandbox: true, contextIsolation: true,
      nodeIntegration: false, webSecurity: true, webviewTag: false,
    },
  });
  const web = win.webContents;
  web.setWindowOpenHandler(({url}) => {
    if (!URL.canParse(url)) return {action: "deny"};
    const target = new URL(url);
    if (target.protocol === "https:" && externalSites.has(target.host) && !target.username && !target.password)
      void shell.openExternal(target.href);
    return {action: "deny"};
  });
  web.on("will-navigate", (event, url) => { if (!ownPage(url)) event.preventDefault(); });
  web.on("will-redirect", event => event.preventDefault());
  web.on("will-attach-webview", event => event.preventDefault());
  web.on("did-start-navigation", (_event, url, same, main) => {
    if (!main || same) return;
    ready = false;
    void canvas.enable(false);
    clearFiles();
    if (ownPage(url) && new URL(url).pathname === "/") win.setTitle("Figure Studio");
  });
  web.on("will-prevent-unload", event => {
    const answer = dialog.showMessageBoxSync(win, {
      type: "warning", message: t('저장이 끝나지 않은 도판이 있습니다.'),
      detail: t('지금 닫으면 마지막 변경 사항이 사라질 수 있습니다.'),
      buttons: [t('계속 편집'), t('저장하지 않고 닫기')], defaultId: 0, cancelId: 0,
    });
    if (answer === 1) event.preventDefault();
  });
  win.on("closed", () => { void canvas.enable(false); window = undefined; ready = false; commands.length = 0; clearFiles(); stopChatGPT(); });
  win.once("ready-to-show", () => win.show());
  void win.loadURL(origin + "/editor");
}

function request(paths: string[]) {
  pending.push(...paths);
  if (!installed) return;
  show();
  if (!ready && window && window.webContents.getURL().startsWith(origin + "/") &&
      new URL(window.webContents.getURL()).pathname === "/") void window.loadURL(origin + "/editor");
  void flush();
}
function files(args: string[], cwd: string) {
  const id = args.find(s => s.startsWith(displaySwitch))?.slice(displaySwitch.length);
  if (id && requestId.test(id)) presentations.push(id);
  return args.filter(s => !s.startsWith("-") && /\.(json|kicedraw|dsl)$/i.test(s)).map(path => resolve(cwd, path));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("open-file", (event, path) => { event.preventDefault(); request([path]); });
  app.on("second-instance", (_event, args, cwd) => request(files(args.slice(1), cwd)));
  app.on("window-all-closed", () => { if (!mac) app.quit(); });
  app.on("activate", () => { if (installed) show(); });
  pending.push(...files(process.argv.slice(app.isPackaged ? 1 : 2), process.cwd()));
  void app.whenReady().then(async () => {
    // The system language applies until the editor reports the chosen one.
    speak(matchLocale(app.getLocale()));
    protocol.handle(scheme, await assets(join(__dirname, "editor")));
    const local = session.defaultSession;
    local.setPermissionCheckHandler((web, permission) =>
      web === window?.webContents && permission === "clipboard-sanitized-write");
    local.setPermissionRequestHandler((web, permission, callback) =>
      callback(web === window?.webContents && permission === "clipboard-sanitized-write"));
    installBridge();
    menus();
    installed = true;
    show();
  }).catch(e => {
    dialog.showErrorBox(t('Figure Studio를 시작할 수 없습니다.'), String(e));
    app.quit();
  });
}
