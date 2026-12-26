import { t } from "../i18n/index.js";
import type {NaturalKind, NaturalSymbol, NaturalSymbolsMark} from "./natural-types.js";
import {naturalFrame, naturalLayout, vegetation} from "./natural-geometry.js";
import {scienceSheet, nextId} from "../science-edit.js";
import type {Path} from "../workspace/figure-path.js";

export function makeNatural(cx: number, cy: number, k = 1): NaturalSymbolsMark {
  const items: NaturalSymbol[] = [
    {
      id: "pine",
      kind: "conifer",
      x: -83 * k,
      y: 0,
      width: 48 * k,
      height: 91 * k,
      repeat: {count: 3, dx: 39 * k, dy: 0},
    },
    {id: "oak", kind: "broadleaf", x: 51 * k, y: 7 * k, width: 49 * k, height: 77 * k},
    {id: "low", kind: "shrub", x: 92 * k, y: 30 * k, width: 32 * k, height: 31 * k},
  ];
  return {type: "naturalSymbols", x: cx, y: cy, items, fontSize: 19 * k, strokeWidth: k};
}

export function naturalPart(m: NaturalSymbolsMark, key: string) {
  if (key === "diagram") return {kind: "diagram", i: 0};
  const found = /^(items|outline):(\d+)$/.exec(key);
  if (!found) return;
  const [, kind, index] = found,
    q = m.items[+index];
  if (q && (kind === "items" || (q.outline && (q.kind === "grain" || q.kind === "mineral")))) return {kind, i: +index};
}
export function removeNaturalPart(m: NaturalSymbolsMark, key: string) {
  const part = naturalPart(m, key);
  if (!part || part.kind !== "items" || m.items.length === 1) return m;
  return {...m, items: m.items.filter((_, i) => i !== part.i)};
}

export const usedNatural = (m: NaturalSymbolsMark) => m.items.reduce((n, q) => n + (q.repeat?.count ?? 1), 0);
export const limitNatural = (m: NaturalSymbolsMark, i: number) =>
  Math.min(256, 2500 - usedNatural(m) + (m.items[i]?.repeat?.count ?? 1));

export function addNatural(m: NaturalSymbolsMark, kind: NaturalKind, source?: number) {
  const fs = m.fontSize ?? 22,
    proto = source === undefined ? undefined : m.items[source];
  const count = proto?.repeat?.count ?? 1;
  if (usedNatural(m) + count > 2500) return m;
  const width = fs * (kind === "grain" ? 1.42 : kind === "mountain" ? 2.86 : 2.3);
  const height =
    fs * (kind === "grain" ? 1.1 : kind === "mountain" ? 1.75 : kind === "shrub" ? 2 : vegetation(kind) ? 4.4 : 2);
  const item: NaturalSymbol = proto
    ? {...structuredClone(proto), x: proto.x + fs, y: proto.y + fs}
    : {kind, id: "", x: 0, y: 0, width, height, seed: m.items.length + 1};
  item.id = nextId(m.items, "s");
  delete item.group;
  return {...m, items: [...m.items, item]};
}
export function explodeNatural(m: NaturalSymbolsMark, i: number) {
  const q = m.items[i];
  if (!q?.repeat) return m;
  const taken = new Set(m.items.map((q) => q.id));
  let id = 1;
  const symbols = Array.from({length: q.repeat.count}, (_, j) => {
    const {x, y, seed} = naturalFrame(q, j);
    const s = {...structuredClone(q), x, y, seed};
    delete s.repeat;
    if (j) {
      while (taken.has("s" + id)) id++;
      s.id = "s" + id++;
      delete s.label;
    }
    return s;
  });
  return {...m, items: [...m.items.slice(0, i), ...symbols, ...m.items.slice(i + 1)]};
}
export function naturalSheet(m: NaturalSymbolsMark, base: Path) {
  return scienceSheet(
    m.items,
    [...base, "items"],
    [
      {key: "id", name: "ID", locked: true},
      {key: "kind", name: t("종류"), locked: true},
      {key: "x", name: "X", numeric: true},
      {key: "y", name: "Y", numeric: true},
      {key: "width", name: t("폭"), numeric: true},
      {key: "height", name: t("높이"), numeric: true},
      {key: "angle", name: t("각도"), numeric: true, optional: true},
      {key: "group", name: t("묶음"), optional: true},
      {key: "seed", name: t("모양 번호"), numeric: true, optional: true},
    ],
    (items) => {
      for (const q of items) {
        if (q.width <= 0 || q.height <= 0) throw Error(t('폭과 높이는 양수여야 합니다.'));
        if (q.seed !== undefined && !Number.isSafeInteger(q.seed)) throw Error(t('모양 번호는 정수로 입력하세요.'));
        if (q.group !== undefined && !q.group.trim()) throw Error(t('묶음 이름에 공백만 입력할 수 없습니다.'));
      }
      naturalLayout({...m, items});
    },
  );
}
