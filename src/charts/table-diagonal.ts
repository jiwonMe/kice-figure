import type {Mark} from "vega";
import {bindText} from "../print/text-source.js";
import {printLabelWidth} from "../print/typography.js";
import type {TableDiagonal, TableCell, TableStyle} from "./table-types.js";

export function diagonalOf(cell: TableCell) {
  return typeof cell === "object" && "diagonal" in cell ? cell.diagonal : undefined;
}

// One field per cell for spreadsheet and clipboard round trips. An ordinary
// backslash in either label is escaped, so even a path survives a paste.
export function diagonalText(d: TableDiagonal) {
  return [d.top, d.bottom].map((v) => String(v).replaceAll("\\", "\\\\")).join(" \\ ");
}
export function readDiagonal(text: string, previous: TableDiagonal): TableDiagonal {
  if (text === diagonalText(previous)) return previous;
  const parts = text.split(" \\ ");
  if (parts.length === 1) return {...previous, top: text, bottom: text ? previous.bottom : ""};
  const [top, ...tail] = parts;
  return {...previous, top: top.replaceAll("\\\\", "\\"), bottom: tail.join(" \\ ").replaceAll("\\\\", "\\")};
}

type Box = {w: number; h: number} & TableStyle;

/** Fit a common type size inside both triangular safe areas. Width available
 * at the line farthest from the corner decreases linearly with its depth. */
export function diagonalLayout({w, h, fontSize = 18, padding = 4, dx = 0, dy = 0}: Box, d: TableDiagonal) {
  const px = Math.min(w * 0.18, padding);
  const py = Math.min(h * 0.16, d.insetY ?? Math.min(h * 0.07, fontSize * 0.2));
  const texts = [String(d.top), String(d.bottom)];
  const lineCount = texts.map((v) => v.split("\n").length);
  let size = fontSize;
  if (d.fit !== false) {
    texts.forEach((text, i) => {
      if (!text) return;
      const width = Math.max(...text.split("\n").map((line) => printLabelWidth(line, 20) / 20));
      const depth = 1 + (lineCount[i] - 1) * 1.1;
      const room = w * (1 - py / h) - px - Math.min(2, w * 0.045);
      size = Math.min(size, (h * 0.5 - py) / depth, room / (width + (w * depth) / h));
    });
  }
  const lineHeight = size * 1.1;
  const labels = texts.map((text, i) => {
    const right = d.direction === "up" ? i === 1 : i === 0;
    const block = size + (lineCount[i] - 1) * lineHeight;
    const top = i === 0 ? py : h - py - block;
    return {
      text,
      align: right ? ("right" as const) : ("left" as const),
      x: (right ? w - px : px) + dx,
      y: top + size / 2 + dy,
      center: top + block / 2 + dy,
      width: Math.max(1, w * (1 - (py + block) / h) - px),
    };
  });
  return {size, lineHeight, labels};
}

export function diagonalHalf(d: TableDiagonal, u: number, v: number): 0 | 1 {
  return v > (d.direction === "up" ? 1 - u : u) ? 1 : 0;
}

const val = <const T>(value: T) => ({value});
export function drawDiagonal(
  marks: Mark[],
  box: Box & {x: number; y: number},
  d: TableDiagonal,
  stroke = "black",
  strokeWidth = 1,
) {
  const {x, y, w, h, font} = box;
  const {labels, size, lineHeight} = diagonalLayout(box, d);
  const up = d.direction === "up";
  marks.push({
    type: "rule",
    encode: {
      update: {
        x: val(x),
        x2: val(x + w),
        y: val(y + (up ? h : 0)),
        y2: val(y + (up ? 0 : h)),
        stroke: val(stroke),
        strokeWidth: val(d.strokeWidth ?? strokeWidth),
      },
    },
  });
  for (const [i, label] of labels.entries()) {
    marks.push({
      type: "text",
      encode: {
        update: {
          x: val(x + label.x),
          y: val(y + label.y),
          align: val(label.align),
          baseline: val("middle"),
          text: val(label.text),
          lineBreak: val("\n"),
          lineHeight: val(lineHeight),
          fontSize: val(size),
          ...(font && {font: val(font)}),
        },
      },
    });
    bindText(marks, marks.length - 1, d, i === 0 ? "top" : "bottom");
  }
}
