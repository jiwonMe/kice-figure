import {kitLayout, round} from "./layout.js";
import type {Kit, Token} from "./types.js";
import {indexLabels, type IndexAxis} from "./presets.js";

const range = (n: number, lo = 1, hi = 100) => Math.min(hi, Math.max(lo, Math.round(n)));
/** Keep deliberate differences in size when the whole set is resized. */
export function resizeTokens(m: Kit, size: number): Kit {
  if (size === m.size) return m;
  const ratio = size / m.size;
  return {
    ...m,
    size,
    items: m.items.map((q) => (q.size === undefined ? q : {...q, size: Math.max(0.001, round(q.size * ratio))})),
  };
}
const fresh = (m: Kit, i: number): Token =>
  m.kind === "coin"
    ? {text: "오백원", caption: "앞면"}
    : m.items.length && m.items.every((a, j) => a.text === String(j + 1))
      ? {text: String(i + 1)}
      : {};
const restore = (q: Token) => {
  const {dx, dy, ...other} = q;
  return other;
};
function syncIndexes(m: Kit) {
  const {cols, rows} = kitLayout(m);
  function labels(axis: IndexAxis, n: number) {
    const list = m[axis];
    if (!list) return;
    const all = indexLabels(axis, n);
    const pattern = list[0]?.text;
    return all.map(
      (q, i) => list[i] ?? (pattern && /^1번째/.test(pattern) ? {text: pattern.replace(/^1/, String(i + 1))} : q),
    );
  }
  return {
    ...m,
    ...(m.rowLabels && {rowLabels: labels("rowLabels", rows)}),
    ...(m.columnLabels && {columnLabels: labels("columnLabels", cols)}),
  };
}
/** Change table dimensions without wrapping a value from one row into another. */
export function reshape(m: Kit, rows: number, cols: number): Kit {
  const old = kitLayout(m);
  cols = range(cols);
  rows = range(rows, 1, Math.floor(100 / cols));
  const items = Array.from({length: rows * cols}, (_, i) => {
    const c = i % cols,
      r = Math.floor(i / cols);
    return (c < old.cols && m.items[r * old.cols + c]) || {};
  });
  return syncIndexes({...m, items, columns: cols, layout: "grid"});
}
export function setCount(m: Kit, count: number): Kit {
  count = range(count, m.container === "box" || m.container === "bag" ? 0 : 1);
  const old = m.items.length;
  const items = Array.from({length: count}, (_, i) => m.items[i] ?? fresh(m, i));
  let next = {...m, items};
  if (m.columns && m.columns === old && m.container !== "bag" && m.container !== "box")
    next.columns = Math.max(1, count);
  if (count > old && (m.container === "bag" || m.container === "box")) return pack(next);
  if (count > old && m.layout === "loose") return arrange(next, "grid", Math.ceil(Math.sqrt(count)));
  return syncIndexes(next);
}
export function reflow(m: Kit, columns: number): Kit {
  return syncIndexes({...m, columns: range(columns, 1, m.items.length || 1)});
}
export function arrange(m: Kit, layout: NonNullable<Kit["layout"]>, columns?: number): Kit {
  const l = kitLayout(m);
  if (layout === "loose")
    return {...m, layout, items: l.cells.map((c) => ({...c.item, dx: round(c.x - l.ox), dy: round(c.y - l.oy)}))};
  const next = {...m, layout, items: m.items.map(restore)};
  if (layout === "ring") {
    const r = m.container === "table" ? l.width / 2 + m.size * 0.86 : 1.25 * m.size;
    return {
      ...next,
      radius: m.radius ?? round(Math.max(r, (m.size * 0.66) / Math.sin(Math.PI / Math.max(2, m.items.length)))),
    };
  }
  if (m.container === "bag" || m.container === "box") return pack(next, columns);
  return reflow(next, columns ?? m.columns ?? m.items.length);
}
/** Keep a margin for the neck of the pouch and the sides of a slanted box.
 * Prefer the largest legible cells, then the fewest unused spaces. */
export function pack(m: Kit, columns?: number): Kit {
  const l = kitLayout(m),
    {width: w, height: h, aspect: a, depthY, depthX} = l;
  const n = Math.max(1, m.items.length),
    bin = m.container === "box";
  const min = columns ? range(columns, 1, n) : 1,
    max = columns ? min : n;
  const W = bin ? w * 0.93 : w * 0.71,
    H = bin ? depthY * 0.89 : h * 0.5;
  let cols = min,
    size = 0,
    score = 0;
  for (let c = min; c <= max; c++) {
    const rows = Math.ceil(n / c);
    const width = Math.min(W / (c * 1.18 - 0.18), H / (rows * a + (rows - 1) * 0.18));
    const rank = width * (1 - (0.07 * (c * rows - n)) / n);
    if (rank > score) {
      score = rank;
      size = width;
      cols = c;
    }
  }
  size = round(Math.min(size, m.size));
  const rows = Math.ceil(n / cols);
  const gapX = round(Math.min(size * 0.42, (W - cols * size) / Math.max(1, cols - 1)));
  const gapY = round(Math.min(size * 0.36, (H - rows * size * a) / Math.max(1, rows - 1)));
  const skew = bin ? round((-depthX * (a * size + gapY)) / depthY) : 0;
  return syncIndexes({
    ...m,
    columns: cols,
    layout: "grid",
    centerLast: true,
    size,
    skew,
    gapX,
    gapY,
    items: m.items.map((q) => {
      const {size, ...rest} = restore(q);
      return rest;
    }),
    offsetX: bin ? round(depthX / 2) : 0,
    offsetY: bin ? -round((h + depthY) / 2) : round(h * 0.16),
  });
}
export function changeItems(m: Kit, ids: readonly number[], fn: (item: Token, i: number) => Token): Kit {
  const set = new Set(ids);
  return {...m, items: m.items.map((q, i) => (set.has(i) ? fn(q, i) : q))};
}
export function flipItem(kind: Kit["kind"], q: Token): Token {
  const back = !q.back;
  if (kind === "coin") {
    const text = !q.text || q.text === "오백원" || q.text === "500" ? (back ? "500" : "오백원") : q.text;
    const caption = q.caption === "앞면" || q.caption === "뒷면" ? (back ? "뒷면" : "앞면") : q.caption;
    return {...q, back, text, ...(caption !== undefined && {caption})};
  }
  return {...q, back};
}
export function deleteItem(m: Kit, i: number): Kit {
  if (!m.items[i]) return m;
  if (m.items.length === 1 && (!m.container || m.container === "none")) return {...m, items: [{}]};
  return syncIndexes({...m, items: m.items.filter((_, j) => i !== j)});
}
export const itemId = (i: number) => "item:" + i;
export const itemIndex = (id?: string) => (id && /^item:\d+$/.test(id) ? Number(id.slice(5)) : -1);
