import { t as tr } from "../../i18n/index.js";
import {
  maxGridSide,
  maxGridDots,
  maxPanels,
  type GridMapMark as Grid,
  type GridPanel,
  type GridDot,
  type GridFill,
} from "./types.js";
import {parseClipboard} from "../../workspace/sheet.js";
import {gridLayout, type GridLayout} from "./layout.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {ContourLine} from "../../earth/isoline/types.js";

export const clamp = (x: number, lim: number) => Math.min(lim, Math.max(0, x));
export type Cell = {i: number; r: number; c: number};
export const cellKey = ({i, r, c}: Cell) => "gCell:" + i + ":" + r + ":" + c;
export const panelKey = (i: number) => "gPanel:" + i;
export const dotKey = (i: number, j: number) => "gDot:" + i + ":" + j;
export const targetKey = (j: number) => "gTarget:" + j;
export const contourKey = (i: number, j: number) => "gLine:" + i + ":" + j;
export const knotKey = (i: number, j: number, k: number) => "gKnot:" + i + ":" + j + ":" + k;
export const labelKey = (i: number, j: number, k: number) => "gLabel:" + i + ":" + j + ":" + k;

export function gridPart(m: Grid, key?: string) {
  if (!key) return;
  if (key === "gRoad" && m.road) return {kind: "road" as const, i: 0};
  if (key === "gScale" && m.scale)
    return {kind: "scale" as const, i: m.scale.panel ?? (m.scale.side === "right" ? m.panels.length - 1 : 0)};
  if (!/^g\w+(:\d+){1,3}$/.test(key)) return;
  const [tag, ...values] = key.split(":");
  const [i, j, k] = values.map(Number);
  if (tag === "gTarget" && m.targets?.[i]) return {kind: "target" as const, i: 0, j: i};
  const panel = m.panels[i];
  if (!panel) return;
  if (tag === "gPanel") return {kind: "panel" as const, i};
  if (tag === "gCell" && j < m.rows && k < m.columns) return {kind: "cell" as const, i, r: j, c: k};
  if (tag === "gDot" && panel.dots?.[j]) return {kind: "dot" as const, i, j};
  const line = panel.contours?.[j];
  if (!line) return;
  if (tag === "gLine") return {kind: "line" as const, i, j};
  if (tag === "gKnot" && line.knots[k]) return {kind: "knot" as const, i, j, k};
  if (tag === "gLabel" && (line.labels ?? [0.5])[k] != null) return {kind: "label" as const, i, j, k};
}
export function gridCells(m: Grid, keys: string[]): Cell[] {
  return keys.flatMap((key) => {
    const p = gridPart(m, key);
    return p?.kind === "cell" ? [p] : [];
  });
}
export function gridRange(a: Cell, b: Cell) {
  const list: Cell[] = [];
  for (let r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++)
    for (let c = Math.min(a.c, b.c); c <= Math.max(a.c, b.c); c++) list.push({i: a.i, r, c});
  return list;
}

export function gridHit(g: GridLayout, p: Point, lock?: number, margin = 0) {
  // The centre of a frame stroke is on its boundary. Accept either half
  // and choose the nearer panel in narrow gaps, even when zoomed out.
  let i = lock ?? -1;
  if (lock == null) {
    if (p.y < -margin || p.y > g.height + margin) return;
    let best = Infinity;
    for (const [j, panel] of g.panels.entries()) {
      const dx = p.x - panel.x;
      const d = Math.abs(dx - clamp(dx, g.X.size));
      if (d < best && d <= margin) {
        best = d;
        i = j;
      }
    }
  }
  if (!g.panels[i]) return;
  const a = {x: clamp(p.x - g.panels[i].x, g.X.size), y: clamp(p.y, g.height)};
  const location = g.read(a);
  const cell = {i, r: clamp(Math.floor(location.r), g.Y.count - 1), c: clamp(Math.floor(location.c), g.X.count - 1)};
  return {i, location, cell, local: a};
}
export function onGrid(g: GridLayout, q: GridDot, threshold = 0) {
  const snap = (v: number, n: number, pitch: number) => {
    const half = Math.round(v * 2) / 2;
    return +clamp(Math.abs(v - half) * pitch <= threshold ? half : v, n).toFixed(5);
  };
  return {c: snap(q.c, g.X.count, g.w), r: snap(q.r, g.Y.count, g.h)};
}
export function panelEdit(m: Grid, i: number, patch: Partial<GridPanel>): Grid {
  return {...m, panels: m.panels.map((p, j) => (i === j ? {...p, ...patch} : p))};
}
function centerPanels(m: Grid, next: Grid) {
  const x = m.x + (gridLayout(m).width - gridLayout(next).width) / 2;
  return {...next, x: +x.toFixed(6)};
}
export function addPanel(m: Grid, source?: number): Grid {
  if (m.panels.length >= maxPanels) return m;
  const panel = source == null ? {} : structuredClone(m.panels[source]);
  return centerPanels(m, {...m, panels: [...m.panels, panel]});
}
export function reorderPanel(m: Grid, i: number, to?: number): Grid {
  if (!m.panels[i] || (to == null ? m.panels.length === 1 : !m.panels[to])) return m;
  const panels = [...m.panels],
    old = panels.splice(i, 1)[0];
  if (to != null) panels.splice(to, 0, old);
  let scale = m.scale;
  if (scale?.panel != null) {
    const k = panels.indexOf(m.panels[scale.panel]);
    scale = {...scale, panel: k < 0 ? Math.min(i, panels.length - 1) : k};
  }
  return centerPanels(m, {...m, panels, ...(scale && {scale})});
}
export function resizeGrid(m: Grid, rows: number, columns: number): Grid {
  rows = Math.max(1, clamp(Math.round(rows), maxGridSide));
  columns = Math.max(1, clamp(Math.round(columns), maxGridSide));
  if (rows === m.rows && columns === m.columns) return m;
  const crop = <T>(a: T[][]) => a.slice(0, rows).map((row) => row.slice(0, columns));
  const inside = (p: GridDot) => p.r <= rows && p.c <= columns;
  const next: Grid = {
    ...m,
    rows,
    columns,
    panels: m.panels.map((p) => ({
      ...p,
      ...(p.values && {values: crop(p.values)}),
      ...(p.fills && {fills: crop(p.fills)}),
      ...(p.dots && {dots: p.dots.filter(inside)}),
    })),
    ...(m.targets && {targets: m.targets.filter(inside)}),
  };
  // Contours retain off-frame knots, just like standalone isoline maps.
  if (next.road && next.road.at >= (next.road.axis === "x" ? columns : rows)) delete next.road;
  return next;
}
export function setRoad(m: Grid, axis?: "x" | "y", at?: number): Grid {
  const next = {...m};
  if (!axis) {
    delete next.road;
    return next;
  }
  const n = axis === "x" ? m.columns : m.rows;
  if (n < 2) return m;
  next.road = {...m.road, axis, at: Math.max(1, clamp(Math.round(at ?? m.road?.at ?? n / 2), n - 1))};
  return next;
}
export function addGridPoint(m: Grid, i: number, q: GridDot, shared: boolean) {
  const items = shared ? m.targets : m.panels[i]?.dots;
  if ((items?.length ?? 0) >= maxGridDots)
    throw Error(tr('점은 한 종류당 최대 {0}개까지 놓을 수 있습니다.', maxGridDots));
  const a = [...(items ?? []), q],
    j = a.length - 1;
  return {next: shared ? {...m, targets: a} : panelEdit(m, i, {dots: a}), key: shared ? targetKey(j) : dotKey(i, j)};
}
export function addGridLine(m: Grid, i: number, points: GridDot[], value?: string) {
  const lines = m.panels[i].contours ?? [];
  if (lines.length >= 64) throw Error(tr('한 지도에는 등고선을 64개까지 그릴 수 있습니다.'));
  if (points.length < 2) throw Error(tr('등고선에 점을 두 개 이상 찍어 주세요.'));
  let n = 1;
  while (lines.some((q) => q.id === "L" + n)) n++;
  const knots = points.map(({c, r}) => ({x: c, y: r}));
  const line: ContourLine = {id: "L" + n, knots, ...(value && {value})};
  return {next: panelEdit(m, i, {contours: [...lines, line]}), key: contourKey(i, lines.length)};
}
export function changeLine(m: Grid, i: number, j: number, patch: Partial<ContourLine>) {
  return panelEdit(m, i, {contours: m.panels[i].contours!.map((q, k) => (j === k ? {...q, ...patch} : q))});
}
function write<T extends string | number>(table: T[][], r: number, c: number, value: T) {
  while (table.length <= r) table.push([]);
  const row = table[r];
  while (row.length < c) row.push("" as T);
  row[c] = value;
  while (row.at(-1) === "") row.pop();
  while (table.at(-1)?.length === 0) table.pop();
}
export type CellPatch = {value?: number | string; fill?: GridFill};
export function paintCells(m: Grid, cells: Cell[], patch: CellPatch | ((cell: Cell, k: number) => CellPatch)) {
  const next = {...m, panels: m.panels.slice()};
  const changed = new Set<number>();
  cells.forEach((q, k) => {
    const {i, r, c} = q;
    if (!m.panels[i] || r >= m.rows || r < 0 || c >= m.columns || c < 0) return;
    const v = typeof patch === "function" ? patch(q, k) : patch;
    if (!changed.has(i)) {
      changed.add(i);
      next.panels[i] = {...m.panels[i]};
    }
    const p = next.panels[i];
    if (v.value !== undefined) {
      if (p.values === m.panels[i].values) p.values = p.values?.map((row) => row.slice()) ?? [];
      write(p.values!, r, c, v.value);
    }
    if (v.fill !== undefined) {
      if (p.fills === m.panels[i].fills) p.fills = p.fills?.map((row) => row.slice()) ?? [];
      write(p.fills!, r, c, v.fill);
    }
  });
  return next;
}
export function pasteCells(m: Grid, start: Cell, text: string) {
  return writeGrid(m, start, parseClipboard(text, text.includes("\t") ? "\t" : ","));
}
export function writeGrid(m: Grid, start: Cell, matrix: string[][]) {
  const rows = matrix.length,
    cols = matrix.reduce((n, row) => Math.max(n, row.length), 0);
  if (!rows || !cols) return m;
  if (start.r + rows > maxGridSide || start.c + cols > maxGridSide)
    throw Error(tr('자료가 {0}행 {1}열을 넘습니다. 붙여넣을 시작 칸과 범위를 확인하세요.', maxGridSide, maxGridSide));
  const grown = resizeGrid(m, Math.max(m.rows, rows + start.r), Math.max(m.columns, cols + start.c));
  const cells = gridRange(start, {i: start.i, r: start.r + rows - 1, c: start.c + cols - 1});
  return paintCells(grown, cells, (p) => ({value: matrix[p.r - start.r][p.c - start.c] ?? ""}));
}
export function removeGridPart(m: Grid, key: string): Grid | undefined {
  const a = gridPart(m, key);
  if (!a) return;
  const t = m.panels[a.i];
  switch (a.kind) {
    case "cell":
      return paintCells(m, [a], {value: "", fill: ""});
    case "target":
      return {...m, targets: m.targets!.filter((_, j) => j !== a.j)};
    case "dot":
      return panelEdit(m, a.i, {dots: t.dots!.filter((_, j) => j !== a.j)});
    case "line":
      return panelEdit(m, a.i, {contours: t.contours!.filter((_, j) => j !== a.j)});
    case "label":
      return changeLine(m, a.i, a.j, {labels: (t.contours![a.j].labels ?? [0.5]).filter((_, k) => k !== a.k)});
    case "knot": {
      const q = t.contours![a.j];
      if (q.knots.length <= (q.closed ? 3 : 2)) return;
      return changeLine(m, a.i, a.j, {knots: q.knots.filter((_, k) => k !== a.k)});
    }
    case "road":
      return setRoad(m);
    case "scale": {
      const next = {...m};
      delete next.scale;
      return next;
    }
    case "panel":
      return m.panels.length > 1 ? reorderPanel(m, a.i) : undefined;
  }
}
