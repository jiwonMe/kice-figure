import type {DiagramPoint} from "../graphics/diagram-types.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {bindText} from "../print/text-source.js";
import type {CardStyle, ExamCardMark} from "./card-types.js";
import {cardLayout} from "./card-layout.js";

type Label = {owner: object; key: "label" | "text"; text: string; fontSize: number; color?: string};
export function paintCard(
  p: DiagramPainter,
  c: CardStyle,
  at: DiagramPoint,
  label: Label,
  pointer?: ExamCardMark["pointer"],
) {
  const {x, y} = at;
  const {rows, fs, width, height, badge} = cardLayout(c, label.text, label.fontSize);
  const ink = c.stroke ?? "#111111",
    sw = c.strokeWidth ?? 1;
  if (pointer) {
    const {x: dx, y: dy, radius = 3.25} = pointer;
    if (Math.abs(dx) > width / 2 || Math.abs(dy) > height / 2) {
      p.line(x + dx, y + dy, x, y, pointer.strokeWidth ?? 1.1, ink);
      if (radius) p.circle(x + dx, y + dy, radius, 0, ink);
    }
  }
  p.frame(x, y, {width, height, corner: c.corner}, sw, c.fill ?? "white", ink);
  const start = p.marks.length;
  for (const row of rows) {
    let u = x + row.x;
    const v = y + row.y;
    for (const run of row.runs) {
      if (run.blank) p.rect(u, v - fs * 0.655, run.width, fs * 1.31, Math.max(sw, fs * 0.04), "white", ink);
      p.text(u + (run.blank ? run.width / 2 : 0), v, run.text, {
        fontSize: fs,
        fill: label.color,
        align: run.blank ? "center" : "left",
      });
      u += run.width;
    }
  }
  bindText(p.marks, start, label.owner, label.key, "block");
  if (badge && c.badge) {
    p.circle(x + badge.x, y + badge.y, badge.r, 0, c.badgeFill ?? "#111111");
    const size = badge.r * (c.badge.length > 2 ? 1 : 1.51);
    p.text(
      x + badge.x,
      y + badge.y,
      c.badge,
      {fontSize: size, fill: c.badgeColor ?? "white", font: "kice:gothic"},
      c,
      "badge",
    );
  }
}
export function examCard(m: ExamCardMark) {
  const p = new DiagramPainter(1);
  paintCard(
    p,
    m,
    {x: 0, y: 0},
    {owner: m, key: "text", text: m.text, fontSize: m.fontSize ?? 18, color: m.labelFill},
    m.pointer,
  );
  p.annotate(m.annotations);
  return p.group(m);
}
