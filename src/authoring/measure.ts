import {printLabelWidth} from "../print/typography.js";
import {label} from "./plot.js";
import {clean} from "./model.js";

/** Only observations, never interpolated values, are candidates for labelled
 * ticks. Keep the origin and ends first when a data set is dense. */
export const ordered = (data: number[]) => [...new Set(data)].sort((x, y) => x - y);
export const caption = (v: number) => String(clean(v)).replace("-", "−");
export function tickPositions(raw: number[], unit: number, horizontal = false, fs = 18) {
  const all = ordered([...raw, 0]);
  const span = (v: number) => (horizontal ? printLabelWidth(caption(v), fs) + 10 : fs + 6);
  const free = (x: number, y: number) => Math.abs(x - y) * unit >= (span(x) + span(y)) * 0.5;
  const values = [0];
  // Recursive bisection with measured glyph widths. Dense series on a
  // uniform grid are thinned at integer multiples of their original step.
  if (all.length >= 4 && all.every((x, i) => !i || Math.abs(x - all[i - 1] - (all[1] - all[0])) < 1e-8)) {
    const step = Math.max(1, Math.ceil(Math.max(...all.map(span)) / ((all[1] - all[0]) * unit)));
    const zero = all.indexOf(0);
    all.forEach((x, i) => {
      if (x && (i - zero) % step === 0) values.push(x);
    });
  } else {
    let choices = all;
    while (choices.length) {
      choices = choices.filter((t) => values.every((u) => free(t, u)));
      if (!choices.length) break;
      const dist = (n: number) => Math.min(...values.map((u) => Math.abs(n - u)));
      values.push(choices.reduce((x, y) => (dist(x) >= dist(y) ? x : y)));
    }
  }
  return {ticks: ordered(values).filter((n) => n !== 0), thinned: values.length < all.length};
}
export function yTick(at: number) {
  const text = caption(at);
  return {at, label: label(text, -Math.max(14, printLabelWidth(text, 18) / 2 + 9), 0)};
}
export const windowSize = (xs: number[], ys: number[]) => {
  const left = Math.min(0, ...xs),
    right = Math.max(0, ...xs),
    bottom = Math.min(0, ...ys),
    top = Math.max(0, ...ys);
  const xrange = right - left || 1,
    yrange = top - bottom || 1;
  const minX = left < 0 ? left - xrange * 0.09 : 0,
    maxX = right + xrange * 0.22;
  const minY = bottom < 0 ? bottom - yrange * 0.09 : 0,
    maxY = top + yrange * 0.19;
  const close = (values: number[], delta: number) =>
    ordered([...values, 0]).some((v, i, list) => i && v - list[i - 1] < delta);
  const dense = close(xs, xrange * 0.093) || close(ys, yrange * 0.16);
  const w = dense ? 466 : 337,
    h = dense ? 283 : 205;
  return {minX, maxX, minY, maxY, w, h, ux: w / (maxX - minX), uy: h / (maxY - minY)};
};
