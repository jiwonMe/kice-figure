import { t as tr } from "../i18n/index.js";
import type {FigureMark, FigureSpec} from "../types.js";
import {assertFigureSchema} from "../validate.js";
import {authorTool} from "./catalog.js";
import {ensure, integer, keys, shortText} from "./fields.js";
import {clean, textLabel, type Tool, type Panel, type Plan, type Call} from "./model.js";

export type RecordOfWork = {plan: Plan; checks: string[]; warnings: string[]; names: string[]};
export const maxPanels = 6;
function checked<T>(i: number, run: () => T) {
  try {
    return run();
  } catch (e) {
    throw Error(tr('{0}번째 그림 · {1}', i + 1, (e instanceof Error ? e.message : tr('입력값을 확인하세요.'))));
  }
}
function prepare(value: unknown, i: number, local?: ReadonlyMap<string, Tool>) {
  return checked(i, () => {
    keys(value, ["tool", "args", "caption"], "그림");
    const t = typeof value.tool === "string" && (authorTool(value.tool) ?? local?.get(value.tool));
    ensure(t, tr('문항에 사용할 요소 종류를 확인하세요.'));
    const {args, paint} = t.prepare(value.args ?? {});
    const caption = value.caption === undefined ? "" : shortText("그림 기호", "", 18).read(value.caption);
    const call: Call = {tool: t.id, args, ...(caption && {caption})};
    return {
      call,
      paint: (calls: Call[]) =>
        checked(i, () => {
          const panel = paint(calls);
          ensure(
            [panel.width, panel.height].every((n) => Number.isFinite(n) && n > 0 && n < 4096),
            tr('그림 크기를 확인하세요.'),
          );
          return {call, title: t.title, ...panel, width: Math.max(panel.width, caption.length * 19)};
        }),
    };
  });
}
export function place(m: FigureMark, x: number, y: number): FigureMark {
  // Each constructor yields fresh marks. Changing just the root translation
  // keeps data points, curve tangents, map cameras and construction units intact.
  const root = m as Record<string, any>;
  if (typeof root.x === "number" && typeof root.y === "number") {
    root.x = clean(x + root.x);
    root.y = clean(y + root.y);
  } else {
    const e = root.encode?.update;
    ensure(e && Number.isFinite(e.x?.value) && Number.isFinite(e.y?.value), tr('위치가 없는 요소입니다.'));
    e.x = {value: clean(x + e.x.value)};
    e.y = {value: clean(y + e.y.value)};
    if (e.x2?.value !== undefined) e.x2 = {value: clean(x + e.x2.value)};
    if (e.y2?.value !== undefined) e.y2 = {value: clean(y + e.y2.value)};
  }
  return m;
}

/** Compose at each panel's print scale. Equal row baselines and column
 * centres, with actual empty paper for captions, no nested raster output. */
export function compose(raw: unknown, local?: ReadonlyMap<string, Tool>): {doc: FigureSpec; work: RecordOfWork} {
  keys(raw, ["panels", "columns"], "창작 도판");
  ensure(
    Array.isArray(raw.panels) && raw.panels.length >= 1 && raw.panels.length <= maxPanels,
    tr('한 번에 그림을 1~6개 구성할 수 있습니다.'),
  );
  const prepared = raw.panels.map((q, i) => prepare(q, i, local));
  const calls = prepared.map((p) => p.call);
  const panels = prepared.map((p) => p.paint(calls));
  const cols = integer("열 개수", 1, 1, 3).read(raw.columns ?? (panels.length < 4 ? panels.length : 2));
  const columns = Math.min(cols, panels.length);
  const {width, height, marks, checks, warnings} = layoutPanels(panels, columns, 13);
  const doc = assertFigureSchema({figureVersion: 1, page: {width, height}, typography: "kice-print", marks});
  return {
    doc,
    work: {plan: {columns, panels: panels.map((p) => p.call)}, names: panels.map((p) => p.title), checks, warnings},
  };
}
export type PlacedPanel = Panel & {call: Call};
export function layoutPanels(panels: PlacedPanel[], columns: number, margin = 0) {
  const rows = Math.ceil(panels.length / columns);
  const captionGap = 35,
    gap = 29;
  const widths = Array.from({length: columns}, (_, j) =>
    Math.max(...panels.filter((_, i) => i % columns === j).map((p) => p.width)),
  );
  const width = Math.ceil(widths.reduce((r, v) => r + v, 0) + (columns - 1) * gap + 2 * margin);
  const marks: FigureMark[] = [];
  let y = margin;
  const checks: string[] = [],
    warnings: string[] = [];
  for (let r = 0; r < rows; r++) {
    const line = panels.slice(r * columns, (r + 1) * columns);
    const height = Math.max(...line.map((p) => p.height));
    const withCaptions = line.some((p) => !!p.call.caption);
    let x = line.length === 1 ? (width - line[0].width) / 2 : margin;
    for (const [col, p] of line.entries()) {
      const slot = line.length === 1 ? p.width : widths[col];
      for (const m of p.marks) marks.push(place(m, x + (slot - p.width) / 2, y + (height - p.height) / 2));
      if (p.call.caption) marks.push(textLabel(p.call.caption, x + slot / 2, y + height + captionGap * 0.57, 19));
      const prefix = panels.length === 1 ? "" : (p.call.caption ?? r * columns + col + 1 + "번 그림") + " · ";
      for (const s of p.checks ?? []) checks.push(prefix + s);
      for (const s of p.warnings ?? []) warnings.push(prefix + s);
      x += slot + gap;
    }
    y += height + (withCaptions ? captionGap : 0) + (r === rows - 1 ? margin : gap);
  }
  const height = Math.ceil(y);
  ensure(height <= 8192 && width <= 8192, tr('그림 수나 배치할 열 수를 조정하세요.'));
  return {width, height, marks, checks, warnings};
}
