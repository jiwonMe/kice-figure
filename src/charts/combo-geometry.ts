import {comboAnchor} from "./combo-curve.js";
export {comboCurve} from "./combo-curve.js";
import {categoryLayout, placeCategoryText} from "./category-axis.js";
import type {ComboChartMark as Chart, ComboAxis, ComboSeries, ComboSide} from "./combo-types.js";
import {AxisBreakError, cutBand, type AxisCut} from "./axis-break.js";
import {niceStep, numericScale} from "./numeric-axis.js";
import {compact, columnInk} from "./column-geometry.js";
import {seriesKey} from "./series-key.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";

export function symmetricAxis(axis: ComboAxis): ComboAxis {
  const max = Math.max(Math.abs(axis.min ?? 0), Math.abs(axis.max)) || 1;
  const tick = axis.step ?? max / 2;
  const step = (2 * max * (axis.subdivisions ?? 1)) / tick >= 512 ? niceStep(max * 2) : tick;
  return {...axis, min: -max, max, step};
}
export function comboScale(axis: ComboAxis, height: number, cut?: AxisCut) {
  const {position, ticks, ...scale} = numericScale(axis, height, -1, cut);
  if (scale.omitted?.(scale.base)) throw new AxisBreakError("축의 기준값을 생략할 수 없습니다.");
  return {...scale, y: position, ticks: ticks.map(({position, ...t}) => ({...t, y: position}))};
}

export function comboStyle(s: ComboSeries, j: number, fs: number, sw: number) {
  const bar = s.kind === "bar";
  return {
    stroke: s.stroke ?? "#111111",
    strokeWidth: s.strokeWidth ?? (bar ? sw * 0.85 : sw * 1.85),
    fill: s.fill ?? (bar ? columnInk[j % columnInk.length] : "#111111"),
    radius: s.radius ?? (s.kind === "point" || s.marker ? fs * 0.19 : 0),
    marker: s.marker ?? "circle",
    pattern: s.pattern,
  };
}

export type ComboSample = DiagramPoint & {
  j: number;
  i: number;
  base: number;
  value: number;
  end: number;
  start: number;
  side: ComboSide;
};

/** One slot per category. Bars stacked on opposite scales never share a sum. */
export function comboLayout(m: Chart) {
  const {width, height, categories, series, fontSize: fs = 17, strokeWidth: sw = 1} = m;
  const n = categories.length;
  if (!n || !series.length || n * series.length > 65536)
    throw Error("범주와 계열을 넣고 전체 자료를 65,536칸 이내로 맞추세요.");
  const horizontal = categoryLayout(m);
  const {step, center} = horizontal;
  const {cut} = m;
  if (cut && !!m.right !== !!cut.right)
    throw new AxisBreakError("오른쪽 축이 있을 때만 그 축의 생략 구간도 함께 지정하세요.");
  const centered = m.zeroLine === "center" && !cut;
  const left = comboScale(centered ? symmetricAxis(m.left) : m.left, height, cut);
  const right = m.right
    ? comboScale(
        centered ? symmetricAxis(m.right) : m.right,
        height,
        cut?.right ? {...cut.right, at: cut.at} : undefined,
      )
    : undefined;
  const band = cut && {
    y: -cut.at * height,
    ...cutBand(-sw / 2, width + sw / 2, cut.at * height, cut, fs, (x, y) => ({x, y: -y})),
  };
  const axes = {left, right};
  const reference = m.zeroLine === "right" ? right : left;
  const zeroY = m.zeroLine && reference && reference.min < 0 && reference.max > 0 ? reference.y(0) : undefined;
  const sideOf = (s: ComboSeries) => s.axis ?? "left";
  if (m.stacked && series.some((s) => s.kind === "bar" && axes[sideOf(s)]?.base))
    throw Error("누적 막대의 축 범위에 0을 포함하세요.");
  const slot = (s: ComboSeries, j: number) => (m.stacked ? sideOf(s) : j);
  const slots = Array.from(new Set(series.flatMap((s, j) => (s.kind === "bar" ? [slot(s, j)] : []))));
  const count = slots.length || 1;
  const gap = m.barGap ?? (step * 0.04) / count;
  const bar = m.barWidth ?? Math.max(step * 0.05, (step * 0.72 - gap * (count - 1)) / count);
  const stacks = categories.map(() => ({
    left: {up: left.base, down: left.base},
    right: {up: right?.base ?? 0, down: right?.base ?? 0},
  }));
  const traces = series.map((s, j) => {
    const side = sideOf(s),
      scale = axes[side];
    if (!scale) throw Error("오른쪽 축을 사용하는 계열에는 오른쪽 축의 범위가 필요합니다.");
    if (s.values.length !== n) throw Error(s.name + " 계열의 값 개수를 범주 " + n + "개와 맞추세요.");
    const target = s.kind === "bar" ? j : s.alignBar;
    const column = target === undefined ? undefined : series[target];
    const xOffset = column?.kind === "bar" ? (slots.indexOf(slot(column, target!)) - (count - 1) / 2) * (bar + gap) : 0;
    const style = comboStyle(s, j, fs, sw);
    const samples = s.values.map((value, i): ComboSample | undefined => {
      if (value === null) return;
      if (!Number.isFinite(value)) throw Error("계열 값은 숫자 또는 빈칸이어야 합니다.");
      const acc = stacks[i][side],
        dir = value < 0 ? "down" : "up";
      const stacked = m.stacked && s.kind === "bar";
      const start = stacked ? acc[dir] : scale.base;
      const end = stacked ? compact(start + value) : value;
      if (stacked) acc[dir] = end;
      if (scale.omitted?.(end))
        throw new AxisBreakError(
          i +
            1 +
            "번째 " +
            s.name +
            "의 " +
            end +
            "을 가리지 않도록 " +
            (side === "left" ? "왼쪽" : "오른쪽") +
            " 생략 구간을 바꾸세요.",
        );
      if (end < scale.min - 1e-8 || end > scale.max + 1e-8)
        throw Error(
          i + 1 + "번째 " + s.name + " 값이 " + (side === "left" ? "왼쪽" : "오른쪽") + " 축의 범위를 벗어납니다.",
        );
      return {i, j, x: center(i) + xOffset, y: scale.y(end), value, side, start, end, base: scale.y(start)};
    });
    const anchor = s.label && comboAnchor(samples, s);
    return {s, j, scale, side, style, samples, anchor, xOffset};
  });
  const keys = seriesKey(m, fs, sw, comboStyle);
  const categorySize = m.categorySize ?? fs,
    leading = m.categoryLeading ?? categorySize * 1.1,
    categoryBase = m.categoryAxis?.onZero ? (zeroY ?? 0) : 0,
    categoryY = categoryBase + (m.categoryGap ?? fs * 0.35) + categorySize * 0.5;
  const spots = categories.map((name, i) => {
    const x = center(i),
      lines = name.split("\n");
    const bottom = categoryY + (lines.length - 1) * leading + categorySize * 0.47;
    const top = categoryY - categorySize * 0.47;
    const obstacles =
      !categoryBase || !horizontal.show[i] || !name
        ? []
        : traces.flatMap(({s, samples, style}) => {
            const q = samples[i];
            if (!q) return [];
            const point = s.kind !== "bar";
            const lo = point ? q.y - style.radius : Math.min(q.base, q.y);
            const hi = point ? q.y + style.radius : Math.max(q.base, q.y);
            if (lo >= bottom || hi <= top || lo === hi) return [];
            const r = (point ? style.radius : bar / 2) + style.strokeWidth / 2;
            return [{left: q.x - r, right: q.x + r}];
          });
    const text = placeCategoryText(
      x,
      i ? horizontal.between(i - 1) : 0,
      i + 1 < n ? horizontal.between(i) : width,
      lines,
      categorySize,
      obstacles,
    );
    return {name, i, x, y: categoryY, lines, ...text};
  });
  const titles = {
    left: {x: -fs * 0.82, y: -height - fs * 1.35},
    right: {x: width + fs * 0.82, y: -height - fs * 1.35},
    title: {
      x: width / 2,
      y: -height - fs * 1.55 - (horizontal.headers.length ? horizontal.groupGap + horizontal.groupSize : 0),
    },
    categoryTitle: {x: width + fs * 0.9, y: categoryY},
  };
  return {
    width,
    height,
    axes,
    traces,
    spots,
    fs,
    sw,
    bar,
    gap,
    ...horizontal,
    keys,
    categoryBase,
    categorySize,
    leading,
    titles,
    band,
    zeroY,
  };
}
