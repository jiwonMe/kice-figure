import {address} from "../workspace/sheet.js";

export function readChartNumber(v: string, row: number, col: number) {
  const raw = v
    .trim()
    .replaceAll("−", "-")
    .replace(/^([+-]?\d{1,3})(,\d{3})+(\.\d+)?$/, (s) => s.replaceAll(",", ""));
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isFinite(value)) throw Error(address(row, col) + "에는 숫자나 빈칸을 입력하세요.");
  return value;
}
