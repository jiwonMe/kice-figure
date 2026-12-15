import type {MapSheet} from "./data.js";
import {sheetTitles} from "./data.js";
import type {TableMark, TableCell, TableRow} from "../../charts/table-types.js";
import type {MapBox} from "../map-labels.js";
import {printLabelWidth} from "../../print/typography.js";
import {hasCardMarkup} from "../../diagrams/card-text.js";

const cell = (value: string | undefined) => value ?? "";
function grid(sheet: MapSheet, symbols: string[]) {
  const {ids, fields, kind, answers} = sheet;
  const titles = fields.map((f) => f.label);
  if (kind === "trip")
    return [
      ["일정", titles[0], "방문 지역"],
      ...ids.map((id, i) => [i + 1 + "일 차", cell(fields[0].cells[id]), answers ? "" : symbols[i]]),
    ];
  if (kind === "matrix")
    return [["구분", ...symbols], ...fields.map((f) => [f.label, ...ids.map((id) => cell(f.cells[id]))])];
  return [["구분", ...titles], ...ids.map((id, i) => [symbols[i], ...fields.map((f) => cell(f.cells[id]))])];
}

/** Keep intentional line breaks and never cut an inline answer box. */
function wrapCell(text: string, max: number, fs: number) {
  if (hasCardMarkup(text)) return text;
  const lines: string[] = [];
  for (const line of text.split("\n")) {
    let row = "";
    for (const part of line.match(/\S+\s*|\s+/gu) ?? []) {
      if (row.trim() && printLabelWidth((row + part).trimEnd(), fs) > max) {
        lines.push(row.trimEnd());
        row = "";
      }
      row += part;
    }
    lines.push(row.trimEnd());
  }
  return lines.join("\n");
}

/** Native table rows remain editable after placing the finished sheet. */
export function sheetTable(sheet: MapSheet, symbols: string[], box: MapBox, nominal: number): TableMark {
  const data = grid(sheet, symbols);
  const trip = sheet.kind === "trip",
    matrix = sheet.kind === "matrix";
  const {width, height} = box;
  const n = data[0].length;
  const first = trip
    ? 0.167
    : matrix
      ? Math.min(0.36, Math.max(0.19, 1.8 / (n + 0.8)))
      : Math.min(0.265, 1 / (n + 0.75));
  const widths = trip
    ? [first * width, width * (1 - first - 0.217), 0.217 * width]
    : [first * width, ...Array(n - 1).fill((width * (1 - first)) / (n - 1))];
  let size = Math.min(nominal, width / (trip ? 17 : n * 2.35), height / (data.length * 1.98));
  let rows: TableRow[] = [];
  let used = 0;
  for (let iteration = 0; iteration < 7; iteration++) {
    rows = data.map((source, i) => {
      let count = 1;
      const cells: TableCell[] = source.map((value, j) => {
        const text = j === 0 && !matrix ? value : wrapCell(value, widths[j] - size * 0.8, size);
        count = Math.max(count, text.split("\n").length);
        if (trip && i && j === 2 && sheet.answers)
          return {text: "", answerLine: {dy: size * 0.51, strokeWidth: size * 0.046, inset: widths[j] * 0.13}};
        if (trip && i && j === 1 && text) return {text, align: "left" as const};
        return text;
      });
      return {
        cells,
        height: size * Math.max(trip && i ? 2.65 : 1.93, 1.28 * count + 0.53),
        ...(!i && {fill: "#e6e6e6"}),
      };
    });
    used = rows.reduce((sum, r) => sum + r.height!, 0);
    if (used <= height + 1e-6) break;
    if (iteration === 6) {
      const factor = height / used;
      size *= factor;
      for (const row of rows) row.height! *= factor;
      used = height;
    } else size *= Math.max(0.76, (height / used) * 0.994);
  }
  const table: TableMark = {
    type: "table",
    name: sheetTitles[sheet.kind],
    x: box.x,
    y: box.y + (height - used) / 2,
    columns: widths.map((width) => ({width})),
    rows,
    rowHeight: size * 1.93,
    fontSize: size,
    lineHeight: size * 1.28,
    fit: true,
    padding: size * 0.35,
    strokeWidth: nominal * 0.051,
  };
  return table;
}
