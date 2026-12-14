import type {ExamPaperMark, PaperEdge} from "./exam-paper-types.js";

export const limit = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
export function paperLayout(m: ExamPaperMark) {
  const {width: w, height: h, binding = "plain", edge = "top", pages = 1, offset = 3.6, fontSize: fs = 20} = m;
  const vertical = edge === "left" || edge === "right";
  const across = vertical ? h : w,
    depth = vertical ? w : h;
  const stack = (pages - 1) * offset;
  const ruled = m.ruling === "lines" || m.ruling === "grid";
  const bindingRow = binding === "wire" || binding === "ring";
  const size = Math.min(
    m.size ?? (binding === "board" ? 16 : binding === "clip" ? 44 : 28),
    depth * (binding === "board" ? 0.45 : 0.8),
    across * (binding === "board" ? 0.45 : 0.78),
  );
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
  const inner = binding === "board" ? Math.min(size * 1.28, w * 0.45, h * 0.45) : 0;
  const foldedTop = binding === "fold" && (edge === "top" || edge === "left");
  const top =
    foldedTop || (edge === "top" && (bindingRow || binding === "clip"))
      ? Math.min(h * 0.8, Math.max(corner, bindingRow ? diameter * 0.9 : size))
      : inner;
  const clear = binding === "fold" && !foldedTop ? size : Math.max(inner, corner);
  const bandCorner = !top && binding !== "fold" ? corner : 0;
  const available = Math.max(0, h - top - clear);
  const bandHeight = limit(
    m.header?.height ?? fs * 1.76,
    Math.min(available, Math.max(bandCorner, fs * 1.1)),
    available,
  );
  const header =
    m.header && m.title && bandHeight > 0
      ? {top, bottom: top + bandHeight, height: bandHeight, left: inner, right: w - inner, corner: bandCorner}
      : undefined;
  return {
    header,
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
