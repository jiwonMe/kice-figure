import { t } from "../i18n/index.js";
import {parseClipboard, address, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";
import {compact, clamp} from "./column-geometry.js";
import {niceStep, numericScale} from "./numeric-axis.js";
import {readChartNumber} from "./chart-cells.js";
import {areaValue} from "./area-key.js";
import type {BubbleChartMark as Chart, BubbleAxis, BubblePoint} from "./bubble-types.js";

export function makeBubble(cx: number, cy: number, k = 1): Chart {
  return {
    type: "bubbleChart",
    x: cx - 171 * k,
    y: cy + 81 * k,
    width: 263 * k,
    height: 183 * k,
    xAxis: {max: 25, step: 5, hideZero: true, title: {text: "여름 강수 비율"}, unit: {text: "(%)"}},
    yAxis: {max: 20, step: 5, hideZero: true, title: {text: "겨울\n강수\n비율"}, unit: {text: "(%)"}},
    origin: {text: "0"},
    referenceValue: 2000,
    referenceRadius: 23 * k,
    points: [
      {x: 5, y: 12, value: 1750, label: {text: "(가)"}},
      {x: 12, y: 5, value: 850, label: {text: "(나)"}},
      {x: 20, y: 9, value: 1250, label: {text: "(다)"}},
    ],
    legend: {x: 277 * k, y: -183 * k, title: {text: "연 강수량(mm)"}, values: [2000, 1000, 500]},
    fontSize: 15 * k,
    strokeWidth: k,
    circleWidth: 1.6 * k,
    fill: "#e3e3e3",
  };
}
export function bubblePart(m: Chart, key: string) {
  const [kind, i] = key.split(":");
  if (["chart", "xAxis", "yAxis", "scale", "title", "origin"].includes(kind) || (kind === "legend" && m.legend))
    return {kind, i: 0};
  if (kind === "points" && /^\d+$/.test(i) && m.points[+i]) return {kind, i: +i};
}
export function removeBubblePart(m: Chart, key: string): Chart {
  const part = bubblePart(m, key);
  if (part?.kind === "points" && m.points.length > 1) return {...m, points: m.points.filter((_, j) => j !== part.i)};
  if (part?.kind === "legend" || part?.kind === "title" || part?.kind === "origin") {
    const next = {...m};
    delete next[part.kind];
    return next;
  }
  return m;
}
export function resizeBubble(m: Chart, w: number, h: number) {
  const legend = m.legend && {
    ...m.legend,
    x: compact(m.legend.x >= m.width ? m.legend.x + w - m.width : (m.legend.x * w) / m.width),
    y: compact((m.legend.y * h) / m.height),
  };
  return {...m, width: w, height: h, ...(legend && {legend})};
}
export function fitBubble(m: Chart, all = false): Chart {
  function axis(a: BubbleAxis, values: number[]) {
    if (a.cut) {
      const {cut, ...rest} = a;
      if (all || values.some((v) => v > cut.low && v < cut.high)) {
        a = rest;
        if (a.step && ((a.max - (a.min ?? 0)) * (a.subdivisions ?? 1)) / a.step >= 512) {
          a.step = niceStep(a.max - (a.min ?? 0));
          delete a.subdivisions;
        }
      }
    }
    const lo = Math.min(...values),
      hi = Math.max(...values);
    if (!all && lo >= (a.min ?? 0) && hi <= a.max) return a;
    const low = Math.min(all ? 0 : (a.min ?? 0), lo);
    const high = Math.max(all ? 0 : a.max, hi);
    const step = high === low ? 1 : niceStep(high - low);
    const min = compact(Math.floor(low / step + 1e-9) * step);
    const max = high === low ? min + step * 5 : compact(Math.ceil(high / step - 1e-9) * step);
    const result = {...a, min, max, step: compact(step)};
    if ((a.min ?? 0) !== min) {
      delete result.breakAt;
      delete result.labelOffset;
    }
    return result;
  }
  const next = {
    ...m,
    xAxis: axis(
      m.xAxis,
      m.points.map((p) => p.x),
    ),
    yAxis: axis(
      m.yAxis,
      m.points.map((p) => p.y),
    ),
  };
  const high = Math.max(...m.points.map((p) => p.value));
  if (!m.dotRadius && high > 0 && (all || high > m.referenceValue * 4)) {
    const unit = niceStep(high);
    const value = compact(Math.ceil(high / unit - 1e-9) * unit);
    next.referenceValue = value;
    if (m.legend) {
      const {labels, ...rest} = m.legend;
      next.legend = {...rest, values: [value, compact(value / 2), compact(value / 4)]};
    }
  }
  return next;
}
export function bubbleXY(m: Chart, px: number, py: number, shift = false, precise = false) {
  function at(a: BubbleAxis, length: number, p: number) {
    const scale = numericScale(a, length, 1, a.cut);
    const value = scale.invert(p);
    const step = shift ? scale.interval : scale.interval / 20;
    const result = clamp(
      compact(precise ? value : scale.min + Math.round((value - scale.min) / step) * step),
      scale.min,
      scale.max,
    );
    if (a.cut && scale.omitted?.(result)) return value <= a.cut.low ? a.cut.low : a.cut.high;
    return result;
  }
  return {x: at(m.xAxis, m.width, px), y: at(m.yAxis, m.height, -py)};
}
export function bubbleSize(m: Chart, r: number, shift = false, precise = false) {
  const raw = areaValue(m, r);
  const step = m.referenceValue / (shift ? 10 : 200);
  return compact(precise || !raw ? raw : Math.max(1, Math.round(raw / step)) * step);
}
export function addBubble(
  m: Chart,
  location?: {x: number; y: number},
  value = m.dotRadius ? m.referenceValue : m.referenceValue / 2,
): Chart {
  if (m.points.length >= 512) return m;
  const i = m.points.length;
  let xy = location;
  if (!xy) {
    const xs = numericScale(m.xAxis, m.width, 1, m.xAxis.cut),
      ys = numericScale(m.yAxis, m.height, -1, m.yAxis.cut);
    let best = -Infinity;
    // A new centre starts in the largest open cell rather than on another symbol.
    for (const x of [2, 3, 1, 4])
      for (const y of [2, 3, 1, 4]) {
        const px = (x * m.width) / 5,
          py = (-y * m.height) / 5;
        const score = Math.min(...m.points.map((p) => Math.hypot(px - xs.position(p.x), py - ys.position(p.y))));
        if (score > best) {
          best = score;
          xy = bubbleXY(m, px, py);
        }
      }
  }
  const point = {
    ...xy!,
    value,
    label: {text: i < 14 ? "(" + Array.from("가나다라마바사아자차카타파하")[i] + ")" : String(i + 1)},
  };
  return {...m, points: [...m.points, point]};
}
function check(row: number, col: number, text: string) {
  const v = readChartNumber(text, row, col);
  if (v === null || (col === 3 && v < 0) || Math.abs(v) > 1e12)
    throw Error(
      t('{0}의 {1}', address(row, col), (col === 3 ? t('크기 값은 0 이상이어야 합니다.') : t('좌표에 숫자를 입력하세요.'))),
    );
  return v;
}
function fillPoints(m: Chart, row: number, col: number, values: string[][]) {
  const points = m.points.slice();
  if (values.length + row > 512) throw Error(t('거품 그래프에는 최대 512개 원을 넣을 수 있습니다.'));
  for (const [dr, line] of values.entries()) {
    const i = dr + row;
    if (m.dotRadius && line.length + col > 3) throw Error(t('산점도는 기호, 가로 값, 세로 값 세 열로 붙여넣으세요.'));
    if (line.length + col > 4) throw Error(t('기호, 가로 값, 세로 값, 크기 값 네 열까지 넣을 수 있습니다.'));
    const p: BubblePoint = {
      ...(points[i] ?? {
        x: m.xAxis.min ?? 0,
        y: m.yAxis.min ?? 0,
        value: m.dotRadius ? m.referenceValue : m.referenceValue / 2,
      }),
    };
    for (const [dc, text] of line.entries()) {
      const j = col + dc;
      if (j === 0) {
        if (text) p.label = {...p.label, text};
        else delete p.label;
      } else p[j === 1 ? "x" : j === 2 ? "y" : "value"] = check(i, j, text);
    }
    points[i] = p;
  }
  return {...m, points};
}
export function bubbleSheet(m: Chart, path: Path): Sheet {
  const write = (next: Chart) => [[path, next]] as ReturnType<Sheet["write"]>;
  return {
    headers: [
      t("기호"),
      m.xAxis.title?.text.replaceAll("\n", "") || t("가로 값"),
      m.yAxis.title?.text.replaceAll("\n", "") || t("세로 값"),
      ...(m.dotRadius ? [] : [m.legend?.title?.text.replaceAll("\n", "") || t("크기 값")]),
    ],
    rows: m.points.map((p) => [
      {value: p.label?.text ?? ""},
      {value: p.x},
      {value: p.y},
      ...(m.dotRadius ? [] : [{value: p.value}]),
    ]),
    write: ({row, col}, values) => write(fitBubble(fillPoints(m, row, col, values))),
    append: () => write(addBubble(m)),
    removeRow: (i) => write(removeBubblePart(m, "points:" + i)),
  };
}
export function readBubbleTable(m: Chart, raw: string) {
  const rows = parseClipboard(raw, raw.includes("\t") ? "\t" : ",").filter((r) => r.some((s) => s.trim()));
  if (m.dotRadius) {
    if (rows.length && rows.every((r) => r.length === 2)) for (const r of rows) r.unshift("");
    else if (!rows.length || rows.some((r) => r.length !== 3))
      throw Error(t('가로 값, 세로 값 두 열 또는 맨 앞에 기호를 더한 세 열을 붙여넣으세요.'));
  } else if (!rows.length || rows.some((r) => r.length !== 4))
    throw Error(t('기호, 가로 값, 세로 값, 크기 값 네 열을 붙여넣으세요.'));
  const header =
    rows.length > 1 &&
    rows[0]
      .slice(1)
      .every((s) => s.trim() && !Number.isFinite(Number(s.trim().replace(/[−,]/g, (k) => (k === "−" ? "-" : "")))))
      ? rows.shift()
      : undefined;
  const next = fillPoints({...m, points: []}, 0, 0, rows);
  if (header) {
    function caption(a: BubbleAxis, text: string): BubbleAxis {
      const {unit, labels, labelShifts, ...rest} = a;
      const parts = /^(.+?)\s*(\([^()]+\))$/.exec(text.trim());
      return {
        ...rest,
        title: {...a.title, text: parts?.[1] ?? text.trim()},
        ...(parts && {unit: {...unit, text: parts[2]}}),
      };
    }
    next.xAxis = caption(m.xAxis, header[1]);
    next.yAxis = caption(m.yAxis, header[2]);
    if (!m.dotRadius)
      next.legend = {
        ...(m.legend ?? {x: m.width + 12, y: -m.height, values: [m.referenceValue]}),
        title: {...m.legend?.title, text: header[3]},
      };
  }
  return fitBubble(next, true);
}
