import type {Mark} from "vega";
import type {TableChoices, TableMark} from "../table-types.js";

export const choiceStart = (style: TableChoices) => (style.header === false ? 0 : 1);
export function choiceNumber(style: TableChoices, index: number) {
  const n = index + 1;
  switch (style.numbering) {
    case "parentheses":
      return "(" + n + ")";
    case "number":
      return n + ".";
    case "latin": {
      let s = "";
      for (let a = n; a > 0; a = Math.floor((a - 1) / 26)) s = String.fromCharCode(65 + ((a - 1) % 26)) + s;
      return s;
    }
    default:
      return n <= 20 ? String.fromCharCode(0x245f + n) : "(" + n + ")";
  }
}

/** Work from the same cumulative boundaries as the renderer and the on-page
 * grid so uneven row heights and snapped row boundaries remain aligned. */
export function choiceLayout(table: TableMark, xs: number[], ys: number[]) {
  const style = table.choices;
  if (!style || !table.rows?.length) return;
  const first = choiceStart(style);
  const size = table.fontSize ?? 18;
  const numberSize = style.numberSize ?? size * 0.95;
  const gap = style.numberGap ?? numberSize * 0.7;
  const numbers = table.rows.slice(first).map((_, n) => {
    const row = first + n;
    return {row, label: choiceNumber(style, n), x: -gap, y: (ys[row] + ys[row + 1]) / 2};
  });
  const width = style.underlineWidth ?? size * 2.24;
  const offset = style.underlineOffset ?? size * 0.72;
  const lines =
    first && width > 0
      ? xs.slice(1).map((end, i) => {
          const x = (xs[i] + end) / 2;
          const half = Math.min(width * 0.5, (end - xs[i]) * 0.47);
          return {x: x - half, x2: x + half, y: (ys[0] + ys[1]) / 2 + offset};
        })
      : [];
  return {numbers, numberSize, gap, width, offset, first, lines};
}
const v = <const T>(value: T) => ({value});
export function choiceInk(table: TableMark, xs: number[], ys: number[]) {
  const g = choiceLayout(table, xs, ys);
  const marks: Mark[] = [];
  if (!g) return marks;
  const color = table.stroke ?? "black";
  for (const q of g.numbers) {
    marks.push({
      type: "text",
      encode: {
        update: {
          text: v(q.label),
          x: v(q.x),
          y: v(q.y),
          fill: v(color),
          align: v("center"),
          baseline: v("middle"),
          fontSize: v(g.numberSize),
          ...(table.font && {font: v(table.font)}),
        },
      },
    });
  }
  for (const line of g.lines)
    marks.push({
      type: "rule",
      encode: {
        update: {
          x: v(line.x),
          x2: v(line.x2),
          y: v(line.y),
          stroke: v(color),
          strokeWidth: v(table.strokeWidth ?? 1),
        },
      },
    });
  return marks;
}
