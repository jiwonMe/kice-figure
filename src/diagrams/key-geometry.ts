import type {SymbolLegendMark, LegendSymbol} from "./key-types.js";
import {printLabelWidth} from "../print/typography.js";

export const legendSymbols: Record<LegendSymbol, string> = {
  dot: "점",
  cross: "십자",
  plus: "더하기",
  circle: "원",
  square: "정사각형",
  triangle: "삼각형",
  diamond: "마름모",
  line: "선",
  wave: "물결",
  arrow: "화살표",
  into: "종이면 안쪽",
  out: "종이면 바깥쪽",
  clockwise: "시계 방향",
  counterclockwise: "반시계 방향",
};
export function symbolSize(t: LegendSymbol, fs: number) {
  if (t === "dot") return fs * 0.434;
  if (t === "plus" || t === "cross") return fs * 0.56;
  if (t === "line" || t === "wave" || t === "arrow") return fs * 1.4;
  return fs * 0.9;
}
export function keyLayout(m: SymbolLegendMark) {
  const {
    entries,
    fontSize: fs = 21,
    spacing = fs * 0.35,
    indent = fs * 1.47,
    separator = ":",
    separatorAt = indent * 0.5,
    leading = fs * 1.27,
  } = m;
  if (new Set(entries.map((v) => v.id)).size !== entries.length) throw Error("Duplicate legend entry ID");
  let x = 0,
    y = 0,
    previous = 0;
  const rows = entries.map((e) => {
    const {fontSize: size = fs, mathSize = size, prefix = ""} = e;
    const lines = e.text.split("\n");
    const symbol = e.size ?? symbolSize(e.symbol, size);
    const prefixWidth = printLabelWidth(prefix, mathSize);
    const textWidth = Math.max(...lines.map((l, i) => printLabelWidth(l, size) + (i === 0 ? prefixWidth : 0)));
    // A line sample's length is horizontal. Increasing it must not push
    // neighbouring legend rows apart.
    const symbolHeight =
      e.symbol === "line"
        ? (e.strokeWidth ?? m.strokeWidth ?? 1.1)
        : e.symbol === "arrow" || e.symbol === "wave"
          ? symbol * 0.275
          : symbol;
    const half = Math.max(symbolHeight, size, mathSize) / 2;
    const w = Math.max(symbol / 2, indent + textWidth),
      h = 2 * half + leading * (lines.length - 1);
    if (previous) {
      if (m.horizontal) x += symbol / 2;
      else y += half;
    }
    previous = half;
    const row = {
      entry: e,
      x,
      y,
      w,
      h,
      lines,
      symbol,
      size,
      mathSize,
      prefixWidth,
      midY: y + (leading * (lines.length - 1)) / 2,
    };
    if (m.horizontal) x += w + spacing;
    else y += h - half + spacing;
    return row;
  });
  return {fs, rows, spacing, indent, separator, separatorAt, leading};
}
