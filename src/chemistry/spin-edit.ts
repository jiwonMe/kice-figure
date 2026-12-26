import { t } from "../i18n/index.js";
import type {OrbitalBoxesMark} from "./spin-types.js";
import {address, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";

export function makeSpin(x: number, y: number, k = 1): OrbitalBoxesMark {
  return {
    type: "orbitalBoxes",
    x: x - 129 * k,
    y: y + 12 * k,
    width: 43 * k,
    height: 41 * k,
    gap: 21.5 * k,
    fontSize: 20 * k,
    groups: [
      {boxes: ["↑↓"], label: {text: "1*s*"}},
      {boxes: ["↑↓"], label: {text: "2*s*"}},
      {boxes: ["↑", "↑", ""], label: {text: "2*p*"}},
    ],
  };
}
export function spinPart(m: OrbitalBoxesMark, key: string) {
  if (key === "diagram" || (key === "label" && m.label)) return {kind: key, i: 0, j: 0, k: 0} as const;
  const [kind, a, b, c] = key.split(":"),
    i = +a,
    j = +b,
    k = +c,
    group = m.groups[i];
  if (!group) return;
  if (kind === "group") return {kind, i, j: 0, k: 0} as const;
  if (group.boxes[j] === undefined) return;
  if (kind === "box") return {kind, i, j, k: 0} as const;
  if (kind === "spin" && group.boxes[j][k]) return {kind, i, j, k} as const;
}
export function removeSpinPart(m: OrbitalBoxesMark, key: string) {
  const part = spinPart(m, key);
  if (!part || part.kind === "diagram") return m;
  const {kind, i, j, k} = part,
    next = structuredClone(m),
    group = next.groups[i];
  if (kind === "label") delete next.label;
  else if (kind === "group" || (kind === "box" && group.boxes.length === 1)) {
    if (next.groups.length === 1) return m;
    next.groups.splice(i, 1);
  } else if (kind === "box") group.boxes.splice(j, 1);
  else group.boxes[j] = group.boxes[j].slice(0, k) + group.boxes[j].slice(k + 1);
  return next;
}
export function flipSpin(m: OrbitalBoxesMark, i: number, j: number, k: number) {
  const value = m.groups[i].boxes[j];
  return value.slice(0, k) + (value[k] === "↑" ? "↓" : "↑") + value.slice(k + 1);
}
export function transferSpin(
  m: OrbitalBoxesMark,
  i: number,
  j: number,
  k: number,
  to: {i: number; j: number},
  at?: number,
) {
  const value = m.groups[i].boxes[j],
    target = m.groups[to.i].boxes[to.j];
  if (!value[k] || (i === to.i && j === to.j) || target.length >= 8) return m;
  const next = removeSpinPart(m, "spin:" + i + ":" + j + ":" + k);
  const index = at ?? target.length;
  next.groups[to.i].boxes[to.j] = target.slice(0, index) + value[k] + target.slice(index);
  return next;
}
export function spinSheet(m: OrbitalBoxesMark, base: Path): Sheet {
  const n = Math.max(...m.groups.map((q) => q.boxes.length));
  return {
    headers: ["묶음", ...Array.from({length: n}, (_, i) => i + 1 + "칸")],
    rows: m.groups.map((g) => [
      {value: g.label?.text ?? ""},
      ...Array.from({length: n}, (_, k) => (k < g.boxes.length ? {value: g.boxes[k]} : undefined)),
    ]),
    write({row, col}, matrix) {
      const next = structuredClone(m.groups);
      matrix.forEach((line, j) =>
        line.forEach((raw, k) => {
          const x = col + k,
            y = row + j,
            where = address(y, x);
          if (x > 64 || y >= 256) throw Error(t('{0} 범위를 확인하세요.', where));
          while (next.length <= y) next.push({boxes: [""]});
          const g = next[y];
          if (!x) {
            if (raw) g.label = {...g.label, text: raw};
            else delete g.label;
            return;
          }
          const value = raw.replace(/[ +]/g, (q) => (q === "+" ? "↑" : "")).replace(/[−-]/g, "↓");
          if (!/^[↑↓]{0,8}$/.test(value)) throw Error(t('{0} ↑, ↓ 또는 +, - 기호를 입력하세요.', where));
          while (g.boxes.length < x) g.boxes.push("");
          g.boxes[x - 1] = value;
        }),
      );
      return [[[...base, "groups"], next]];
    },
    append: () => [
      [
        [...base, "groups"],
        [...m.groups, {boxes: [""]}],
      ],
    ],
    removeRow: m.groups.length > 1 ? (i) => [[[...base, "groups"], m.groups.filter((_, j) => i !== j)]] : undefined,
  };
}
