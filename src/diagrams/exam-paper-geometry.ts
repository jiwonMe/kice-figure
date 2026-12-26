import type {ExamPaperMark, PaperEdge} from "./exam-paper-types.js";

export const limit = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
// All fittings, including the grip at the bottom of a screen, live inside
// the page dimensions. Title, grid and canvas grips share the same face.
function boardFace(m: ExamPaperMark, size: number) {
  const {width: w, height: h, boardStyle: style = "frame", screenPull: pull = "bar"} = m;
  const roller = Math.min(m.roller ?? (13.5 * (m.fontSize ?? 20)) / 20, w * 0.13, h * 0.15);
  const cap =
    style === "screen"
      ? Math.min(size * 2 + (pull === "ring" ? 0 : roller * (pull === "loop" ? 0.165 : 0.23)), w * 0.16)
      : 0;
  const foot = style === "screen" ? roller * (pull === "bar" ? 0.781 : pull === "loop" ? 0.59 : 2.95) : 0;
  const inset =
    style === "monitor"
      ? size * 2.07
      : style === "screen"
        ? cap + size
        : style === "whiteboard"
          ? size * 2
          : style === "panel"
            ? size
            : Math.min(size * 1.28, w * 0.45, h * 0.45);
  const top = style === "screen" ? roller + (pull === "bar" ? size * 1.084 : 0) : style === "frame" ? inset : size;
  const bottom =
    style === "screen"
      ? foot + size * (pull === "loop" ? 0.75 : pull === "ring" ? 1.038 : 1)
      : style === "whiteboard"
        ? size * 3.57
        : style === "panel"
          ? size * 2.1
          : top;
  return {inset, top, bottom, roller, cap, foot, style, pull};
}
export function paperLayout(m: ExamPaperMark) {
  const {width: w, height: h, binding = "plain", edge = "top", pages = 1, offset = 3.6, fontSize: fs = 20} = m;
  const vertical = edge === "left" || edge === "right";
  const across = vertical ? h : w,
    depth = vertical ? w : h;
  const stack = (pages - 1) * offset;
  const ruled = m.ruling === "lines" || m.ruling === "grid";
  const bindingRow = binding === "wire" || binding === "ring";
  const framed = binding === "board";
  const style = framed ? m.boardStyle : undefined;
  const maxSize = style === "whiteboard" ? 0.17 : style === "screen" || style === "monitor" || style === "panel" ? 0.2 : framed ? 0.45 : 0.8;
  const defaultSize =
    style === "monitor"
      ? 12
      : style === "screen"
        ? 6
        : style === "whiteboard"
          ? 7
          : style === "panel"
            ? 9
          : framed
            ? 16
            : binding === "clip"
              ? 44
              : 28;
  const size = Math.min(m.size ?? defaultSize, depth * maxSize, across * Math.min(maxSize, 0.78));
  const corner = Math.min(w / 2, h / 2, m.corner ?? 0);
  const inset = Math.min(across * 0.46, Math.max(corner, m.ringInset ?? size * 0.92));
  const span = across - 2 * inset;
  const rings = m.rings ?? limit(Math.round(1 + span / (size * 0.94)), 2, 96);
  const spacing = span / (rings - 1);
  const diameter = Math.min(size, spacing * 1.34);
  // Local x runs along the binding. Positive y always points into the page.
  const xy = (u: number, v: number) => {
    if (edge === "top") return {x: u, y: v};
    if (edge === "left") return {x: v, y: u};
    if (edge === "bottom") return {x: u, y: h - v};
    return {x: w - v, y: u};
  };
  const at = limit((m.at ?? 0.07) * across, size * 0.48, across - size * 0.48);
  const fold = foldCorner(edge, w, h, size);
  const pitch = Math.max(m.pitch ?? 24, h / 180, m.ruling === "grid" ? w / 180 : 0);
  const margin = Math.min(m.margin ?? 12, w / 2, h / 2);
  const titleX = limit((m.titleAt ?? 0.5) * w, Math.min(w / 2, corner + fs), Math.max(w / 2, w - corner - fs));
  // A header belongs inside the sheet. Reserve real hardware above it, and
  // keep its divider out of the diagonal of a folded top corner.
  const board = framed ? boardFace(m, size) : undefined;
  const inner = board?.inset ?? 0;
  const foldedTop = binding === "fold" && (edge === "top" || edge === "left");
  const top =
    foldedTop || (edge === "top" && (bindingRow || binding === "clip"))
      ? Math.min(h * 0.8, Math.max(corner, bindingRow ? diameter * 0.9 : size))
      : (board?.top ?? 0);
  const clear = binding === "fold" && !foldedTop ? size : Math.max(board?.bottom ?? 0, corner);
  const bandCorner = !top && binding !== "fold" ? corner : 0;
  const available = Math.max(0, h - top - clear);
  const bandHeight = limit(
    m.header?.height ?? fs * 1.76,
    Math.min(available, Math.max(bandCorner, fs * 1.1)),
    available,
  );
  const heading =
    m.title && !m.header && board && board.style !== "frame" && available > 0
      ? {top, height: Math.min(fs * 1.58, available), left: inner, right: w - inner}
      : undefined;
  const header =
    m.header && m.title && bandHeight > 0
      ? {top, bottom: top + bandHeight, height: bandHeight, left: inner, right: w - inner, corner: bandCorner}
      : undefined;
  return {
    header,
    heading,
    board,
    w,
    h,
    fs,
    edge,
    vertical,
    across,
    depth,
    xy,
    binding,
    size,
    bindingRow,
    rings,
    inset,
    spacing,
    diameter,
    corner,
    at,
    stack,
    offset,
    pages,
    fold,
    ruled,
    pitch,
    margin,
    titleX,
  };
}
function foldCorner(edge: PaperEdge, w: number, h: number, size: number) {
  const right = edge === "top" || edge === "right";
  const bottom = edge === "right" || edge === "bottom";
  const x = right ? w : 0,
    y = bottom ? h : 0,
    dx = right ? -size : size,
    dy = bottom ? -size : size;
  return {x, y, dx, dy, tip: {x: x + dx, y: y + dy}, angle: (Math.atan2(dy, dx) * 180) / Math.PI};
}
export type PaperGeometry = ReturnType<typeof paperLayout>;
