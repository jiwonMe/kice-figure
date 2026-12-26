import { t as tr } from "../../i18n/index.js";
import {cellGrid, cellValue} from "../table-compose.js";
import type {TableMark, TableCell} from "../table-types.js";
import {choiceStart, choiceNumber} from "./layout.js";

export function choiceGrid(cx: number, cy: number, unit = 1): TableMark {
  const size = (v: number) => Math.round(unit * v * 1000) / 1000;
  const width = size(88),
    height = size(35),
    header = size(41),
    space = size(28);
  return {
    type: "table",
    name: "선택지 조합표",
    x: cx - width + space / 2,
    y: cy - (5 * height + header) / 2,
    fontSize: size(21),
    rowHeight: height,
    padding: size(3),
    fit: true,
    strokeWidth: size(0.92),
    choices: {numberGap: size(16)},
    columns: [{width}, {width}],
    rows: [
      {height: header, cells: ["(가)", "(나)"]},
      ...[
        ["A", "B"],
        ["B", "C"],
        ["B", "D"],
        ["C", "A"],
        ["D", "C"],
      ].map((cells) => ({cells})),
    ],
  };
}

export function withoutChoiceNumbers(m: TableMark) {
  const {choices, ...plain} = m;
  return plain;
}

export function moveChoices(m: TableMark, indices: number[], destination: number) {
  if (!m.choices || !m.rows || !indices.length) return;
  const first = choiceStart(m.choices);
  const ids = [...new Set(indices)].sort((a, b) => a - b);
  const low = ids[0],
    high = ids.at(-1)!;
  if (
    low < first ||
    high >= m.rows.length ||
    destination < first ||
    destination >= m.rows.length ||
    ids.includes(destination)
  )
    return;
  const g = cellGrid(m);
  if (
    g.cells.some(
      (q) => q.rowSpan > 1 && q.row + q.rowSpan > Math.min(low, destination) && q.row <= Math.max(high, destination),
    )
  )
    throw Error(tr('여러 행에 걸친 셀은 병합을 해제한 뒤 순서를 바꿔 주세요.'));
  const selected = new Set(ids);
  const to = destination - ids.filter((i) => i < destination).length + (destination > low ? 1 : 0);
  const rows = m.rows.filter((_, i) => !selected.has(i));
  rows.splice(to, 0, ...ids.map((i) => g.rows[i]));
  return {mark: {...m, rows}, indices: ids.map((_, i) => to + i)};
}

export function choiceIssues(m: TableMark) {
  const issues: {row: number; message: string}[] = [];
  if (!m.choices || !m.rows) return issues;
  const first = choiceStart(m.choices);
  const seen = new Map<string, string>();
  const clean = (c: TableCell) => cellValue(c).normalize("NFC").trim().replace(/\s+/g, " ");
  for (let i = first; i < m.rows.length; i++) {
    const values = m.rows[i].cells.map(clean);
    const n = choiceNumber(m.choices, i - first);
    if (!values.length || values.some((t) => !t)) issues.push({row: i, message: tr("{0} 빈칸이 있습니다.", n)});
    else {
      const key = JSON.stringify(values);
      const earlier = seen.get(key);
      if (earlier) issues.push({row: i, message: tr("{0} 조합이 {1}과 같습니다.", n, earlier)});
      else seen.set(key, n);
    }
  }
  return issues;
}

/** Fill only missing symbols. Candidates rotate across the supplied order
 * for a spread among columns. Never rewrite the author's fixed cells. */
export function completeChoices(m: TableMark, bank: string[]) {
  if (!m.choices || !m.rows?.length) throw Error(tr('선택지 표를 먼저 선택해 주세요.'));
  const g = cellGrid(m),
    first = choiceStart(m.choices);
  const symbols = [...new Set(bank.map((s) => s.trim()).filter(Boolean))];
  if (symbols.length < g.columns.length) throw Error(tr('열 개수만큼 서로 다른 기호가 필요합니다.'));
  if (g.columns.length > 6 || symbols.length > 24 || g.rows.length - first > 50)
    throw Error(tr('조합 채우기는 6열, 50행, 기호 24개까지 가능합니다.'));
  if (
    g.cells.some(
      (q) => q.rowSpan > 1 || q.colSpan > 1 || (q.row >= first && typeof q.cell === "object" && !("text" in q.cell)),
    )
  )
    throw Error(tr('셀 병합, 분수, 대각선을 해제한 뒤 조합을 채워 주세요.'));
  const data = g.rows.map((row) => row.cells.map((c) => cellValue(c).trim()));
  const taken = new Set(
    data
      .slice(first)
      .filter((r) => r.every(Boolean))
      .map((row) => JSON.stringify(row)),
  );
  const empty = data
    .map((row, i) => ({i, row, slots: row.filter((x) => !x).length}))
    .filter((q) => q.i >= first && q.slots);
  if (!empty.length) throw Error(tr('빈 선택지가 없습니다. 채울 셀을 비워 주세요.'));
  // N available combinations per row suffice for N incomplete rows.
  // Keep them bounded even for large symbol lists. An augmenting path lets
  // a later, more constrained row displace a prior provisional choice.
  const options = empty.map(({i, row}) => {
    const found: string[] = [];
    const inUse = new Set(row.filter(Boolean));
    function visit(j: number) {
      if (j === row.length) {
        const key = JSON.stringify(row);
        if (!taken.has(key)) found.push(key);
        return;
      }
      if (row[j]) return visit(j + 1);
      for (let k = 0; k < symbols.length && found.length < empty.length; k++) {
        const s = symbols[(i - first + j + k) % symbols.length];
        if (inUse.has(s)) continue;
        inUse.add(s);
        row[j] = s;
        visit(j + 1);
        row[j] = "";
        inUse.delete(s);
      }
    }
    visit(0);
    return found;
  });
  const owner = new Map<string, number>();
  const place = (i: number, seen: Set<string>): boolean => {
    for (const key of options[i]) {
      if (seen.has(key)) continue;
      seen.add(key);
      const j = owner.get(key);
      if (j === undefined || place(j, seen)) {
        owner.set(key, i);
        return true;
      }
    }
    return false;
  };
  for (const i of options.keys())
    if (!place(i, new Set())) throw Error(tr('서로 다른 조합이 부족합니다. 기호를 더 추가하거나 빈 행을 줄여 주세요.'));
  for (const [key, i] of owner) data[empty[i].i] = JSON.parse(key);
  const rows = g.rows.map((row, i) => ({
    ...row,
    cells: row.cells.map((v, j) => {
      if (i < first || cellValue(v).trim()) return v;
      return typeof v === "object" ? {...v, text: data[i][j]} : data[i][j];
    }),
  }));
  return {...m, rows};
}
