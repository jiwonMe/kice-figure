import { t } from "../src/i18n/index";
import {constants} from "node:fs";
import {lstat, mkdir, open, readdir, realpath} from "node:fs/promises";
import {isAbsolute, join} from "node:path";

export const limit = 8 * 1024 * 1024;

// Only portable, flat filenames can cross the MCP boundary, even on macOS.
// Reject device names, alternate streams, separators and ambiguous suffixes.
export function fileStem(value: string) {
  if (!/^[\p{L}\p{M}\p{N}_() -][\p{L}\p{M}\p{N}_.() -]{0,99}$/u.test(value) ||
      value !== value.trim() || value.endsWith(".") || Buffer.byteLength(value) > 220 ||
      /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/i.test(value)) {
    throw Error(t('파일 이름에는 경로 없이 글자, 숫자, 공백, 괄호, 마침표, - 또는 _만 사용하세요.'));
  }
  return value;
}

export function suggestedName(title: string) {
  const name = Array.from(title.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}_.() -]+/gu, "_"))
    .slice(0, 64).join("").replace(/^[ .]+|[ .]+$/g, "");
  try { return fileStem(name); } catch { return t('도판'); }
}

export type SharedFile = {name: string; size: number; modified: number};

export async function sharedFolder(root: string) {
  if (!isAbsolute(root)) throw Error(t('공유 폴더는 절대 경로로 지정하세요.'));
  await mkdir(root, {recursive: true, mode: 0o700});
  const directory = await lstat(root, {bigint: true});
  if (!directory.isDirectory()) throw Error(t('공유 폴더의 바로 가기는 사용할 수 없습니다.'));
  const folder = await realpath(root);
  // A client may stay connected while the user moves the directory. Do not
  // silently grant access to a different folder at the same pathname.
  async function checkFolder() {
    const now = await lstat(folder, {bigint: true}).catch(() => undefined);
    if (!now?.isDirectory() || now.dev !== directory.dev || now.ino !== directory.ino)
      throw Error(t('공유 폴더가 변경되었습니다. 폴더를 확인하고 서버를 다시 연결하세요.'));
  }
  const suffix = ".figure.json";
  function path(name: string) {
    if (!name.endsWith(suffix)) throw Error(t('공유한 .figure.json 파일만 열 수 있습니다.'));
    return join(folder, fileStem(name.slice(0, -suffix.length)) + suffix);
  }
  return {
    folder,
    async list() {
      await checkFolder();
      const files: SharedFile[] = [];
      for (const entry of await readdir(folder, {withFileTypes: true})) {
        if (!entry.isFile() || !entry.name.endsWith(suffix)) continue;
        try {
          const info = await lstat(path(entry.name));
          if (info.isFile() && info.nlink === 1 && info.size <= limit)
            files.push({name: entry.name, size: info.size, modified: info.mtimeMs});
        } catch { /* Ignore unrelated files and concurrent deletes. */ }
      }
      return files.sort((a, b) => b.modified - a.modified);
    },
    async read(name: string) {
      const source = path(name);
      await checkFolder();
      const before = await lstat(source, {bigint: true});
      if (!before.isFile() || before.nlink !== 1n) throw Error(t('일반 파일만 열 수 있습니다.'));
      const file = await open(source, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
      try {
        const current = await file.stat({bigint: true});
        if (!current.isFile() || current.nlink !== 1n || current.ino !== before.ino ||
            current.dev !== before.dev || current.size > limit) throw Error(t('파일이 변경되었거나 8 MiB를 넘습니다.'));
        await checkFolder();
        const bytes = Buffer.alloc(Number(current.size));
        let offset = 0;
        while (offset < bytes.length) {
          const {bytesRead} = await file.read(bytes, offset, bytes.length - offset);
          if (!bytesRead) throw Error(t('파일을 읽는 중에 내용이 바뀌었습니다.'));
          offset += bytesRead;
        }
        return bytes.toString("utf8");
      } finally { await file.close(); }
    },
    async create(stem: string, content: string, format: "json" | "svg" = "json") {
      const name = fileStem(stem) + (format === "svg" ? ".svg" : suffix);
      if (Buffer.byteLength(content) > limit) throw Error(t('저장할 파일이 8 MiB를 넘습니다.'));
      await checkFolder();
      try {
        const file = await open(join(folder, name), "wx", 0o600);
        try {
          await checkFolder();
          await file.writeFile(content);
        } finally { await file.close(); }
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "EEXIST") throw Error(t('같은 이름의 파일이 있습니다. 다른 이름을 사용하세요.'));
        throw Error(t('공유 폴더에 저장하지 못했습니다. 쓰기 권한과 남은 공간을 확인하세요.'));
      }
      return name;
    },
  };
}
