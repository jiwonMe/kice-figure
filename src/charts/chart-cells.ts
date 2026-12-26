import { t } from "../i18n/index.js";
import {parseClipboard} from "../workspace/sheet.js";
import {address} from "../workspace/sheet.js";

export function readChartNumber(v: string, row: number, col: number) {
  const raw = v
    .trim()
    .replaceAll("−", "-")
    .replace(/^([+-]?\d{1,3})(,\d{3})+(\.\d+)?$/, (s) => s.replaceAll(",", ""));
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isFinite(value)) throw Error(t('{0}에는 숫자나 빈칸을 입력하세요.', address(row, col)));
  return value;
}

/** A whole-table paste includes the category in column one, even when it is
 * a numeric month. Recognized series headers keep their style after a reorder. */
export function readSeriesTable<T extends {name: string}>(
  series: T[],
  raw: string,
  limit: (rows: number, cols: number) => void,
  transpose = false,
) {
  const read = readChartNumber;
  let input = parseClipboard(raw, raw.includes("\t") ? "\t" : ",").filter((r) => r.some((v) => v.trim()));
  if (!input.length || input[0].length < 2) throw Error(t('첫 열에 범주, 다음 열부터 값을 넣어 주세요.'));
  if (input.some((r) => r.length !== input[0].length)) throw Error(t('모든 행의 열 수를 맞추세요.'));
  if (transpose) input = input[0].map((_, i) => input.map((row) => row[i]));
  const cols = input[0].length - 1;
  const header =
    input.length > 1 &&
    (/^(항목|범주|지표|축|구분|변수|지역|지점|계열|연도|년도|시기|연월|월|날짜|년|year)$/u.test(input[0][0].trim()) ||
      input[0].slice(1).every((item) => {
        try {
          read(item, 0, 0);
          return false;
        } catch {
          return true;
        }
      }));
  const names = header
    ? input
        .shift()!
        .slice(1)
        .map((v) => v.trim())
    : [];
  limit(input.length, cols);
  const taken = new Set<number>();
  const byName = names.map((name) => {
    const j = series.findIndex((s, j) => !taken.has(j) && s.name === name);
    if (j >= 0) taken.add(j);
    return j;
  });
  const data = Array.from({length: cols}, (_, j) => {
    const k = byName[j] >= 0 ? byName[j] : series.findIndex((_, i) => !taken.has(i));
    if (k >= 0) taken.add(k);
    const old = series[k];
    const values = input.map((r, i) => read(r[j + 1], i + Number(header), j + 1));
    return {old, name: names[j] || old?.name || "계열 " + (j + 1), values};
  });

  return {categories: input.map((row) => row[0]), data};
}
