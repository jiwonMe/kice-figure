import { t } from "../i18n/index.js";
import {legendSymbols} from "./key-geometry.js";
import type {SymbolLegendMark} from "./key-types.js";
import type {Path} from "../workspace/figure-path.js";
import {nextId, scienceSheet} from "../science-edit.js";

export function keyPart(m: SymbolLegendMark, key: string) {
  if (key === "legend") return {kind: key, i: 0} as const;
  if (!key.startsWith("entries:")) return;
  const i = m.entries.findIndex((r) => r.id === key.slice(8));
  if (i >= 0) return {kind: "entries", i} as const;
}
export function removeKeyPart(m: SymbolLegendMark, key: string) {
  const part = keyPart(m, key);
  if (part?.kind !== "entries" || m.entries.length === 1) return m;
  return {...m, entries: m.entries.filter((_, j) => j !== part.i)};
}
export function addKeyEntry(m: SymbolLegendMark) {
  const id = nextId(m.entries, "K");
  const next = {...m, entries: [...m.entries, {id, symbol: "circle" as const, text: "새 항목"}]};
  return {next, key: "entries:" + id};
}
export function moveKeyEntry(m: SymbolLegendMark, from: number, to: number) {
  const entries = [...m.entries];
  if (from !== to) entries.splice(to, 0, ...entries.splice(from, 1));
  return entries;
}
export function keySheet(m: SymbolLegendMark, base: Path) {
  return scienceSheet(
    m.entries,
    [...base, "entries"],
    [
      {key: "id", name: "항목", locked: true},
      {key: "symbol", name: "기호"},
      {key: "prefix", name: "수식", optional: true},
      {key: "text", name: "설명"},
      {key: "size", numeric: true, name: "크기", optional: true},
      {key: "firstBadge", name: "시작 번호", optional: true},
      {key: "lastBadge", name: "마지막 번호", optional: true},
      {key: "letters", name: "문자 범위", optional: true},
    ],
    (items) => {
      for (const e of items) {
        if (!Object.hasOwn(legendSymbols, e.symbol)) throw Error(t('{0} 기호를 찾을 수 없습니다.', e.symbol));
        if ((e.size ?? 1) <= 0) throw Error(t('기호 크기는 양수입니다.'));
      }
    },
  );
}
