import type {LinearGradient} from "vega";
import type {DiagramPainter} from "../graphics/diagram.js";
import type {PaperGeometry} from "./exam-paper-geometry.js";
import type {ExamPaperMark} from "./exam-paper-types.js";

type Face = NonNullable<PaperGeometry["board"]>;
const metal: LinearGradient = {
  gradient: "linear",
  x1: 0,
  x2: 0,
  y1: 0,
  y2: 1,
  stops: [
    {offset: 0, color: "#d8d8d8"},
    {offset: 0.28, color: "#f1f1f1"},
    {offset: 1, color: "#afafaf"},
  ],
};
const darkMetal: LinearGradient = {
  ...metal,
  stops: [
    {offset: 0, color: "#4e4e4e"},
    {offset: 0.48, color: "#a0a0a0"},
    {offset: 1, color: "#454545"},
  ],
};

function rollerScreen(p: DiagramPainter, m: ExamPaperMark, face: Face, size: number) {
  const {width: w, height: h, stroke: ink = "#111111", strokeWidth: sw = 0.85} = m;
  const {roller: d, cap, foot, pull, top, inset, bottom} = face;
  const y = h - foot,
    cx = w / 2;
  if (pull === "loop") {
    const v = d * 1.08;
    const path = `M${cx - v} ${y - size}v${size + foot * 0.55}q0 ${foot * 0.34} ${foot * 0.37} ${foot * 0.34}h${2 * v - foot * 0.74}q${foot * 0.37} 0 ${foot * 0.37} ${-foot * 0.34}V${y - size}`;
    p.path(path, d * 0.22, undefined, ink);
    p.path(path, d * 0.14, undefined, "#f5f5f5");
  } else if (pull === "ring") {
    const cy = h - d * 0.61;
    p.rect(cx - d * 0.17, y, d * 0.34, cy - y, sw, m.pageFill ?? "#cccccc", ink);
    p.circle(cx, cy, d * 0.6, sw, "#cccccc", ink);
    p.circle(cx, cy, d * 0.36, sw, "#ffffff", ink);
  }
  p.rect(cap, d * 0.5, w - 2 * cap, y - d * 0.5, sw, m.pageFill ?? "#cbcbcb", ink);
  p.rect(inset, top, w - 2 * inset, h - top - bottom, sw, m.fill ?? "#ffffff", ink);
  // The end caps project beyond the rolled fabric, with a narrow highlight
  // across each shaft. The grip is behind the lower edge of the screen.
  function shaft(x: number, y: number, height: number, lip: number, round: boolean) {
    const radius = round ? height * 0.5 : 0,
      span = w - 2 * x;
    const rod = (u: number, v: number, l: number, t: number, r: number, fill: LinearGradient) => {
      const path = `M${u + r},${v}H${u + l - r}c${r * 1.31} 0 ${r * 1.31} ${t} 0 ${t}H${u + r}c${-r * 1.31} 0 ${-r * 1.31} ${-t} 0 ${-t}Z`;
      p.path(path, sw, fill, ink);
    };
    // The end caps are behind the shaft only at its ends. Extending
    // their outline across the sheet would add two dark horizontal rules.
    const depth = lip + Math.max(radius, height * 0.1);
    const capHeight = pull === "loop" ? height * 0.55 : round ? height * 1.12 : height;
    const capY = y + (height - capHeight) / 2;
    for (const start of [x, x + span - depth])
      rod(start, capY, depth, capHeight, Math.min(depth * 0.38, radius * 0.78), darkMetal);
    rod(x + lip, y, span - 2 * lip, height, radius * 0.6, metal);
  }
  shaft(0, 0, d, pull === "ring" ? d * 0.85 : pull === "loop" ? d * 0.23 : d * 0.69, true);
  if (pull !== "loop") {
    const rail = pull === "ring" ? d * 0.83 : foot;
    shaft(Math.max(0, cap - d * (pull === "ring" ? 1 : 0.43)), y, rail, rail * 0.37, pull === "ring");
  }
}

export function drawBoard(p: DiagramPainter, m: ExamPaperMark, face: Face, size: number) {
  const {width: w, height: h, stroke: ink = "#111111", strokeWidth: sw = 1, fill = "#ffffff"} = m;
  const {style, inset, top, bottom} = face;
  if (style === "screen") return rollerScreen(p, m, face, size);
  if (style === "panel") {
    // The interactive display of the 2028 sample items: a rounded rim and a
    // shallow tray of slots that hangs below its right half.
    const body = h - size * 1.1,
      grey = m.pageFill ?? "#c8c8c8",
      tray = Math.min(size * 7.6, w * 0.22),
      x = w * 0.84 - tray;
    p.path(
      `M${x},${body}v${size * 0.62}q0,${size * 0.48} ${size * 0.48},${size * 0.48}h${tray - size * 0.96}q${size * 0.48},0 ${size * 0.48},${-size * 0.48}v${-size * 0.62}Z`,
      sw,
      grey,
      ink,
    );
    for (let i = 0; i < 4; i++) {
      const u = x + tray * (0.1 + i * 0.215);
      p.line(u, body + size * 0.55, u + tray * 0.15, body + size * 0.55, size * 0.26, "#4c4c4c");
    }
    p.frame(w / 2, body / 2, {width: w, height: body, corner: m.corner || size * 0.92}, sw, grey, ink);
    p.rect(inset, top, w - 2 * inset, h - top - bottom, sw * 0.7, fill, ink);
    return;
  }
  if (style === "whiteboard") {
    const edge = h - 2.57 * size;
    p.rect(size, 0, w - 2 * size, edge, sw, m.pageFill ?? "#b2b2b2", ink);
    p.rect(inset, top, w - inset * 2, h - top - bottom, sw, fill, ink);
    p.path(`M${size},${edge}H${w - size}L${w},${h - size}H0Z`, sw, "#e5e5e5", ink);
    p.rect(0, h - size, w, size, sw, m.pageFill ?? "#b2b2b2", ink);
    return;
  }
  p.rect(0, 0, w, h, sw, m.pageFill ?? "#7e7e7e", ink);
  p.path(`M${size * 0.27} ${h - size * 0.35}V${size * 0.3}H${w - size * 0.28}`, size * 0.16, undefined, "#afafaf");
  const rim = size * 0.4,
    outer = inset - rim;
  p.rect(outer, top - rim, w - 2 * outer, h - top - bottom + 2 * rim, sw, "#4c4c4c", ink);
  p.rect(inset, top, w - 2 * inset, h - top - bottom, sw, fill, ink);
  const cx = w - outer / 2,
    cy = h - size * 1.04;
  p.circle(cx, cy, size * 0.41, sw * 0.8, "#c2c2c2", ink);
  p.circle(cx, cy, size * 0.23, sw * 0.58, "#eeeeee", ink);
  for (const sign of [1, -1]) {
    const y = cy - size * 1.08 - sign * size * 0.14;
    p.path(`M${cx - size * 0.2} ${y}h${size * 0.4}l${-size * 0.2} ${-size * sign * 0.43}Z`, 0, ink);
  }
}
