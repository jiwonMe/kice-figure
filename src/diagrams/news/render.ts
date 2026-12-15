import {DiagramPainter} from "../../graphics/diagram.js";
import {bindText} from "../../print/text-source.js";
import {paintCardLine} from "../card.js";
import {clippingPath, newsLayout} from "./layout.js";
import type {NewsClipMark} from "./types.js";

export function newsClip(m: NewsClipMark) {
  const g = newsLayout(m);
  const sw = m.strokeWidth ?? 1,
    ink = m.stroke ?? "#111111";
  const p = new DiagramPainter(sw);
  p.path(clippingPath(g), sw, m.fill ?? "white", ink);
  if (g.strip) {
    const right = g.width - g.pad;
    p.rect(g.pad, g.bandTop, g.width - 2 * g.pad, g.bandHeight, 0, m.bandFill ?? "#e5e5e5");
    if (g.both) p.line(g.pad, g.ruleY, right, g.ruleY, sw, ink);
    if (g.ruleWidth > 0)
      p.line(g.pad, g.bandTop + g.ruleWidth / 2, right, g.bandTop + g.ruleWidth / 2, g.ruleWidth, "#666666");
    p.line(g.pad, g.bandBottom, right, g.bandBottom, sw, ink);
  }
  let from = p.marks.length;
  for (const l of g.masthead)
    p.text(l.x, l.y, l.text, {fontSize: g.labelSize, align: "right", font: g.font, fill: ink});
  bindText(p.marks, from, m, "masthead", "block");
  from = p.marks.length;
  for (const l of g.labels)
    p.text(l.x, l.y, l.text, {
      fontSize: g.titleSize,
      stroke: ink,
      strokeWidth: g.titleSize * 0.04,
      font: g.font,
      fill: ink,
    });
  bindText(p.marks, from, m, "headline", "block");
  from = p.marks.length;
  for (const row of g.lines) paintCardLine(p, row, row.x, row.y, g.fs, sw, ink, ink, g.font);
  bindText(p.marks, from, m, "text", "block");
  p.annotate(m.annotations);
  return p.group(m);
}
