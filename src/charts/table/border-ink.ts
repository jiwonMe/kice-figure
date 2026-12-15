import type {Mark} from "vega";
import type {BorderSide, TableBorder, TableBorders, TableMark} from "../table-types.js";

export type BorderCell = {x: number; y: number; w: number; h: number; borders?: TableBorders};
type Edge = {rule: TableBorder; length: number};

/** Collapse shared boundaries before painting. A shorter edge at a T junction
 * can override part of a merged neighbour without losing the rest of the rule. */
export function borderInk(mark: TableMark, cells: BorderCell[], xs: number[], ys: number[]): Mark[] {
  const keyOf = (x: number) => Math.round(x * 1e7);
  const paths = new Map<string, {path: string; color: string; width: number; style: TableBorder["style"]}>();
  const def: TableBorder = {};
  for (const horizontal of [true, false]) {
    const lines = horizontal ? ys : xs,
      points = horizontal ? xs : ys;
    const index = new Map(points.map((x, i) => [x, i]));
    const edges = new Map<number, Map<number, Edge>>();
    function collect(at: number, start: number, size: number, rule: TableBorder = def) {
      const on = edges.get(keyOf(at)) ?? new Map<number, Edge>();
      edges.set(keyOf(at), on);
      for (let i = index.get(start)!; i + 1 < points.length && points[i] < start + size - 1e-7; i++) {
        const prev = on.get(i);
        if (!prev || prev.rule === def || (rule !== def && size < prev.length)) on.set(i, {rule, length: size});
      }
    }
    const side: BorderSide = horizontal ? "top" : "left",
      other: BorderSide = horizontal ? "bottom" : "right";
    for (const c of cells) {
      const [at, end, start, len] = horizontal ? [c.y, c.y + c.h, c.x, c.w] : [c.x, c.x + c.w, c.y, c.h];
      collect(at, start, len, c.borders?.[side]);
      collect(end, start, len, c.borders?.[other]);
    }
    function segment(at: number, a: number, b: number, rule: TableBorder) {
      const style = rule.style ?? "solid",
        width = rule.width ?? mark.strokeWidth ?? 1,
        color = rule.color ?? mark.stroke ?? "black";
      if (style === "none" || !width) return;
      const key = JSON.stringify([style, width, color]);
      const entry = paths.get(key) ?? {path: "", color, width, style};
      const line = (n: number) => (horizontal ? "M" + a + "," + n + "H" + b : "M" + n + "," + a + "V" + b);
      entry.path += style === "double" ? line(at - width * 1.35) + line(at + width * 1.35) : line(at);
      paths.set(key, entry);
    }
    for (const at of lines) {
      const row = edges.get(keyOf(at));
      if (!row) continue;
      let start = 0,
        rule: TableBorder | undefined;
      for (let i = 0; i < points.length; i++) {
        const next = row.get(i)?.rule;
        if (
          next === rule ||
          (next && rule && next.style === rule.style && next.width === rule.width && next.color === rule.color)
        )
          continue;
        if (rule) segment(at, points[start], points[i], rule);
        start = i;
        rule = next;
      }
    }
  }
  return [...paths.values()].map(({path, color, width, style}) => ({
    type: "path",
    encode: {
      update: {
        path: {value: path},
        stroke: {value: color},
        fill: {value: null},
        strokeWidth: {value: width},
        strokeCap: {value: style === "dotted" ? "round" : "square"},
        ...(style === "dotted" || style === "dashed"
          ? {strokeDash: {value: style === "dashed" ? [4 * width, 3 * width] : [0.01 * width, 2.9 * width]}}
          : {}),
      },
    },
  }));
}
