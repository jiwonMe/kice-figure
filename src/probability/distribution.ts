import { t as tr } from "../i18n/index.js";
import type {TableCell, TableMark, TableRow} from "../charts/table-types.js";
const fixed = (x: number, d: number) => Number(x.toFixed(d));
export const normalHead = ["$z$", "$\\mathrm{P}(0\\leq Z\\leq z)$"];

/** Area between 0 and z. Integrate the density directly, avoiding subtraction
 * from a rounded CDF. At z >= 9 the unrepresented tail is below 2e-19. */
export function normalArea(z: number) {
  if (!Number.isFinite(z) || z < 0) throw Error(tr('z는 0 이상의 수를 입력하세요.'));
  if (z >= 9) return 0.5;
  const n = Math.max(32, Math.ceil(z * 48) * 2),
    step = z / n;
  const f = (x: number) => Math.exp(-0.5 * x * x);
  let sum = 1 + f(z);
  for (let i = 1; i < n; i++) sum += (i % 2 === 1 ? 4 : 2) * f(i * step);
  return Math.min(0.5, (sum * step) / (3 * Math.sqrt(2 * Math.PI)));
}
const value = (v: TableCell | undefined) =>
  String(typeof v === "object" ? ("text" in v ? v.text : "") : (v ?? "")).trim();
const write = (v: TableCell | undefined, text: string) => (typeof v === "object" && "text" in v ? {...v, text} : text);

export function normalSettings(m: TableMark) {
  if (
    m.from ||
    !m.rows?.length ||
    m.rows[0].cells.length !== 2 ||
    !normalHead.every((t, i) => value(m.rows?.[0].cells[i]) === t)
  )
    return;
  const body = m.rows.slice(1);
  if (
    body.some(
      (r) =>
        r.cells.length !== 2 ||
        r.cells.some((c) => typeof c === "object" && (!("text" in c) || c.rowSpan || c.colSpan)),
    )
  )
    return;
  const labels = body.map((r) => value(r.cells[0]));
  const digits = Math.max(1, Math.min(6, body.map((r) => value(r.cells[1]).split(".")[1]?.length).find(Boolean) ?? 3));
  const list = labels.map((v) => (v === "" ? NaN : Number(v))),
    valid = list.every((x) => x >= 0 && Number.isFinite(x));
  const start = valid ? (list[0] ?? 0) : 0;
  const step = valid && list.length > 1 ? fixed(list[1] - start, 6) : 0.5;
  const regular = valid && step > 0 && list.every((z, i) => Math.abs(z - start - i * step) < 0.000001);
  const matches = valid && body.every((r, i) => value(r.cells[1]) === normalArea(list[i]).toFixed(digits));
  return {body, labels, digits, start, step, regular, matches, valid};
}
export function normalRows(values: readonly string[], digits: number, rows: TableRow[] = []): TableRow[] {
  if (!Number.isInteger(digits) || digits < 1 || digits > 6) throw Error(tr('확률의 소수 자릿수는 1~6으로 고릅니다.'));
  if (!values.length || values.length > 40) throw Error(tr('z값을 1~40개 입력하세요.'));
  return [
    rows[0] ?? {cells: [...normalHead]},
    ...values.map((v, i) => {
      const row = rows[i + 1];
      if (!/^(?:\d+\.?\d*|\.\d+)$/.test(v)) throw Error(tr('{0}번째 z값에 0 이상의 소수를 입력하세요.', i + 1));
      const p = normalArea(Number(v)).toFixed(digits);
      return {...row, cells: [write(row?.cells[0], v), write(row?.cells[1], p)]};
    }),
  ];
}
export function zSteps(start: number, step: number, count: number) {
  const precision = Math.min(6, Math.max(1, ...[start, step].map((n) => String(n).split(".")[1]?.length ?? 0)));
  return Array.from({length: count}, (_, i) => (start + i * step).toFixed(precision));
}
export function probabilityTable(
  kind: "normalTable" | "distributionTable",
  cx: number,
  cy: number,
  unit: number,
): TableMark {
  const v = (x: number) => fixed(unit * x, 3);
  if (kind === "normalTable")
    return {
      type: "table",
      name: "표준정규분포표",
      x: cx - v(97),
      y: cy - v(98),
      columns: [{width: v(56)}, {width: v(138)}],
      strokeWidth: v(0.84),
      rowHeight: v(28),
      fontSize: v(18),
      font: "kice:math",
      digitSpacing: v(0.75),
      padding: v(2),
      rows: normalRows(zSteps(0.5, 0.5, 6), 3),
    };
  return {
    type: "table",
    name: "이산확률분포표",
    x: cx - v(216),
    y: cy - v(40),
    columns: [94, 54, 54, 54, 54, 54, 68].map((width) => ({width: v(width)})),
    strokeWidth: v(0.86),
    fontSize: v(18),
    rowHeight: v(40),
    font: "kice:math",
    rows: [
      {cells: ["$X$", "$-2k$", "$-k$", "$0$", "$k$", "$2k$", {text: "합계", font: "kice:serif"}]},
      {cells: ["$\\mathrm{P}(X=x)$", "$a^2$", "$b$", "$a$", "$b$", "$a^2$", "1"]},
    ],
  };
}
