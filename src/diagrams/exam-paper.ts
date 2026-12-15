import {DiagramPainter} from "../graphics/diagram.js";
import {printLabelWidth} from "../print/typography.js";
import {drawBoard} from "./exam-paper-board.js";
import {paperLayout, type PaperGeometry} from "./exam-paper-geometry.js";
import type {ExamPaperMark} from "./exam-paper-types.js";

// The opening and both passages of wire are in binding coordinates. Drawing
// the short rear strand before the paper lets it disappear under the page.
function hardware(p: DiagramPainter, q: PaperGeometry, front: boolean, stroke: string) {
  const {xy, at, diameter: d, rings, inset, spacing, binding} = q;
  const pos = (u: number, v: number) => {
    const pt = xy(u, v);
    return pt.x + "," + pt.y;
  };
  if (binding === "clip") {
    const pt = (u: number, v: number) => pos(at + q.size * u, q.size * v);
    const path = front
      ? "M" +
        pt(0.23, 0.21) +
        " L" +
        pt(-0.2, 0.83) +
        " C" +
        pt(-0.34, 1.03) +
        " " +
        pt(-0.59, 0.84) +
        " " +
        pt(-0.47, 0.66) +
        " L" +
        pt(0.02, -0.036) +
        " Q" +
        pt(0.14, -0.22) +
        " " +
        pt(0.245, 0)
      : "M" + pt(0.245, 0) + " Q" + pt(0.28, 0.06) + " " + pt(0.22, 0.14) + " L" + pt(-0.14, 0.65);
    const sw = q.size * 0.061;
    p.path(path, sw, undefined, stroke, "round");
    p.path(path, sw * 0.63, undefined, "#c8c8c8", "round");
    return;
  }
  if (!q.bindingRow) return;
  for (let i = 0; i < rings; i++) {
    const a = inset + i * spacing;
    const mark = (u: number, v: number) => pos(a + d * u, d * v);
    const slot = xy(a, d * 0.58);
    const ring = binding === "ring";
    if (front) {
      if (ring) p.circle(slot.x, slot.y, d * 0.204, d * 0.033, "#555555", stroke);
      else p.frame(slot.x, slot.y, {width: d * 0.36, height: d * 0.33, corner: d * 0.05}, d * 0.026, "#979797", stroke);
    }
    for (const v of ring ? [0] : [-0.085, 0.085]) {
      const x = v + (ring ? 0.035 : 0);
      const path = front
        ? "M" +
          mark(x, 0.58) +
          " C" +
          mark(x - 0.166, 0.56) +
          " " +
          mark(x - 0.144, -0.39) +
          " " +
          mark(x + 0.043, -0.39) +
          " Q" +
          mark(x + 0.17, -0.39) +
          " " +
          mark(x + 0.194, 0)
        : "M" + mark(x + 0.194, -0.01) + " Q" + mark(x + 0.22, 0.43) + " " + mark(x, 0.58);
      p.path(path, d * (ring ? 0.19 : 0.078), undefined, stroke, "round");
      if (ring) p.path(path, d * 0.123, undefined, "#b9b9b9", "round");
    }
  }
}

function face(p: DiagramPainter, m: ExamPaperMark, q: PaperGeometry) {
  const {w, h, binding, corner, size} = q,
    fill = m.fill ?? "#ffffff",
    ink = m.stroke ?? "#171717",
    sw = m.strokeWidth ?? 1;
  if (binding === "fold") {
    const {x, y, dx, dy} = q.fold;
    p.path("M" + (x + dx) + "," + y + "H" + (w - x) + "V" + (h - y) + "H" + x + "V" + (y + dy) + "Z", sw, fill, ink);
    p.path("M" + (x + dx) + "," + y + "v" + dy + "h" + -dx + "Z", sw, m.pageFill ?? "#d6d6d6", ink);
  } else if (q.board && q.board.style !== "frame") drawBoard(p, m, q.board, size);
  else if (binding === "board") {
    p.rect(0, 0, w, h, 0, "#d6d6d6");
    p.path("M0,0H" + w + "L" + (w - size) + "," + size + "H" + size + "Z", 0, "#c8c8c8");
    p.path("M0," + h + "H" + w + "L" + (w - size) + "," + (h - size) + "H" + size + "Z", 0, "#bcbcbc");
    p.rect(size, size, w - 2 * size, h - 2 * size, 0, "#7c7c7c");
    const lip = size * 0.28;
    p.rect(size + lip, size, w - 2 * (size + lip), h - 2 * size - lip, 0, fill);
    p.rect(0, 0, w, h, sw, undefined, ink);
  } else p.frame(w / 2, h / 2, {width: w, height: h, corner}, sw, fill, ink);
}
function rulings(p: DiagramPainter, m: ExamPaperMark, q: PaperGeometry) {
  if (!q.ruled) return;
  const {w, h, pitch, edge, binding, size, corner, margin} = q;
  const pad = Math.max(margin, corner * 0.6, binding === "board" ? size * 1.4 : 0);
  const clear = binding === "fold" ? size : 0;
  const reserve = (side: string) =>
    Math.max(pad, side === edge && (q.bindingRow || binding === "clip") ? size : 0, clear);
  const ext = q.board?.style !== "frame" ? q.board : undefined;
  const l = Math.max(reserve("left"), (ext?.inset ?? 0) + margin),
    r = w - Math.max(reserve("right"), (ext?.inset ?? 0) + margin),
    t = Math.max(
      reserve("top"),
      (ext?.top ?? 0) + margin,
      q.header ? q.header.bottom + pad : q.heading ? q.heading.top + q.heading.height + pad : 0,
    ),
    b = h - Math.max(reserve("bottom"), (ext?.bottom ?? 0) + margin);
  if (l >= r || t >= b) return;
  const sw = 0.52 * (m.strokeWidth ?? 1),
    color = m.ruleColor ?? "#c8c8c8";
  const ny = Math.floor((b - t) / pitch),
    nx = Math.floor((r - l) / pitch);
  for (let i = 0; i <= ny; i++) {
    const y = (b + t + (2 * i - ny) * pitch) * 0.5;
    p.line(l, y, r, y, sw, color);
  }
  if (m.ruling === "grid")
    for (let i = 0; i <= nx; i++) {
      const x = (r + l + (2 * i - nx) * pitch) * 0.5;
      p.line(x, t, x, b, sw, color);
    }
}

export function examPaper(m: ExamPaperMark) {
  const p = new DiagramPainter(m.strokeWidth ?? 1);
  const q = paperLayout(m);
  const {w, h, pages, offset, corner, titleX, fs} = q;
  const ink = m.stroke ?? "#171717";
  for (let i = pages - 1; i > 0; i--) {
    const dx = i * offset;
    p.frame(w / 2 + dx, h / 2 + dx, {width: w, height: h, corner}, p.strokeWidth, m.pageFill ?? "#d6d6d6", ink);
  }
  hardware(p, q, false, ink);
  face(p, m, q);
  rulings(p, m, q);
  if (q.header && m.title) {
    const {left, right, top, bottom, height, corner: r} = q.header;
    // The top corners follow the paper. The lower edge is a straight rule.
    const path =
      "M" +
      left +
      "," +
      bottom +
      "V" +
      (top + r) +
      (r ? "Q" + left + "," + top + " " + (left + r) + "," + top : "") +
      "H" +
      (right - r) +
      (r ? "Q" + right + "," + top + " " + right + "," + (top + r) : "") +
      "V" +
      bottom +
      "Z";
    p.path(path, p.strokeWidth, m.header?.fill ?? "#e5e5e5", ink);
    const spare = q.bindingRow || q.binding === "clip" ? q.size : 0;
    const gap = Math.min((right - left) * 0.3, Math.max(r, spare, fs * 0.4));
    const line = right - left - 2 * gap;
    const width = Math.max(1, printLabelWidth(m.title, fs));
    const size = Math.min(fs, height * 0.91, (fs * line) / width);
    const x = left + gap + limitCenter(titleX - left - gap, (width * size) / fs, line);
    p.text(x, (top + bottom) / 2, m.title, {fontSize: size, fill: ink}, m, "title");
  }
  hardware(p, q, true, ink);
  if (m.title && q.heading) {
    const {top, height, left, right} = q.heading;
    const line = (right - left) * 0.94;
    const width = Math.max(1, printLabelWidth(m.title, fs));
    const size = Math.min(fs, 0.88 * height, (fs * line) / width);
    const x = left + limitCenter(titleX - left, (width * size) / fs, right - left);
    p.text(x, top + height * 0.5, m.title, {fontSize: size, fill: ink}, m, "title");
  } else if (m.title && !q.header) {
    const gap = Math.min(w, Math.max(fs * 0.6, printLabelWidth(m.title, fs) + fs * 0.52));
    const x = limitCenter(titleX, gap, w);
    p.rect(x - gap / 2, -p.strokeWidth, gap, p.strokeWidth * 2, 0, m.fill ?? "#ffffff");
    p.text(x, 0, m.title, {fontSize: fs, fill: ink}, m, "title");
  }
  p.annotate(m.annotations);
  return p.group(m);
}
function limitCenter(x: number, gap: number, w: number) {
  return Math.max(gap * 0.5, Math.min(w - gap * 0.5, x));
}
