import {parseClipboard, clipboardField} from "../workspace/sheet.js";
import {ensure, shortText, type Field} from "./fields.js";

export function readMatrix(raw: unknown): unknown[][] {
  if (Array.isArray(raw)) {
    ensure(raw.every(Array.isArray), "각 행을 배열로 입력하세요.");
    return raw;
  }
  ensure(typeof raw === "string", "표를 붙여 넣어 주세요.");
  if (!raw.trim()) return [];
  const separator = raw.includes("\t") ? "\t" : ",";
  return parseClipboard(raw, separator);
}
export function showMatrix(rows: unknown[][]) {
  return rows.map((row) => row.map((v) => clipboardField(String(v ?? ""))).join("\t")).join("\n");
}
export function cells(
  label: string,
  sample: string[][],
  min = 1,
  max = 24,
  maxColumns = 10,
  itemLength = 60,
): Field<string[][]> {
  const cell = shortText(label, "", itemLength);
  return {
    label,
    kind: "cells",
    sample,
    min,
    max,
    maxColumns,
    itemLength,
    read(v) {
      const data = readMatrix(v);
      ensure(data.length >= min && data.length <= max, label + "의 행은 " + min + "~" + max + "개로 입력하세요.");
      return data.map((row, i) => {
        ensure(
          row.length > 0 && row.length <= maxColumns && row.length === data[0].length,
          label + " " + (i + 1) + "행의 칸 수를 확인하세요. 각 행의 칸 수는 같고 최대 " + maxColumns + "개입니다.",
        );
        return row.map((v) => cell.read(v));
      });
    },
  };
}
