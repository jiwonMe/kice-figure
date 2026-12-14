import type {Mark} from "vega";
import type {TableCell, TableStyle} from "./table-types.js";
import {textLines} from "../diagrams/card-layout.js";
import {paintCardLine} from "../diagrams/card.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {bindText} from "../print/text-source.js";
import {hasCardMarkup} from "../diagrams/card-text.js";

type Bounds = {x: number; y: number; w: number; h: number};
type Box = Bounds & TableStyle;

export function plainTableText(cell: TableCell) {
  if (typeof cell !== "object") return String(cell);
  if ("text" in cell) return String(cell.text);
}

export function cellBlankWidth(cell: TableCell, size: number) {
  return (typeof cell === "object" && "text" in cell ? cell.blankWidth : undefined) ?? size * 3.25;
}

/** The answer frames are part of one text field. Respect explicit newlines
 * and cell spans, and shrink the whole row of type instead of clipping a
 * bracket or separating a Korean particle from the word before it. */
export function tableTextLayout(box: Box, cell: TableCell) {
  const text = plainTableText(cell);
  if (!text || !hasCardMarkup(text)) return;
  const fs = box.fontSize ?? 18;
  const padding = Math.min(box.padding ?? 4, box.w * 0.45);
  const available = box.w - 2 * padding;
  const leading = box.lineHeight ?? fs * 1.15;
  const width = cellBlankWidth(cell, fs);
  const style = typeof cell === "object" && "text" in cell && cell.justify ? "justify" : (box.align ?? "center");
  const {lines} = textLines(
    text,
    fs,
    {
      width: available,
      blankWidth: width,
      wrap: false,
      align: style,
      font: box.font === "kice:serif" ? "kice:serif" : "kice:gothic",
    },
    available,
  );
  const hasBox = lines.some((line) => line.runs.some((r) => r.blank));
  const step = hasBox ? Math.max(leading, fs * 1.36) : leading;
  const neededHeight = step * (lines.length - 1) + fs * (hasBox ? 1.31 : 1.14);
  const neededWidth = lines.reduce((n, l) => Math.max(n, l.width), 1);
  const scale = Math.min(1, available / neededWidth, (box.h * 0.96) / neededHeight);
  const size = fs * scale;
  const blanks: Bounds[] = [];
  const rows = lines.map((line, i) => {
    const runs = line.runs.map((r) => ({...r, gap: r.gap * scale, width: r.width * scale}));
    const w = line.width * scale;
    const x =
      box.x +
      (box.dx ?? 0) +
      (style === "center" ? (box.w - w) / 2 : style === "right" ? box.w - padding - w : padding);
    const y = box.y + (box.dy ?? 0) + box.h / 2 + (i - (lines.length - 1) / 2) * step * scale;
    let u = x;
    for (const r of runs) {
      u += r.gap;
      if (r.blank) blanks.push({x: u, y: y - size * 0.655, w: r.width, h: size * 1.31});
      u += r.width;
    }
    return {x, y, runs, width: w};
  });
  return {size, rows, blanks, scale, width};
}

export function drawTableText(
  marks: Mark[],
  box: Box,
  contents: TableCell[],
  index: number,
  stroke = "#111111",
  sw = 1,
) {
  const cell = contents[index];
  const q = tableTextLayout(box, cell);
  if (!q) return false;
  const p = new DiagramPainter(sw);
  for (const row of q.rows)
    paintCardLine(p, row, row.x, row.y, q.size, sw, stroke, undefined, box.font || "kice:gothic");
  const structured = typeof cell === "object";
  bindText(p.marks, 0, structured ? cell : contents, structured ? "text" : index);
  marks.push(...p.marks);
  return true;
}
