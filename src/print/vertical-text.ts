import type {VerticalTextMark} from "../types.js";
const graphemes = new Intl.Segmenter("ko", {granularity: "grapheme"});
/** Baseline displacements in print units. Keep a symbol, a word, or the
 * suffix intact even when other words are set one grapheme per row. */
export function verticalRows(mark: VerticalTextMark) {
  const size = mark.fontSize ?? 16,
    leading = mark.lineHeight ?? size,
    wordGap = mark.wordGap ?? size / 3;
  const rows: {text: string; offset: number; size: number}[] = [];
  const spaces: number[] = [];
  let offset = 0;
  for (const word of mark.text.trim().split(/\s+/u)) {
    if (rows.length) {
      spaces.push(rows.length);
      offset += wordGap;
    }
    const glyphs = mark.keepTogether?.includes(word) ? [{segment: word}] : graphemes.segment(word);
    for (const {segment} of glyphs) {
      rows.push({text: segment, offset, size});
      offset += leading;
    }
  }
  const gap = mark.suffix?.gap ?? leading;
  const suffix = mark.suffix && {
    text: mark.suffix.text,
    offset: rows.length ? offset - leading + gap : 0,
    size: mark.suffix.fontSize ?? size,
  };
  return {rows, spaces, size, leading, wordGap, gap, suffix};
}

export function verticalDraft(
  x: number,
  y: number,
  fs: number,
  dy: number,
  parens = false,
  fill?: string,
): VerticalTextMark {
  const lineHeight = Math.abs(dy) > fs ? Math.max(0.55 * fs, Math.abs(dy) / 3) : fs;
  return {
    type: "verticalText",
    x,
    y: +(y + Math.min(0, dy) + fs * 0.35).toFixed(3),
    text: "세로 글자",
    fontSize: fs,
    ...(lineHeight !== fs ? {lineHeight: +lineHeight.toFixed(3)} : {}),
    ...(parens ? {parentheses: true} : {}),
    ...(fill ? {fill} : {}),
  };
}
