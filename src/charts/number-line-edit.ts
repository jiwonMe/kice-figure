import { t as tr } from "../i18n/index.js";
import type {
  NumberLineMark as Scale,
  NumberPointKind,
  NumberPoint,
  NumberSpanKind,
  NumberSpan,
} from "./number-line-types.js";
import {cleanValue, numberLineLayout} from "./number-line-geometry.js";
import {pointName, type PointNames} from "./plot-points.js";
import {address, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";

export type ScaleTool = "ruler" | "powerRuler";
export type RulerItem = NumberPointKind | NumberSpanKind;
export const lineDefaults = {
  lineMin: 0,
  lineMax: 10,
  powerMin: -12,
  powerMax: 3,
  lineTicks: false,
  lineOrigin: true,
  lineTitle: false,
  lineDivisions: 5,
  minorDivisions: 2,
};
export const scaleTool = (key: string): key is ScaleTool => key === "ruler" || key === "powerRuler";
export function numberLinePart(m: Scale, key: string) {
  if (key === "axis" || key === "origin" || key === "title") return {kind: key, i: 0} as const;
  const part = /^(points|spans):(\d+)$/.exec(key);
  if (!part) return;
  const kind = part[1] as "points" | "spans",
    i = +part[2];
  if (m[kind]?.[i]) return {kind, i};
}
export function removeNumberLinePart(m: Scale, key: string): Scale {
  const q = numberLinePart(m, key);
  if (!q || q.kind === "axis") return m;
  const mark = {...m};
  if (q.kind === "title" || q.kind === "origin") delete mark[q.kind];
  else if (q.kind === "points") mark.points = m.points!.filter((_, i) => i !== q.i);
  else mark.spans = m.spans!.filter((_, i) => i !== q.i);
  return mark;
}
export function lineTicks(m: Scale, n: number, sub: number) {
  const {min = 0, max, vertical = false} = m;
  const major = Math.min(100, Math.max(1, Math.round(n))),
    minor = Math.min(10, Math.max(1, Math.round(sub)));
  const kept = (m.points ?? []).filter((t) => t.kind !== "tick" && t.kind !== "minor");
  const ticks: NumberPoint[] = [];
  const span = major * minor;
  for (let i = 0; i <= span; i++) {
    const at = cleanValue(min + (max - min) * (i / span));
    const main = i % minor === 0;
    if ((i === 0 && (m.origin || m.arrow === "both")) || (i === span && m.arrow !== "none")) continue;
    ticks.push({
      at,
      kind: main ? "tick" : "minor",
      side: vertical ? "before" : "after",
      ...(main ? {label: {text: "{value}"}} : {}),
    });
  }
  return {...m, points: [...ticks, ...kept]};
}
export function draftNumberLine(
  tool: ScaleTool,
  x: number,
  y: number,
  dx: number,
  dy: number,
  fs: number,
  sw: number,
  style = lineDefaults,
  alt = false,
): Scale {
  const powers = tool === "powerRuler";
  const vertical = Math.abs(dy) > Math.abs(dx);
  const span = vertical ? -dy : dx;
  const click = Math.abs(span) < 3;
  const length = click ? fs * 18 : Math.max(fs * 2, Math.abs(span)) * (alt ? 2 : 1);
  const offset = click || alt ? -length / 2 : span < 0 ? -length : 0;
  const min = powers ? style.powerMin : style.lineMin,
    max = powers ? style.powerMax : style.lineMax;
  const mark: Scale = {
    type: "numberLine",
    x: cleanValue(x + (vertical ? 0 : offset)),
    y: cleanValue(y - (vertical ? offset : 0)),
    length: cleanValue(length),
    min,
    max,
    fontSize: fs,
    strokeWidth: sw,
    ...(vertical ? {vertical} : {}),
    ...(powers ? {powers: true, arrow: "none" as const} : {cap: cleanValue(fs * 0.9)}),
    ...(style.lineTitle ? {title: {text: powers ? "파장(m)" : "축 제목"}} : {}),
    ...(!powers && style.lineOrigin ? {origin: {text: "{value}"}} : {}),
  };
  return powers || style.lineTicks ? lineTicks(mark, style.lineDivisions, powers ? 3 : style.minorDivisions) : mark;
}
export function makeNumberLine(x: number, y: number, unit = 1) {
  const m = draftNumberLine("ruler", x, y, 0, 0, 18 * unit, 1.3 * unit, {...lineDefaults, lineTicks: true});
  m.points!.push({at: 3, label: {text: "A"}}, {at: 7, kind: "open", label: {text: "B"}});
  m.spans = [{from: 3, to: 7, offset: unit * 49, label: {text: "구간"}}];
  return m;
}
export const isLinePoint = (mode: RulerItem): mode is NumberPointKind =>
  mode === "dot" || mode === "open" || mode === "tick" || mode === "minor";

export function addNumberItem(
  m: Scale,
  mode: RulerItem,
  from: number,
  to: number,
  offset: number,
  names: Exclude<PointNames, "coords"> = "letters",
) {
  const fs = m.fontSize ?? 22;
  if (isLinePoint(mode)) {
    const points = m.points ?? [],
      at = cleanValue(from);
    const n = points.filter((p) => !p.kind || p.kind === "dot" || p.kind === "open").length;
    const text = mode === "minor" ? "" : mode === "tick" ? "{value}" : pointName(names, n, {x: at, y: 0});
    const point: NumberPoint = {at, kind: mode, ...(text ? {label: {text}} : {})};
    return {part: "points:" + points.length, mark: {...m, points: [...points, point]}};
  }
  const spans = m.spans ?? [];
  if (to === from) to = from + (m.max - (m.min ?? 0)) / 5;
  const span: NumberSpan = {
    from: cleanValue(Math.min(from, to)),
    to: cleanValue(Math.max(from, to)),
    offset: cleanValue(offset),
    kind: mode,
  };
  if (mode === "bars" || mode === "box") span.label = {text: "구간", fontSize: cleanValue(fs * 0.85)};
  return {part: "spans:" + spans.length, mark: {...m, spans: [...spans, span]}};
}
export function zoomRange(span: NumberSpan) {
  const mid = (span.from + span.to) / 2,
    w = (span.to - span.from) * 0.09;
  return {from: cleanValue(mid - w), to: cleanValue(mid + w), offset: cleanValue(span.offset * 0.52)};
}
export function snapNumber(m: Scale, n: number, z: number, coarse = false, free = false) {
  if (free) return cleanValue(n);
  const min = m.min ?? 0,
    step = (m.max - min) / (coarse ? 10 : 100);
  const q = min + Math.round((n - min) / step) * step;
  if (coarse) return cleanValue(q);
  let value = q,
    distance = (6 * (m.max - min)) / (m.length * z);
  for (const anchor of [
    min,
    m.max,
    ...(m.points ?? []).map((t) => t.at),
    ...(m.spans ?? []).flatMap((t) => [t.from, t.to]),
  ]) {
    if (Math.abs(n - anchor) < distance) {
      value = anchor;
      distance = Math.abs(n - anchor);
    }
  }
  return cleanValue(value);
}
export function scaleSelection(m: Scale, keys: string[]) {
  const indices = new Set(keys.map((key) => numberLinePart(m, key)).map((q) => (q?.kind === "points" ? q.i : -1)));
  if (!indices.size || indices.has(-1)) return;
  const selected = m.points!.filter((_, i) => indices.has(i));
  if (selected.some((t) => t.kind === "tick" || t.kind === "minor")) return;
  const allOpen = selected.every((t) => t.kind === "open");
  return {
    allOpen,
    change: (action: "toggle" | "flip" | "split"): Scale => {
      const layout = numberLineLayout(m);
      const ordered = selected.slice().sort((a, b) => a.at - b.at);
      const index = new Map(ordered.map((p, i) => [p, i]));
      const positions = ordered.map((p) => p.at);
      const low = positions[0],
        high = positions.at(-1)!;
      return {
        ...m,
        points: m.points!.map((t, i) => {
          if (!indices.has(i)) return t;
          if (action === "toggle") return {...t, kind: allOpen ? "dot" : "open"};
          if (action === "split" && positions.length > 2) {
            const k = index.get(t)!;
            return {...t, at: cleanValue(low + ((high - low) * k) / (positions.length - 1))};
          }
          if (action === "flip" && t.label) {
            const d = layout.points[i].delta;
            return {
              ...t,
              label: {...t.label, ...(m.vertical ? {dx: -(t.label.dx ?? d.x)} : {dy: -(t.label.dy ?? d.y)})},
            };
          }
          return t;
        }),
      };
    },
  };
}

export function numberSheet(m: Scale, path: Path, key: "points" | "spans"): Sheet {
  const points = key === "points";
  const rows = points
    ? (m.points ?? []).map((s) => [s.at, s.label?.text])
    : (m.spans ?? []).map((s) => [s.from, s.to, s.offset, s.label?.text]);
  return {
    headers: points ? [m.powers ? tr("지수") : tr("위치"), tr("표기")] : [tr("시작"), tr("끝"), tr("축과 거리"), tr("표기")],
    rows: rows.map((a) => a.map((value) => ({value}))),
    write({row, col}, matrix) {
      const next = structuredClone(m);
      const entry = points ? ["at"] : ["from", "to", "offset"];
      matrix.forEach((fields, j) => {
        const i = row + j;
        const t = next[key]?.[i];
        if (!t) throw Error(tr('행을 먼저 추가하세요.'));
        fields.forEach((text, k) => {
          const c = col + k;
          if (c > entry.length) throw Error(tr('열 수를 확인하세요.'));
          if (c === entry.length) {
            if (text) t.label = {...t.label, text};
            else delete t.label;
          } else {
            const v = Number(text.replaceAll("−", "-"));
            if (!text.trim() || !Number.isFinite(v)) throw Error(tr('{0} 숫자를 입력하세요.', address(i, c)));
            Object.assign(t, {[entry[c]]: v});
          }
        });
      });
      numberLineLayout(next);
      return [[path, next]];
    },
    append() {
      const min = m.min ?? 0,
        step = (m.max - min) / 10;
      const {mark} = addNumberItem(m, points ? "dot" : "interval", min + step, min + 3 * step, -(m.fontSize ?? 22) * 2);
      return [[path, mark]];
    },
    removeRow(i) {
      return [[path, removeNumberLinePart(m, key + ":" + i)]];
    },
  };
}
