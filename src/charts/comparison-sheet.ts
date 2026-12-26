import { t as tr } from "../i18n/index.js";
import type {FigureGroupMark} from "../types.js";
import {canUngroup} from "../workspace/layer-selection.js";
import type {Path} from "../workspace/figure-path.js";
import type {Sheet} from "../workspace/sheet.js";
import {columnSheet, fitColumnDomain} from "./column-edit.js";
import {comboSheet, fitCombo, centerCombo} from "./combo-edit.js";
import type {ColumnChartMark as Column} from "./column-types.js";
import type {ComboChartMark as Combo, ComboSide} from "./combo-types.js";
import {niceStep} from "./numeric-axis.js";
import {compact} from "./axis-break.js";

export type Panel = Column | Combo;
export type ChartPanels = Omit<FigureGroupMark, "marks" | "encode"> & {
  marks: Panel[];
  encode?: {update?: {x?: {value: number}; y?: {value: number}}};
};
export function chartPanels(m: Record<string, any>): m is ChartPanels {
  return (
    m.type === "group" &&
    !m.locked &&
    canUngroup(m) &&
    m.marks.length > 1 &&
    m.marks.every((p: Record<string, any>) => !p.locked && (p.type === "columnChart" || p.type === "comboChart"))
  );
}
export const panelTitle = (m: Panel, j: number) => m.title?.text || m.name || "그래프 " + (j + 1);
export function panelSheet(m: Panel, path: Path): Sheet {
  return m.type === "columnChart" ? columnSheet(m, path) : comboSheet(m, path);
}

const unit = (m: Panel) =>
  m.type === "columnChart"
    ? [m.type, m.valueTitle?.text ?? "", m.mode === "percent", !!m.horizontal, m.baseline ?? 0]
    : [m.type, m.left.title?.text ?? "", !!m.right, m.right?.title?.text ?? "", m.zeroLine === "center"];

function same(rows: unknown[]) {
  const first = JSON.stringify(rows[0]);
  return rows.every((v) => JSON.stringify(v) === first);
}
/** Never synchronize unlike units, broken axes or custom scales implicitly. */
export function comparableAxes(panels: Panel[]) {
  return (
    panels.length > 1 &&
    !panels.some((q) => q.cut) &&
    same(panels.map(unit)) &&
    same(
      panels.map((m) =>
        m.type === "columnChart"
          ? m.ticks?.map((t) => t.at)
          : [m.left.subdivisions ?? 1, m.left.labelOffset ?? 0, m.right?.subdivisions ?? 1, m.right?.labelOffset ?? 0],
      ),
    )
  );
}
const bounds = (q: {min?: number; max: number; step?: number}) => [q.min ?? 0, q.max, q.step];
function scales(m: Panel) {
  if (m.type === "comboChart") return [bounds(m.left), m.right && bounds(m.right)];
  return [bounds(m), m.divisions, m.ticks?.map((t) => t.at)];
}

function sharedRange(axes: {min?: number; max: number; step?: number}[]) {
  const min = Math.min(...axes.map((a) => a.min ?? 0)),
    max = Math.max(...axes.map((a) => a.max));
  const step = niceStep(max - min);
  return {
    min: compact(Math.floor(min / step + 1e-10) * step),
    max: compact(Math.ceil(max / step - 1e-10) * step),
    step: compact(step),
  };
}

export function syncScales(panels: Panel[], shrink = false): Panel[] {
  if (!comparableAxes(panels) || (!shrink && same(panels.map(scales)))) return panels;
  if (panels.every((q) => q.type === "comboChart")) {
    const next = panels.map((q) => (shrink ? fitCombo(q, true) : q));
    const axis = (side: ComboSide) => {
      const axes = next.map((m) => m[side]!);
      return !shrink && same(axes.map(bounds)) ? undefined : sharedRange(axes);
    };
    const left = axis("left"),
      right = next[0].right && axis("right");
    return next.map((m) => {
      const p = {...m, left: {...m.left, ...left}};
      if (right && p.right) p.right = {...p.right, ...right};
      return p.zeroLine === "center" ? centerCombo(p) : p;
    });
  }
  if (!panels.every((q) => q.type === "columnChart")) return panels;
  if (panels[0].mode === "percent") return panels;
  const {min, max, step} = sharedRange(panels.map((q) => (shrink ? fitColumnDomain(q, true) : q)));
  return panels.map((m) => {
    const q = {...m, min, max, divisions: Math.max(1, Math.min(100, Math.round((max - min) / step)))};
    // Keep explicit labels and ticks intact. Add whole intervals as the data grows.
    if (m.ticks) {
      const ticks = m.ticks;
      const last = ticks.at(-1);
      const d = last && ticks.length > 1 ? last.at - ticks.at(-2)!.at : 0;
      const extra = last && d > 0 ? Math.ceil((max - last.at) / d) : 0;
      if (last && extra > 0 && extra < 100) {
        const tip = compact(last.at + extra * d);
        q.max = tip;
        q.ticks = [
          ...ticks,
          ...Array.from({length: extra}, (_, i) => {
            const at = compact(last.at + (i + 1) * d);
            return {...last, at, ...(last.label && {label: {...last.label, text: String(at)}})};
          }),
        ];
      }
    }
    return q;
  });
}

/** Panel series occupy consecutive columns with one shared category column.
 * Each chart's regular sheet handles validation, empty cells and stack updates.
 * Commit once so a bad last cell cannot partly overwrite the other panels. */
export function comparisonSheet(group: ChartPanels, path: Path): Sheet | undefined {
  const panels = group.marks;
  const sheets = panels.map((m) => panelSheet(m, []));
  if (!same(sheets.map((s) => s.rows.map((r) => r[0]?.value)))) return;
  const headers = [
    "범주",
    ...sheets.flatMap((s, j) =>
      s.headers.slice(1).map((h) => panelTitle(panels[j], j) + (s.headers.length > 2 ? " · " + h : "")),
    ),
  ];
  const rows = sheets[0].rows.map((r, i) => [r[0], ...sheets.flatMap((s) => s.rows[i].slice(1))]);
  const linked = comparableAxes(panels) && same(panels.map(scales));
  const commit = (marks: Panel[]): ReturnType<Sheet["write"]> => {
    // A paste into the last numeric column may also append categories. All
    // panels must inherit the same generated names, even across chart kinds.
    const first = marks[0];
    const names = first.type === "comboChart" ? first.categories : first.groups.map((g) => g.label?.text ?? "");
    for (let i = rows.length; i < names.length; i++)
      for (const m of marks.slice(1)) {
        if (m.type === "comboChart") m.categories[i] = names[i];
        else m.groups[i].label = {...m.groups[i].label, text: names[i]};
      }
    return [[[...path, "marks"], linked ? syncScales(marks) : marks]];
  };
  const sheet: Sheet = {
    headers,
    rows,
    write: ({row, col}, block) => {
      if (!block.length) return [];
      const width = Math.max(0, ...block.map((v) => v.length));
      if (col + width > headers.length)
        throw Error(tr('비교표 열 수를 넘었습니다. 첫 열은 범주, 나머지는 그래프별 값입니다.'));
      let start = 1;
      return commit(
        sheets.map((s, j) => {
          const next = start + s.headers.length - 1;
          const left = Math.max(start, col),
            right = Math.min(next, col + width);
          const slice = block.map((r) => (left < right ? r.slice(left - col, right - col) : []));
          const input = col === 0 ? block.map((r, i) => [r[0], ...slice[i]]) : slice;
          const column = col === 0 ? 0 : left >= right ? 1 : left - start + 1;
          start = next;
          if (col !== 0 && left >= right && row + block.length <= rows.length) return panels[j];
          // An empty numeric slice still grows the first panel when new rows arrived.
          return s.write({row, col: column}, input)[0][1] as Panel;
        }),
      );
    },
    removeRow: (i) => (rows.length <= 1 ? [] : commit(sheets.map((s) => s.removeRow!(i)[0][1] as Panel))),
  };
  sheet.append = () => commit(sheets.map((s) => s.append!()[0][1] as Panel));
  return sheet;
}
