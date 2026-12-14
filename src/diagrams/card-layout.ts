import {cardTokens} from "./card-text.js";
import {printLabelWidth} from "../print/typography.js";
import type {CardStyle} from "./card-types.js";

type Run = {text: string; blank: boolean; underline: boolean; width: number; gap: number};
export type CardLine = {runs: Run[]; width: number};

// Only explicit double brackets create an answer box. Ordinary parentheses,
// single brackets, punctuation, and hard line breaks are kept as entered.
export function textLines(
  text: string,
  size: number,
  c: CardStyle,
  available: number | ((line: number) => number),
  minimumSpace?: number,
) {
  const lines: CardLine[] = [];
  const room = (i = lines.length) => (typeof available === "number" ? available : available(i));
  const measure = (t: string) => printLabelWidth(t, size, c.font);
  // The print layout trims standalone runs. Measure the space between
  // actual syllables and reserve it before positioning an inline answer.
  const naturalSpace = Math.max(0.18 * size, measure("한 한") - measure("한한"));
  // A narrow column beside a picture can keep a Korean particle and its noun
  // together by shrinking the spaces. Restore natural spacing on short lines.
  const spaceWidth = c.align === "justify" ? Math.min(naturalSpace, minimumSpace ?? naturalSpace) : naturalSpace;
  const widthOf = (t: string) => (/^[〈〉《》「」『』【】]$/u.test(t) ? Math.max(0.86 * size, measure(t)) : measure(t));
  const r = c.badgeRadius ?? size * 0.63,
    bx = c.badgeX ?? r * 0.27,
    by = c.badgeY ?? 0;
  const inset =
    c.badge && by > r * 0.5 && by < (c.paddingY ?? size * 0.42) + size * 1.25 && bx >= 0 && bx < c.width * 0.35;
  const first = inset ? Math.max(0, bx + r + size * 0.42 - (c.paddingX ?? size * 0.58)) : 0;
  for (const line of text.split(/\r?\n/)) {
    let row: CardLine = {runs: [], width: lines.length ? 0 : first};
    function finish() {
      lines.push(row);
      row = {runs: [], width: 0};
    }
    function add(t: string, w: number, blank: boolean, spaces: string, underline: boolean) {
      let prev = row.runs.at(-1);
      let gap = spaces.length * spaceWidth;
      if (!gap && prev && (prev.blank || blank)) gap = size * 0.135;
      if (c.wrap !== false && prev && row.width + gap + w > room()) {
        finish();
        prev = undefined;
        gap = 0;
      }
      if (!blank && prev && !prev.blank && prev.underline === underline && (!spaces || c.align !== "justify")) {
        prev.text += spaces + t;
        prev.width += gap + w;
      } else row.runs.push({text: t, blank, underline, width: w, gap});
      row.width += w + gap;
    }
    let space = "";
    for (const {text: t, blank, underline} of cardTokens(line)) {
      if (!blank && !t.trim()) {
        space += t;
        continue;
      }
      const w = blank ? Math.max(measure(t) + size * 0.6, c.blankWidth ?? size * 3.25) : widthOf(t);
      if (c.wrap !== false && !blank && w > room()) {
        for (const char of Array.from(t)) {
          add(char, widthOf(char), false, space, underline);
          space = "";
        }
      } else add(t, w, blank, space, underline);
      space = "";
    }
    finish();
  }
  if (c.align === "justify") {
    // Korean exam cards often have explicit line breaks. Keep a short
    // concluding line left aligned, even when followed by a new paragraph.
    for (const [i, line] of lines.entries()) {
      const gaps = line.runs.slice(1).filter((r) => r.gap >= spaceWidth * 0.995);
      const extra = (room(i) - line.width) / gaps.length;
      if (gaps.length && extra > 0 && extra <= size * 1.2 && i < lines.length - 1) {
        for (const r of gaps) r.gap += extra;
        line.width = room(i);
      } else if (gaps.length && extra > 0 && spaceWidth < naturalSpace) {
        const advance = Math.min(extra, naturalSpace - spaceWidth);
        for (const r of gaps) r.gap += advance;
        line.width += advance * gaps.length;
      }
    }
  }
  return {lines, first};
}
export type CardFooter = {lines: string[]; size: number};
export function cardLayout(c: CardStyle, text: string, fs = 18, footer?: CardFooter) {
  const px = c.paddingX ?? fs * 0.58,
    right = c.paddingRight ?? px,
    py = c.paddingY ?? fs * 0.42;
  const leading = c.leading ?? fs * 1.3;
  const {lines, first} = textLines(text, fs, c, Math.max(fs, c.width - px - right));
  const needed = lines.reduce((v, l) => Math.max(v, l.width), fs);
  const footerWidth = footer
    ? Math.max(...footer.lines.map((t) => printLabelWidth(t, footer.size))) + footer.size * 0.55
    : 0;
  const footerHeight = footer ? (footer.lines.length * 1.24 + 0.3) * footer.size : 0;
  const onlyFooter = !!footer && !text.trim() && !c.badge;
  const width = Math.max(c.width, onlyFooter ? 0 : px + right + needed, footerWidth);
  const lineHeights = lines.map((l) => (l.runs.some((v) => v.blank) ? fs * 1.31 : fs));
  const rows = lines.map((l, i) => ({
    ...l,
    x:
      (i === 0 ? first : 0) +
      (c.align === "center"
        ? (px - right - l.width) / 2
        : c.align === "right"
          ? width / 2 - right - l.width
          : -width / 2 + px),
    y: (i - (lines.length - 1) / 2) * leading - footerHeight / 2,
  }));
  const height = Math.max(
    c.height ?? 0,
    footerHeight +
      (onlyFooter ? 0 : 2 * py + (lines.length - 1) * leading + Math.max(lineHeights[0], lineHeights.at(-1)!)),
  );
  const r = c.badgeRadius ?? fs * 0.63;
  const badge = c.badge ? {x: -width / 2 + (c.badgeX ?? r * 0.27), y: -height / 2 + (c.badgeY ?? 0), r} : undefined;
  const footerCenter = onlyFooter ? 0 : (height - footerHeight) / 2;
  const footerRows = footer?.lines.map((text, i) => ({
    text,
    y: footerCenter + (i - (footer.lines.length - 1) / 2) * footer.size * 1.24,
    size: footer.size,
  }));
  return {rows, fs, leading, width, height, px, right, py, badge, footerHeight, onlyFooter, footerRows};
}

/** Keep small badges usable when the radius has been customised. */
export function placeCardBadge(c: CardStyle, fs: number, inside: boolean) {
  const r = c.badgeRadius ?? fs * 0.63;
  return inside
    ? {badgeX: r + (c.paddingX ?? fs * 0.58), badgeY: Math.max(r, (c.paddingY ?? fs * 0.42) + fs * 0.5)}
    : {badgeX: r * 0.27, badgeY: 0};
}

export function makeExamCard(x: number, y: number, unit = 1) {
  return {
    type: "examCard" as const,
    x,
    y,
    name: "설명 카드",
    text: "설명을 입력하세요.",
    width: 184 * unit,
    fontSize: 16 * unit,
    corner: 8 * unit,
    strokeWidth: unit,
    badge: "1",
    pointer: {x: -135 * unit, y: 70 * unit, radius: 3.5 * unit, strokeWidth: 1.2 * unit},
  };
}
