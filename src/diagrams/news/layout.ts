import {printLabelWidth} from "../../print/typography.js";
import {textLines} from "../card-layout.js";
import type {NewsClipMark} from "./types.js";

function titleLines(text: string, size: number, max: number, wrap: boolean, font: NewsClipMark["font"]) {
  const result: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!wrap || printLabelWidth(line, size, font) <= max) {
      result.push(line);
      continue;
    }
    let current = "";
    for (const word of line.split(/\s+/)) {
      if (current && printLabelWidth(current + " " + word, size, font) > max) {
        result.push(current);
        current = "";
      }
      if (!word) continue;
      // Break an exceptionally long unspaced word only as a last resort.
      if (current) current += " ";
      for (const char of word) {
        if (current && printLabelWidth(current + char, size, font) > max) {
          result.push(current.trimEnd());
          current = "";
        }
        current += char;
      }
    }
    result.push(current);
  }
  return result;
}

export function newsLayout(m: NewsClipMark) {
  const fs = m.fontSize ?? 18;
  const font = m.font ?? "kice:gothic";
  const pad = m.paddingX ?? fs * 0.54,
    top = m.paddingY ?? fs * 0.29;
  const minimum = 2 * pad + fs * 3;
  const frame = Math.max(m.width, minimum);
  const leading = Math.max(m.leading ?? fs * 1.36, fs * 1.06);
  const titleSize = m.headlineSize ?? fs * 1.08,
    titleLeading = Math.max(m.headlineLeading ?? titleSize * 1.26, titleSize);
  const stripPad = m.bandPadding ?? fs * 0.36,
    gap = m.bodyGap ?? fs * 0.41;
  const ruleWidth = m.ruleWidth ?? fs * 0.157;
  const hasTitle = m.showHeadline !== false && !!m.headline?.trim(),
    hasSource = m.showMasthead !== false && !!m.masthead?.trim();
  const labelSize = m.mastheadSize ?? fs * 0.91;
  const strip = hasTitle || hasSource;
  const wrap = m.wrap !== false;
  const titles = hasTitle ? titleLines(m.headline!, titleSize, frame - 2 * pad - fs * 0.24, wrap, font) : [];
  const source = hasSource ? titleLines(m.masthead!, labelSize, frame - 2 * pad - fs * 0.25, wrap, font) : [];
  const blocks = textLines(
    m.text,
    fs,
    {width: frame, align: m.align ?? "justify", font, blankWidth: m.blankWidth, wrap},
    frame - 2 * pad,
    fs * 0.148,
  );
  let width = frame;
  for (const row of blocks.lines) width = Math.max(width, row.width + 2 * pad);
  for (const t of titles) width = Math.max(width, printLabelWidth(t, titleSize, font) + 2 * pad + fs * 0.24);
  for (const t of source) width = Math.max(width, printLabelWidth(t, labelSize, font) + 2 * pad + fs * 0.25);
  const both = hasTitle && hasSource;
  const sourceHeight = hasSource ? labelSize * (1 + 1.18 * (source.length - 1)) : 0;
  const ruleY = top + sourceHeight + fs * 0.31;
  const bandTop = both ? ruleY + fs * 0.21 : top;
  const titleHeight = hasTitle ? titleSize + (titles.length - 1) * titleLeading : sourceHeight;
  const bandHeight = strip ? ruleWidth + 2 * stripPad + titleHeight : 0;
  const bandBottom = bandTop + bandHeight;
  const labels = titles.map((text, i) => ({
    text,
    x: width / 2,
    y: bandTop + ruleWidth + stripPad + titleSize / 2 + i * titleLeading,
  }));
  const masthead = source.map((text, i) => ({
    text,
    x: width - pad - fs * 0.15,
    y: (both ? top + fs * 0.13 : bandTop + ruleWidth + stripPad) + labelSize * (0.5 + i * 1.18),
  }));
  const start = bandBottom + (strip ? gap : 0);
  let next = start;
  const lines = blocks.lines.map((b, i) => {
    const blank = b.runs.some((r) => r.blank);
    const half = fs * (blank ? 0.655 : 0.5);
    const y =
      i === 0
        ? start + half
        : Math.max(
            next + leading,
            next + half + fs * (blocks.lines[i - 1].runs.some((r) => r.blank) ? 0.655 : 0.5) + fs * 0.045,
          );
    next = y;
    return {...b, x: pad, y, half, blank};
  });
  const depth = m.edge === "straight" ? 0 : (m.waveDepth ?? fs * 0.145);
  const waves = Math.max(1, Math.min(128, Math.round(width / (m.waveLength ?? fs * 2.6))));
  const waveLength = width / waves;
  const last = lines.at(-1)!;
  const bottom = last.y + last.half;
  const height = Math.max(m.height ?? 0, bottom + top + 2 * depth);
  const edge = m.edge ?? "torn";
  return {
    width,
    height,
    minimum,
    frame,
    fs,
    font,
    pad,
    top,
    stripPad,
    gap,
    leading,
    ruleWidth,
    ruleY,
    strip,
    bandTop,
    bandHeight,
    bandBottom,
    labels,
    masthead,
    titleSize,
    titleLeading,
    labelSize,
    both,
    start,
    lines,
    bottom,
    waves,
    waveLength,
    depth,
    edge,
  };
}
export type NewsLayout = ReturnType<typeof newsLayout>;

export function clippingPath(g: NewsLayout) {
  const {width: w, height: h, fs, edge, waves, depth: a, waveLength: period} = g;
  const top = edge === "torn" ? Math.min(g.top * 0.55, fs * 0.092) : 0;
  const n = Math.max(1, Math.min(500, Math.round(w / (fs * 0.232))));
  let d = "M0,0";
  if (top) for (let i = 0; i < n; i++) d += "L" + [((i + 0.5) * w) / n, top] + "L" + [((i + 1) * w) / n, 0];
  else d += "H" + w;
  const y = h - 2 * a;
  d += "V" + y;
  if (!a) return d + "H0Z";
  // A complete wave has horizontal tangents at its crest and trough. Fit
  // an integral number of cycles so both sides end on the same baseline.
  for (let i = 0; i < waves; i++) {
    const x = w - period * i;
    d +=
      "C" +
      [x - period * 0.25, y, x - period * 0.25, y + 2 * a, x - period * 0.5, y + 2 * a].join(",") +
      "S" +
      [x - period * 0.75, y, i === waves - 1 ? 0 : x - period, y].join(",");
  }
  return d + "Z";
}
