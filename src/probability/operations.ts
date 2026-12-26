import { t as tr } from "../i18n/index.js";
import type {Kit, Token, Shade} from "./types.js";
import {changeItems, flipItem, arrange, reshape, setCount, pack, reflow} from "./edit.js";
import {kitLayout, round} from "./layout.js";

export function colorItems(m: Kit, ids: readonly number[], shade?: Shade): Kit {
  return changeItems(m, ids, (q) => {
    const next = {...q};
    if (shade) next.shade = shade;
    else delete next.shade;
    return next;
  });
}
export function duplicateItems(m: Kit, ids: readonly number[]): Kit | undefined {
  const n = m.items.length;
  if (n + ids.length > 100 || !ids.length || ids.some((i) => !m.items[i])) return;
  const grown = setCount(m, n + ids.length);
  return {
    ...grown,
    items: grown.items.map((q, i) => {
      if (i < n) return q;
      const {dx, dy, ...copy} = m.items[ids[i - n]];
      return copy;
    }),
  };
}
export const kitEdits = {
  turn: "의자 180° 돌리기",
  flip: "앞뒷면 뒤집기",
  swap: "두 자리 바꾸기",
  reset: "개별 위치·크기 초기화",
  number: "1부터 번호 매기기",
  clear: "내용 지우기",
  fit: "용기 안에 맞추기",
  straighten: "흐트러진 간격 정돈",
  reverse: "순서 뒤집기",
} as const;
export type KitAction = keyof typeof kitEdits;
export function applyKitAction(m: Kit, ids: readonly number[], action: KitAction): Kit {
  const targets = ids.length ? ids : m.items.map((_, i) => i);
  switch (action) {
    case "fit":
      return pack(m);
    case "straighten":
      return arrange(m, m.layout === "ring" ? "ring" : "grid", m.columns);
    case "number":
      return changeItems(m, targets, (q, i) => ({...q, text: String(targets.indexOf(i) + 1)}));
    case "clear":
      return changeItems(m, targets, (q) => ({...q, text: ""}));
    case "flip":
      return changeItems(m, targets, (q) => flipItem(m.kind, q));
    case "turn":
      return changeItems(m, targets, (q) => ({...q, angle: oppositeAngle(q.angle ?? 0)}));
    case "reset":
      return changeItems(m, targets, (q) => {
        const {dx, dy, size, fontSize, angle, ...rest} = q;
        return rest;
      });
    case "swap":
    case "reverse":
      return changeItems(m, targets, (q, i) => {
        const {dx, dy, angle, size, fontSize, ...next} = m.items[targets[targets.length - 1 - targets.indexOf(i)]];
        const {text, caption, back, shade, ...at} = q;
        return {...at, ...next};
      });
  }
}
const oppositeAngle = (angle: number) => round((((angle % 360) + 360) % 360) - 180);
export function kitActions(m: Kit, ids: readonly number[]) {
  const actions: KitAction[] = [];
  if (m.kind === "chair") actions.push("turn");
  if (m.kind === "coin" || m.kind === "card" || m.kind === "tile") actions.push("flip");
  if (ids.length === 2) actions.push("swap");
  if (ids.length > 2 || (!ids.length && m.items.length > 1)) actions.push("reverse");
  if (m.kind !== "die" && m.kind !== "coin" && m.items.length) actions.push("number", "clear");
  if (ids.length) actions.push("reset");
  if (m.container === "bag" || m.container === "box") actions.push("fit");
  else if (!ids.length && m.items.length) actions.push("straighten");
  return actions;
}
export function kitText(m: Kit) {
  const {cols} = kitLayout(m);
  return m.items.map((q, i) => (i === 0 ? "" : i % cols === 0 ? "\n" : "\t") + (q.text ?? "")).join("");
}
/** TSV preserves explicit blank positions in spreadsheets and repeated numbers.
 * A final line break added by the clipboard is not an extra row. */
export function pasteKit(m: Kit, value: string): Kit {
  const raw = value.replaceAll("\r", "").replace(/\n$/, "");
  const data = raw
    .split("\n")
    .map((s) => s.split(s.includes("\t") ? "\t" : s.includes(",") ? "," : /\s+/).map((t) => t.trim()));
  const columns = Math.max(1, ...data.map((row) => row.length));
  const n = data.length * columns;
  if (n > 100) throw new Error(tr('한 배열에 최대 100칸까지 넣을 수 있습니다.'));
  const old = kitLayout(m);
  // Keep an incomplete final row when editing a list or an existing pouch.
  const count = (data.length - 1) * columns + data.at(-1)!.length;
  const grid = columns !== old.cols ? reshape(m, data.length, columns) : m;
  const items: Token[] = Array.from({length: count}, (_, i) => ({
    ...grid.items[i],
    text: data[Math.floor(i / columns)][i % columns] ?? "",
  }));
  const next = {...m, items};
  if (m.items.length === count && old.cols === columns) return next;
  if (m.container === "box" || m.container === "bag") return pack(next, columns);
  return reflow({...next, layout: m.layout === "loose" ? "grid" : m.layout}, columns);
}
