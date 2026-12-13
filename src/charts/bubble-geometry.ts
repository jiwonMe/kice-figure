import {areaKey, areaRadius} from "./area-key.js";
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
  const x = numericScale(m.xAxis, w),
    y = numericScale(m.yAxis, h, -1);
  const circleWidth = m.circleWidth ?? 1.75 * sw;
  const tickSize = m.tickSize ?? fs;
  const points = m.points.map((item, i) => {
    const r = areaRadius(m, item.value);
    if (item.x < x.min || item.x > x.max || item.y < y.min || item.y > y.max)
      throw new RangeError(i + 1 + "번째 원의 중심이 축 범위를 벗어납니다. 눈금을 데이터에 맞추세요.");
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
  const legend = m.legend && areaKey(m, m.legend, fs * 0.87);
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
  const origin = {x: -fs * 0.49, y: tickSize * 0.74},
    title = {x: w / 2, y: -h - fs * 1.42};
  return {x, y, w, h, axes, fs, sw, circleWidth, tickSize, points, legend, origin, title};
}
