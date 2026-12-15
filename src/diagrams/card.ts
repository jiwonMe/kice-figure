import type {DiagramPoint} from "../graphics/diagram-types.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {cardStyle, imprintStroke, originalRun} from "../print/imprints/imprint.js";
import {bindText} from "../print/text-source.js";
import type {CardStyle, ExamCardMark} from "./card-types.js";
import {cardDock, cardSides, elbowLeader} from "./card-dock.js";
import {calloutGeometry} from "../graphics/callout.js";
import {cardLayout, type CardFooter, type CardLine} from "./card-layout.js";

type Label = {owner: object; key: "label" | "text"; text: string; fontSize: number; color?: string};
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
  const dock = cardDock(c, {width, height, fs}, pointer);
  if (!dock) return;
  const length = Math.hypot(dx - dock.x, dy - dock.y);
  if (drawDot && radius) p.circle(x + dx, y + dy, radius, 0, ink);
  if (length <= radius) return;
  const finish = {x: dx + ((dock.x - dx) * radius) / length, y: dy + ((dock.y - dy) * radius) / length};
  if (dock.base > 0) {
    return {
      tail: {...finish, at: dock.tailAt, width: dock.base, bend: c.tailBend ?? 0},
      side: cardSides.indexOf(dock.side),
    };
  }
  const sw = pointer.strokeWidth ?? 1.1;
  if (dock.elbow) {
    const points = [dock, ...elbowLeader(dock, pointer, radius)];
    const d = "M" + points.map((a) => [x + a.x, y + a.y].join(",")).join("L");
    if (c.leaderHalo) p.path(d, sw + 2 * c.leaderHalo, undefined, "#ffffff");
    p.path(d, sw, undefined, ink);
    return;
  }
  if (c.leaderHalo) p.line(x + finish.x, y + finish.y, x + dock.x, y + dock.y, sw + 2 * c.leaderHalo, "#ffffff");
  p.line(
    x + finish.x,
    y + finish.y,
    x + dock.x,
    y + dock.y,
    sw,
    ink,
    c.connector === "dashed" ? [2.4 * sw, 1.5 * sw] : undefined,
  );
}

/** Shared rich line for standalone cards, map labels, table cells and dialogue turns. */
export function paintCardLine(
  p: DiagramPainter,
  row: CardLine,
  x: number,
  v: number,
  fs: number,
  sw: number,
  ink: string,
  color?: string,
  font: string = "kice:gothic",
) {
  let u = x;
  let wasUnderlined = false;
  for (const run of row.runs) {
    u += run.gap;
    if (run.blank) p.rect(u, v - fs * 0.655, run.width, fs * 1.31, Math.max(sw, fs * 0.04), "white", ink);
    p.text(u + (run.blank ? run.width / 2 : 0), v, run.text, {
      fontSize: run.blank ? fs : (row.inkSize ?? fs),
      font,
      fill: color,
      align: run.blank ? "center" : "left",
    });
    if (run.underline) {
      const bottom = v + fs * 0.625;
      p.line(u - (wasUnderlined ? run.gap : 0), bottom, u + run.width, bottom, fs * 0.054, color ?? ink);
    }
    wasUnderlined = run.underline;
    u += run.width;
  }
}

export function paintCard(
  p: DiagramPainter,
  c: CardStyle,
  at: DiagramPoint,
  label: Label,
  pointer?: ExamCardMark["pointer"],
  wires?: DiagramPainter,
  footer?: CardFooter,
) {
  const {x, y} = at;
  const {rows, title, dividerY, px, right, fs, width, height, badge, footerHeight, onlyFooter, footerRows} = cardLayout(
    c,
    label.text,
    label.fontSize,
    footer,
  );
  const ink = c.stroke ?? "#111111",
    sw = c.strokeWidth ?? 1;
  const tail = pointer ? cardPointer(wires ?? p, c, at, pointer, width, height, fs, ink, !wires) : undefined;
  const box = {width, height, corner: c.corner};
  if (tail) p.path(calloutGeometry(at, {...box, tail: tail.tail}, tail.side).d, sw, c.fill ?? "white", ink);
  else p.frame(x, y, box, sw, c.fill ?? "white", ink);
  if (footer) {
    const bottom = y + height / 2,
      top = bottom - footerHeight;
    if (!onlyFooter) {
      const left = x - width / 2 + sw / 2;
      const right = x + width / 2 - sw / 2;
      const h = bottom - sw / 2;
      const r = Math.max(
        0,
        Math.min(c.corner ?? 0, width / 2, height / 2, footerHeight, height - footerHeight) - sw / 2,
      );
      if (c.fill && c.fill !== "white" && c.fill !== "#ffffff") {
        p.path(`M${left},${top}H${right}V${h - r}q0,${r} ${-r},${r}H${left + r}q${-r},0 ${-r},${-r}Z`, 0, "white");
      }
      if (sw) p.line(left, top, right, top, sw, ink);
    }
    footerRows?.forEach((row) => {
      p.text(x, y + row.y, row.text, {
        fontSize: row.size,
        font: "kice:math",
        fill: label.color,
      });
    });
  }
  if (dividerY != null)
    p.line(x - width / 2 + px, y + dividerY, x + width / 2 - right, y + dividerY, Math.max(0.035 * fs, sw), ink);
  const start = p.marks.length;
  const card = "type" in c && c.type === "examCard" ? (c as ExamCardMark) : undefined;
  const d = card?.imprint && originalRun(card.imprint, "text", label.text, cardStyle(card));
  if (d)
    p.path(d, imprintStroke, label.color ?? "#050505", label.color ?? "#050505", undefined, undefined, undefined, {
      strokeJoin: "round",
    });
  else {
    if (title) paintCardLine(p, title, x + title.x, y + title.y, title.size, sw, ink, label.color, c.font);
    for (const row of rows) {
      paintCardLine(p, row, x + row.x, y + row.y, fs, sw, ink, label.color, c.font);
    }
  }
  bindText(p.marks, start, label.owner, label.key, "block", d ? label.text : undefined);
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
