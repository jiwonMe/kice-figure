import type {DiagramPoint} from "../graphics/diagram-types.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {bindText} from "../print/text-source.js";
import type {CardStyle, ExamCardMark} from "./card-types.js";
import {cardLayout} from "./card-layout.js";

type Label = {owner: object; key: "label" | "text"; text: string; fontSize: number; color?: string};
// The ray from the centre may hit a rounded corner. Find the intersection
// with the corner arc so even a transparent card has no line through its text.
export function cardEdge(dx: number, dy: number, width: number, height: number, corner = 0) {
  const u = Math.abs(dx),
    v = Math.abs(dy),
    rx = width / 2,
    ry = height / 2;
  if (u <= rx && v <= ry) return 1;
  const t = Math.min(rx / u, ry / v);
  const r = Math.min(corner, rx, ry),
    a = rx - r,
    b = ry - r;
  if (u * t <= a || v * t <= b || !r) return t;
  const d = u * u + v * v,
    dot = a * u + b * v;
  return (dot + Math.sqrt(Math.max(0, dot * dot - d * (a * a + b * b - r * r)))) / d;
}

function cardPointer(
  p: DiagramPainter,
  c: CardStyle,
  at: DiagramPoint,
  pointer: NonNullable<ExamCardMark["pointer"]>,
  width: number,
  height: number,
  fs: number,
  ink: string,
  drawDot: boolean,
) {
  const {x, y} = at,
    {x: dx, y: dy, radius = 3.25} = pointer;
  const t = cardEdge(dx, dy, width, height, c.corner);
  if (t >= 1) return;
  const end = 1 - radius / Math.hypot(dx, dy);
  if (drawDot && radius) p.circle(x + dx, y + dy, radius, 0, ink);
  if (end <= t) return;
  const vertical = Math.abs(dx) * height > Math.abs(dy) * width;
  const half = (vertical ? height : width) / 2;
  const room = half - Math.min(c.corner ?? 0, width / 2, height / 2);
  if (c.connector === "wedge" && room > 0) {
    const base = Math.min(2 * room, c.tailWidth ?? fs * 0.72);
    const limit = room - base / 2;
    const along = (vertical ? dy : dx) * t;
    return {
      x: dx * end,
      y: dy * end,
      at: limit ? Math.max(0, Math.min(1, 0.5 + along / (2 * limit))) : 0.5,
      width: base,
      bend: 0,
    };
  }
  const sw = pointer.strokeWidth ?? 1.1;
  p.line(
    x + dx * end,
    y + dy * end,
    x + dx * t,
    y + dy * t,
    sw,
    ink,
    c.connector === "dashed" ? [2.4 * sw, 1.5 * sw] : undefined,
  );
}

export function paintCard(
  p: DiagramPainter,
  c: CardStyle,
  at: DiagramPoint,
  label: Label,
  pointer?: ExamCardMark["pointer"],
  wires?: DiagramPainter,
) {
  const {x, y} = at;
  const {rows, fs, width, height, badge} = cardLayout(c, label.text, label.fontSize);
  const ink = c.stroke ?? "#111111",
    sw = c.strokeWidth ?? 1;
  const tail = pointer ? cardPointer(wires ?? p, c, at, pointer, width, height, fs, ink, !wires) : undefined;
  p.frame(x, y, {width, height, corner: c.corner, tail}, sw, c.fill ?? "white", ink);
  const start = p.marks.length;
  for (const row of rows) {
    let u = x + row.x;
    const v = y + row.y;
    for (const run of row.runs) {
      if (run.blank) p.rect(u, v - fs * 0.655, run.width, fs * 1.31, Math.max(sw, fs * 0.04), "white", ink);
      p.text(u + (run.blank ? run.width / 2 : 0), v, run.text, {
        fontSize: fs,
        font: "kice:gothic",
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
