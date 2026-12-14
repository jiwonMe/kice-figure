import type {SignalAxis, SignalPlotMark} from "./signal-types.js";
import {clamp, compact} from "./axis-break.js";
import {crossingValue} from "./signal-scales.js";

/** The origin of the data never moves. Only the two spines, their ticks,
 * automatic guide feet and the intersection label move with the crossing. */
export function crossingStops(other: SignalAxis) {
  const lo = other.min ?? 0,
    hi = other.max;
  return [...new Set([lo, hi, 0, ...(other.ticks ?? []).map((t) => t.at)])]
    .filter((v) => lo <= v && v <= hi)
    .sort((a, b) => a - b);
}

export function dragCrossing(
  axis: SignalAxis,
  other: SignalAxis,
  delta: number,
  snap = false,
  free = false,
): SignalAxis["crossAt"] {
  const lo = other.min ?? 0,
    hi = other.max;
  const value = clamp(crossingValue(axis, other) + delta, lo, hi);
  const stops = crossingStops(other);
  const nearest = stops.reduce((a, b) => (Math.abs(a - value) <= Math.abs(b - value) ? a : b));
  if (free || (!snap && Math.abs(value - nearest) * other.unit > 4)) return compact(value);
  if (nearest === lo) return "min";
  if (nearest === hi) return "max";
  return nearest;
}

/** Independent of the reference exam. An editable deviation on the horizontal
 * axis against a positive rate on the vertical axis. */
export function makeDeviationPlot(cx: number, cy: number, k = 1): SignalPlotMark {
  const fs = 15 * k,
    w = 252 * k,
    h = 188 * k;
  return {
    type: "signalPlot",
    name: "편차와 비율 산점도",
    x: cx,
    y: cy + h,
    fontSize: fs,
    strokeWidth: k,
    xAxis: {
      min: -4,
      max: 4,
      unit: w / 8,
      arrow: false,
      strokeWidth: k,
      crossAt: "min",
      ticks: Array.from({length: 9}, (_, i) => ({
        at: i - 4,
        label: {text: String(i - 4).replace("-", "−"), dx: 0, dy: fs * 0.98},
      })),
      title: {text: "(℃)", dx: fs * 1.33, dy: fs * 0.98},
    },
    yAxis: {
      min: 20,
      max: 60,
      unit: h / 40,
      arrow: false,
      strokeWidth: k,
      ticks: [30, 40, 50, 60].map((at) => ({at, label: {text: String(at), dx: fs * 0.91, dy: 0}})),
      breakAt: 24,
      breakStyle: "wave",
      breakSize: fs * 0.5,
      title: {text: "(%)", dx: fs * 0.91, dy: -fs * 1.13},
    },
    series: [
      {
        kind: "curve",
        id: "지점",
        markersOnly: true,
        dot: 3.6 * k,
        knots: [
          [-3.2, 53],
          [-1.2, 42],
          [1.6, 50],
          [2.7, 31],
        ].map(([x, y], i) => ({
          x,
          y,
          label: {text: "(" + "가나다라"[i] + ")", dx: 0, dy: -fs * 0.99},
        })),
      },
    ],
  };
}
