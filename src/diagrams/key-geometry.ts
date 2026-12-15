import {trackWidth} from "../graphics/route-stroke.js";
import type {SymbolLegendMark, LegendSymbol} from "./key-types.js";
import {printLabelWidth} from "../print/typography.js";

export const legendSymbols: Record<LegendSymbol, string> = {
  dot: "점",
  capital: "수도",
  document: "결론 문서",
  choiceArrows: "예·아니요 화살표",
  letters: "문자 범위",
  sequence: "순서 번호",
  cross: "십자",
  plus: "더하기",
  circle: "원",
  square: "정사각형",
  swatch: "색·무늬 견본",
  region: "분포 영역 견본",
  star: "별",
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
  if (["document", "choiceArrows", "letters"].includes(t)) return fs * 2.35;
  if (t === "sequence") return fs * 3.67;
  if (t === "region") return fs * 1.68;
  if (t === "swatch") return fs * 1.32;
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
    indent: requested = fs * 1.47,
    separator = ":",
    leading = fs * 1.27,
  } = m;
  // Wide symbols need room on the left of the separator.
  const sampleWidth = (e: SymbolLegendMark["entries"][number]) => {
    const size = e.fontSize ?? fs;
    const span = e.size ?? symbolSize(e.symbol, size);
    return e.symbol === "letters" ? Math.max(span, printLabelWidth(e.letters ?? "A∼F", e.mathSize ?? size)) : span;
  };
  // Align descriptions in mixed keys and leave a space for the separator.
  const span = entries.reduce(
    (max, e) =>
      ["sequence", "document", "choiceArrows", "letters"].includes(e.symbol) ? Math.max(max, sampleWidth(e)) : max,
    0,
  );
  const indent = span ? Math.max(requested, span / 2 + fs * (separator ? 0.85 : 0.19)) : requested;
  const separatorAt = m.separatorAt ?? (indent + span / 2) * 0.5;
  if (new Set(entries.map((v) => v.id)).size !== entries.length) throw Error("Duplicate legend entry ID");
  let x = 0,
    y = 0,
    previous = 0;
  const rows = entries.map((e) => {
    const {fontSize: size = fs, mathSize = size, prefix = ""} = e;
    const lines = e.text.split("\n");
    const symbol = sampleWidth(e);
    const prefixWidth = printLabelWidth(prefix, mathSize);
    const textWidth = Math.max(...lines.map((l, i) => printLabelWidth(l, size) + (i === 0 ? prefixWidth : 0)));
    // A line sample's length is horizontal. Increasing it must not push
    // neighbouring legend rows apart.
    const lineHeight =
      (e.strokeWidth ?? m.strokeWidth ?? (e.track ? trackWidth(e) : 1.1)) * (e.track === "rail" ? 3.5 : 1);
    const symbolHeight =
      e.symbol === "letters"
        ? mathSize
        : e.symbol === "document" || e.symbol === "choiceArrows"
          ? (e.height ?? symbol * 0.43)
          : e.symbol === "diamond"
            ? (e.height ?? symbol)
            : e.symbol === "sequence"
              ? symbol * 0.34
              : e.symbol === "region"
                ? (e.height ?? symbol * 0.55)
                : e.symbol === "swatch"
                  ? (e.height ?? symbol * 0.68)
                  : e.symbol === "line"
                    ? lineHeight
                    : e.symbol === "arrow"
                      ? Math.max(e.headWidth ?? symbol * 0.275, lineHeight)
                      : e.symbol === "wave"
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
      symbolHeight,
      size,
      mathSize,
      prefixWidth,
      midY: y + (leading * (lines.length - 1)) / 2,
    };
    if (m.horizontal) x += w + spacing;
    else y += h - half + spacing;
    return row;
  });
  const left = Math.min(...rows.map((r) => r.x - r.symbol / 2)),
    right = Math.max(...rows.map((r) => r.x + r.w));
  const top = Math.min(...rows.map((r) => r.midY - r.h / 2)),
    bottom = Math.max(...rows.map((r) => r.midY + r.h / 2));
  const onBorder = !!m.frame?.titleOnBorder;
  const titleWidth = m.title ? printLabelWidth(m.title, fs) + (onBorder ? fs * 0.3 : 0) : 0;
  const width = Math.max(right - left, titleWidth);
  const px = m.frame?.paddingX ?? fs * 0.45,
    py = m.frame?.paddingY ?? fs * 0.35;
  const heading = m.title ? (onBorder ? Math.max(fs * 0.6 - py, fs * 0.36) : fs * 1.26) : 0;
  const box = {
    x: (left + right - width) / 2 - px,
    y: top - heading - py,
    width: width + 2 * px,
    height: bottom - top + heading + 2 * py,
  };
  const title = m.title ? {x: (left + right) / 2, y: onBorder ? box.y : top - fs * 0.76, width: titleWidth} : undefined;
  return {fs, rows, spacing, indent, separator, separatorAt, leading, box, title};
}
