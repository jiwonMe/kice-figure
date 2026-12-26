import { t } from "../src/i18n/index";
import {app, dialog, type BrowserWindow} from "electron";
import {createHash, randomUUID} from "node:crypto";
import {lstat, readFile, rename, rm, writeFile} from "node:fs/promises";
import {basename, dirname, extname, join} from "node:path";
import type {OpenFile, SaveFile} from "./api.js";
import {suggestedName} from "./shared.js";

// A path is selected in a native dialog or supplied by the OS. Only an opaque,
// session-local token can request another save to that same JSON file.
const handles = new Map<string, {path: string; hash: string}>();
const digest = (text: string) => createHash("sha256").update(text).digest("hex");
const maxBytes = 128 * 1024 * 1024;
const supported = /\.(json|kicedraw|dsl)$/i;

export function clearFiles() { handles.clear(); }
function remember(path: string, text: string, token = randomUUID() as string) {
  if (handles.size >= 512) handles.delete(handles.keys().next().value!);
  handles.set(token, {path, hash: digest(text)});
  return token;
}

export async function openFiles(win: BrowserWindow, paths?: string[]) {
  const files: OpenFile[] = [];
  const selected = paths ?? (await dialog.showOpenDialog(win, {
    title: t('도판 열기'), properties: ["openFile", "multiSelections"],
    filters: [{name: t('Figure JSON · 수학 원본'), extensions: ["json", "kicedraw", "dsl"]}],
  })).filePaths;
  const failures: string[] = [];
  for (const path of selected) {
    if (!supported.test(path)) continue;
    try {
      const info = await lstat(path);
      if (!info.isFile() || info.size > maxBytes) throw Error();
      const text = await readFile(path, "utf8");
      const token = /\.figure\.json$/i.test(path) ? remember(path, text) : undefined;
      files.push({name: basename(path), text, token});
    } catch { failures.push(basename(path)); }
  }
  if (failures.length) await dialog.showMessageBox(win, {
    type: "warning", message: t('도판을 열 수 없습니다.'), detail: t('128 MiB 이하의 일반 파일을 선택하세요.\n{0}', failures.join("\n")),
  });
  return files;
}

export async function saveFile(win: BrowserWindow, input: SaveFile) {
  if (!input || typeof input.title !== "string" || typeof input.text !== "string" ||
      !["json", "svg"].includes(input.format) || Buffer.byteLength(input.text) > maxBytes)
    throw Error(t('도판 파일의 크기 또는 형식을 확인하세요.'));
  const json = input.format === "json";
  if (json && JSON.parse(input.text)?.figureVersion !== 1) throw Error(t('Figure v1 문서가 필요합니다.'));
  const previous = json && input.token ? handles.get(input.token) : undefined;
  let path = previous?.path;
  if (previous) {
    const same = await lstat(previous.path).then(async info => info.isFile() && info.size <= maxBytes &&
      digest(await readFile(previous.path, "utf8")) === previous.hash).catch(() => false);
    if (!same) {
      const {response} = await dialog.showMessageBox(win, {
        type: "warning", message: t('원본이 앱 밖에서 변경되었거나 이동했습니다.'),
        detail: t('변경된 파일을 보호하기 위해 새 이름으로 저장합니다.'),
        buttons: [t('다른 이름으로 저장'), t('취소')], cancelId: 1,
      });
      if (response !== 0) return;
      path = undefined;
    }
  }
  if (!path) {
    const result = await dialog.showSaveDialog(win, {
      title: json ? t('Figure JSON 저장') : t('SVG 내보내기'),
      defaultPath: join(app.getPath("documents"), suggestedName(input.title) + (json ? ".figure.json" : ".svg")),
      filters: [{name: json ? "Figure JSON" : "SVG", extensions: [input.format]}],
      properties: ["createDirectory", "showOverwriteConfirmation"],
    });
    if (result.canceled || !result.filePath) return;
    path = result.filePath;
    if (extname(path).toLowerCase() !== "." + input.format) throw Error(t('파일 확장자를 확인하세요.'));
  }
  const temp = join(dirname(path), ".figure-studio-" + randomUUID() + ".tmp");
  try {
    await writeFile(temp, input.text, {mode: 0o600, flag: "wx"});
    await rename(temp, path);
  } finally { await rm(temp, {force: true}); }
  return {name: basename(path), token: json ? remember(path, input.text, input.token) : undefined};
}
