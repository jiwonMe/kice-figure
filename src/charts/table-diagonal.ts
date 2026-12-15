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
  if (d.bend != null) {
    const room = Math.max(1, w * (1 - 2 * d.bend) - px * 2);
    if (d.fit !== false) {
      for (const [i, text] of texts.entries()) {
        const width = Math.max(0.1, ...text.split("\n").map((line) => printLabelWidth(line, 20) / 20));
        const depth = 1 + (lineCount[i] - 1) * 1.1;
        size = Math.min(size, room / width, Math.max(1, h / 2 - 2 * py) / depth);
      }
    }
    const lineHeight = size * 1.1;
    const labels = texts.map((text, i) => {
      const center = h * (i ? 0.75 : 0.25) + dy;
      return {
        text,
        align: "center" as const,
        x: w / 2 + dx,
        y: center - ((lineCount[i] - 1) * lineHeight) / 2,
        center,
        width: room,
      };
    });
    return {size, lineHeight, labels};
  }
  if (d.fit !== false) {
    texts.forEach((text, i) => {
      if (!text) return;
      const room = w * (1 - py / h) - px - Math.min(2, w * 0.045);
      const lines = text.split("\n");
      // Opposite corners can share vertical space. Reserve only the part
      // of each line that actually approaches the oblique divider.
      size = Math.min(size, (h - 2 * py) / (1 + (lines.length - 1) * 1.1));
      for (const [n, line] of lines.entries()) {
        if (!line.trim()) continue;
        const depth = 1 + (i === 0 ? n : lines.length - 1 - n) * 1.1;
        const width = printLabelWidth(line, 20) / 20;
        size = Math.min(size, room / (width + (w * depth) / h));
      }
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
      width: Math.max(1, w * (1 - (py + size) / h) - px),
    };
  });
  return {size, lineHeight, labels};
}

export function diagonalHalf(d: TableDiagonal, u: number, v: number): 0 | 1 {
  const x = d.direction === "up" ? 1 - u : u;
  const r = d.bend;
  const y = r == null ? x : !r ? 0.5 : x < r ? x / (2 * r) : x > 1 - r ? 1 - (1 - x) / (2 * r) : 0.5;
  return v > y ? 1 : 0;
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
  if (d.bend != null) {
    const left = x + w * d.bend,
      right = x + w * (1 - d.bend);
    const path =
      "M" +
      x +
      "," +
      (up ? y + h : y) +
      "L" +
      left +
      "," +
      (y + h / 2) +
      "H" +
      right +
      "L" +
      (x + w) +
      "," +
      (up ? y : y + h);
    marks.push({
      type: "path",
      encode: {
        update: {
          path: val(path),
          stroke: val(stroke),
          strokeWidth: val(d.strokeWidth ?? strokeWidth),
          strokeJoin: val("round"),
          fill: val("transparent"),
        },
      },
    });
  } else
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
