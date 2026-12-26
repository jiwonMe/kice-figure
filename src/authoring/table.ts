import { t } from "../i18n/index.js";
import type {TableCell, TableMark} from "../charts/table-types.js";
import {printLabelWidth} from "../print/typography.js";
import {ensure} from "./fields.js";
import type {Panel} from "./model.js";

export function gridTable(name: string, data: TableCell[][], headers = 1, left = 0, fs = 18): Panel {
  ensure(data.length && data[0]?.length && data.every((r) => r.length === data[0].length), t('표의 열 수를 맞추세요.'));
  const columns = data[0].map((_, i) => {
    let width = 58;
    for (const r of data) {
      const cell = r[i];
      const title = typeof cell === "object" ? ("text" in cell ? cell.text : "") : cell;
      width = Math.max(
        width,
        ...String(title)
          .split("\n")
          .map((s) => printLabelWidth(s, fs) + 24),
      );
    }
    return {width: Math.ceil(width)};
  });
  const rows = data.map((r, i) => {
    let lines = 1;
    const cells = r.map((cell, j) => {
      const text = typeof cell === "object" ? ("text" in cell ? cell.text : "") : cell;
      lines = Math.max(lines, String(text).split("\n").length);
      const base = typeof cell === "object" ? cell : {text: cell};
      return i < headers || j < left ? {fill: "#eeeeee", ...base} : base;
    });
    return {height: Math.ceil(1.33 * fs * lines) + 13, cells};
  });
  const mark: TableMark = {type: "table", name, x: 2, y: 2, fontSize: fs, strokeWidth: 1.18, columns, rows};
  return {
    width: 4 + columns.reduce((a, c) => a + c.width, 0),
    height: 4 + rows.reduce((a, r) => a + r.height, 0),
    marks: [mark],
  };
}
