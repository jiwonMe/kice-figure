import {limit, paperLayout} from "./exam-paper-geometry.js";
import type {ExamPaperMark as Paper, Binding, PaperEdge} from "./exam-paper-types.js";

const r = (n: number) => Math.round(n * 1e4) / 1e4;
const presets: Record<Binding, [number, number, number]> = {
  plain: [1, 0, 28],
  clip: [3, 0, 44],
  ring: [3, 15, 30],
  wire: [3, 8, 30],
  fold: [1, 0, 36],
  board: [1, 0, 16],
};
export function paperBinding(m: Paper, binding: Binding): Paper {
  const [pages, corner, size] = presets[binding];
  const scale = (m.fontSize ?? 20) / 20;
  const {size: _s, at, edge, rings, ringInset, boardStyle, screenPull, roller, ...frame} = m;
  return {
    ...frame,
    binding,
    pages,
    corner: r(corner * scale),
    size: r(size * scale),
    ...(binding === "fold"
      ? {edge: "right"}
      : m.title && (binding === "ring" || binding === "wire")
        ? {edge: "left"}
        : {}),
  };
}
export function classroomBoard(m: Paper, style: NonNullable<Paper["boardStyle"]>): Paper {
  const {roller, screenPull, ...next} = m.binding === "board" ? m : paperBinding(m, "board");
  const defaultSize = {frame: 16, monitor: 12, panel: 9, screen: 6, whiteboard: 7};
  return {...next, boardStyle: style, size: r((defaultSize[style] * (m.fontSize ?? 20)) / 20)};
}
export function makeExamPaper(cx: number, cy: number, unit = 1): Paper {
  return paperBinding(
    {
      type: "examPaper",
      x: r(cx - 268 * unit),
      y: r(cy - 125 * unit),
      width: r(536 * unit),
      height: r(250 * unit),
      fontSize: r(20 * unit),
      strokeWidth: r(unit),
      offset: r(3.6 * unit),
    },
    "clip",
  );
}

export function moveBinding(m: Paper, x: number, y: number, shift = false) {
  const q = paperLayout(m);
  const dist: Record<PaperEdge, number> = {top: y, right: q.w - x, bottom: q.h - y, left: x};
  const side = shift ? q.edge : (Object.keys(dist) as PaperEdge[]).sort((a, b) => dist[a] - dist[b])[0];
  const next = {...m, edge: side};
  if (q.binding === "clip") {
    const at = side === "left" || side === "right" ? y / q.h : x / q.w;
    next.at = r(limit(shift ? Math.round(4 * at) / 4 : at, 0, 1));
  }
  return next;
}
export function resizePaper(m: Paper, side: PaperEdge, dx: number, dy: number, shift = false, alt = false): Paper {
  const x = side === "left" || side === "right",
    lead = side === "left" || side === "top";
  const extent = x ? m.width : m.height;
  const low = Math.min(extent, 18);
  const len = Math.max(low, extent + (x ? dx : dy) * (lead ? -1 : 1) * (alt ? 2 : 1));
  const factor = len / extent;
  const w = x ? len : shift ? m.width * factor : m.width;
  const h = !x ? len : shift ? m.height * factor : m.height;
  return {
    ...m,
    width: r(w),
    height: r(h),
    x: r(m.x - (w - m.width) * (alt || !x ? 0.5 : lead ? 1 : 0)),
    y: r(m.y - (h - m.height) * (alt || x ? 0.5 : lead ? 1 : 0)),
  };
}

export function examPaperPart(m: Paper, key: string) {
  if (key === "binding" && m.binding && m.binding !== "plain") return key;
  if (key === "title" && m.title) return key;
  if (key === "stack" && (m.pages ?? 1) > 1) return key;
  if (key === "ruling" && m.ruling && m.ruling !== "none") return key;
}
export function removeExamPaperPart(m: Paper, key: string): Paper {
  const next = {...m};
  switch (examPaperPart(m, key)) {
    case "binding":
      delete next.binding;
      delete next.boardStyle;
      delete next.screenPull;
      delete next.roller;
      delete next.size;
      delete next.at;
      delete next.rings;
      delete next.ringInset;
      delete next.edge;
      break;
    case "title":
      delete next.title;
      delete next.titleAt;
      delete next.header;
      break;
    case "stack":
      delete next.pages;
      break;
    case "ruling":
      delete next.ruling;
      break;
  }
  return next;
}
