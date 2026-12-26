import { t } from "../i18n/index.js";
import {areaKey, areaRadius} from "./area-key.js";
import {cutBand, AxisBreakError} from "./axis-break.js";
import {numericScale} from "./numeric-axis.js";
import type {BubbleChartMark as Chart} from "./bubble-types.js";
import {withTextOrigin} from "../print/text-source.js";

export function tickPosition(a: Chart["xAxis"], u: boolean, tick: {value: number; position: number}, size: number) {
  const shift = a.labelShifts?.[String(tick.value)] ?? {x: 0, y: 0};
  const dp = tick.position + (u ? 1 : -1) * (tick.value === (a.min ?? 0) ? (a.minLabelInset ?? 0) : 0);
  const x = u ? dp : -(a.labelGap ?? size * 0.17),
    y = u ? (a.labelGap ?? size * 0.74) : dp;
  return {x: x + shift.x, y: y + shift.y, shift};
}

export function bubbleLayout(m: Chart) {
  const {width: w, height: h, fontSize: fs = 17, strokeWidth: sw = 1} = m;
  const x = numericScale(m.xAxis, w, 1, m.xAxis.cut),
    y = numericScale(m.yAxis, h, -1, m.yAxis.cut);
  const circleWidth = m.circleWidth ?? 1.75 * sw;
  const tickSize = m.tickSize ?? fs;
  const points = m.points.map((item, i) => {
    const r = m.dotRadius ?? areaRadius(m, item.value);
    if (x.omitted?.(item.x) || y.omitted?.(item.y))
      throw new AxisBreakError(t('{0}번째 점이 생략 구간 안에 있습니다. 생략 범위를 줄이세요.', i + 1));
    if (item.x < x.min || item.x > x.max || item.y < y.min || item.y > y.max)
      throw new RangeError(t('{0}번째 원의 중심이 축 범위를 벗어납니다. 눈금을 데이터에 맞추세요.', i + 1));
    const label = item.label;
    const text = label?.text
      .replaceAll("{x}", String(item.x))
      .replaceAll("{y}", String(item.y))
      .replaceAll("{value}", String(item.value));
    return {
      i,
      item,
      x: x.position(item.x),
      y: y.position(item.y),
      r,
      dy: -r - fs * 0.79,
      label: label && text !== undefined && text !== label.text ? withTextOrigin(label, {...label, text}) : label,
    };
  });
  const legend = m.dotRadius ? undefined : m.legend && areaKey(m, m.legend, fs * 0.87);
  const axes = [
    {
      id: "xAxis",
      axis: m.xAxis,
      scale: x,
      horizontal: true,
      title: {x: w / 2, y: tickSize * 1.23 + fs * 0.77},
      unit: {x: w + fs * 1.22, y: tickSize * 0.74},
    },
    {
      id: "yAxis",
      axis: m.yAxis,
      scale: y,
      horizontal: false,
      title: {x: -tickSize * 1.52 - fs * 0.59, y: -h / 2},
      unit: {x: -fs * 0.49, y: -h - fs * 0.98},
    },
  ] as const;
  const breaks = axes.flatMap(({axis, scale, horizontal}) => {
    const cut = axis.cut;
    if (!cut) return [];
    const at = scale.position(cut.low);
    const start = horizontal ? -h - sw / 2 : -sw / 2;
    const end = horizontal ? sw / 2 : w + sw / 2;
    const band = cutBand(start, end, at, cut, fs, (u, v) => (horizontal ? {x: v, y: u} : {x: u, y: v}));
    return [{...band, horizontal, cut, x: horizontal ? at : w / 2, y: horizontal ? -h / 2 : at}];
  });
  const origin = {x: -fs * 0.49, y: tickSize * 0.74},
    title = {x: w / 2, y: -h - fs * 1.42};
  return {x, y, w, h, axes, breaks, fs, sw, circleWidth, tickSize, points, legend, origin, title};
}
