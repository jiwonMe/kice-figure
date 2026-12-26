import { t } from '../i18n/index.js';
/** Conservative cleanup for provider formatting only. Do not manufacture
 * missing values, close a truncated patch or execute a JS expression. */
export function decodeAnswer(text: string): unknown {
  const raw = text.trim();
  if (!raw || raw.length > 360000) throw Error(t('응답이 비어 있거나 너무 깁니다. 작은 단위로 수정하세요.'));
  try {
    return JSON.parse(raw);
  } catch {
    /* Some models surround JSON with prose. */
  }
  const start = raw.search(/[\[{]/);
  const invalid = () => Error(t('완전한 JSON 응답 한 개가 필요합니다. 따옴표와 괄호를 확인하세요.'));
  if (start === -1) throw invalid();
  let out = "",
    quoted = false,
    depth = 0,
    last = -1;
  for (let i = start; i < raw.length; i++) {
    const c = raw[i];
    if (quoted) {
      if (c === "\\") {
        if (i + 1 >= raw.length) throw invalid();
        out += c + raw[++i];
        continue;
      }
      if (c === '"') quoted = false;
      out += c === "\n" ? "\\n" : c === "\r" ? "\\r" : c === "\t" ? "\\t" : c;
      continue;
    }
    if (c === "/" && raw[i + 1] === "/") {
      i = raw.indexOf("\n", i + 2);
      if (i === -1) throw invalid();
      out += " ";
      continue;
    }
    if (c === "/" && raw[i + 1] === "*") {
      i = raw.indexOf("*/", i + 2);
      if (i === -1) throw invalid();
      i++;
      out += " ";
      continue;
    }
    if (c === '"') quoted = true;
    if (c === "[" || c === "{") depth++;
    if (c === "]" || c === "}") {
      if (out[last] === ",") out = out.slice(0, last);
      depth--;
    }
    if (c === "." && /[0-9]/.test(raw[i + 1]) && /[:,\[-]/.test(out[last])) out += "0";
    if (!/\s/.test(c)) last = out.length;
    out += c;
    if (!depth) {
      if (/[\[\]{}]/.test(raw.slice(i + 1))) throw invalid();
      try {
        return JSON.parse(out);
      } catch (e) {
        const at = /position (\d+)/.exec(e instanceof Error ? e.message : "");
        if (!at) throw invalid();
        const lines = out.slice(0, Number(at[1])).split("\n");
        throw Error(t('JSON {0}행 {1}열에서 형식을 확인하세요.', lines.length, (lines.at(-1)!.length + 1)));
      }
    }
  }
  throw Error(t('JSON 응답이 끝나기 전에 잘렸습니다. 작은 단위로 나누거나 누락된 부분을 직접 채워 주세요.'));
}
/** Convert only unambiguous object-key / array-index notations. The normal
 * path allowlist and selected-layer check still run on the converted path. */
export function canonicalPath(key: unknown) {
  if (
    Array.isArray(key) &&
    key.length > 0 &&
    key.length <= 40 &&
    key.every((k) => (typeof k === "string" && /^[a-zA-Z0-9_-]+$/.test(k)) || (Number.isSafeInteger(k) && k >= 0))
  )
    return "/" + key.join("/");
  if (typeof key !== "string" || key.startsWith("/") || key.length > 550) return key;
  if (!/^(?:\$\.)?[A-Za-z]\w*(?:\.(?:\w+|-)|\[(?:\d+|-)\])*$/.test(key)) return key;
  return (
    "/" +
    key
      .replace(/^\$\./, "")
      .replace(/\[(\d+|-)\]/g, "/$1")
      .replaceAll(".", "/")
  );
}
