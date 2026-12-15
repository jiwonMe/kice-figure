import type {DiagramPainter} from "../graphics/diagram.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {labelBox, offsetLabel} from "../graphics/diagram-label.js";
import {ellipsePath} from "../graphics/projected.js";
import {withTextOrigin} from "../print/text-source.js";
import type {SignalHighlight, SignalPointStyle} from "./signal-types.js";

export function signalHighlight(at: Point, h: SignalHighlight) {
  const center = {x: at.x + (h.dx ?? 0), y: at.y + (h.dy ?? 0)};
  const a = ((h.angle ?? 0) * Math.PI) / 180;
  const u = {x: Math.cos(a), y: Math.sin(a)},
    v = {x: -u.y, y: u.x};
  const project = (x: number, y: number) => ({
    x: center.x + u.x * x + v.x * y,
    y: center.y + u.y * x + v.y * y,
  });
  const local = (q: Point) => {
    const dx = q.x - center.x,
      dy = q.y - center.y;
    return {x: dx * u.x + dy * u.y, y: dx * v.x + dy * v.y};
  };
  const edge = (toward: Point) => {
    const {x, y} = local(toward);
    const d = Math.hypot(x / h.rx, y / h.ry);
    if (d > 1) return project(x / d, y / d);
  };
  return {center, project, local, edge, d: ellipsePath((x, y) => project(x * h.rx, y * h.ry))};
}

export function paintSignalCaption(p: DiagramPainter, at: Point, k: SignalPointStyle, fs: number) {
  const {highlight: h, label} = k;
  if (!h) return offsetLabel(p, label, at, fs, 0, -fs * 0.74);
  const area = signalHighlight(at, h);
  const color = h.stroke ?? "black",
    width = h.strokeWidth ?? fs * 0.078;
  p.path(area.d, width, undefined, color, "butt", h.dash);
  if (!label?.text) return;
  if (label.leader) {
    const box = labelBox(label, at, fs, 0, -fs * 0.74);
    const edge = area.edge(box);
    if (edge) {
      const dx = box.x - edge.x,
        dy = box.y - edge.y;
      const distance = Math.hypot(dx, dy);
      const trim =
        (label.circle ??
          Math.min(Math.abs((box.width * distance) / (2 * dx)), Math.abs((box.height * distance) / (2 * dy)))) + width;
      if (distance > trim + width) {
        const from = {x: box.x - (dx * trim) / distance, y: box.y - (dy * trim) / distance};
        const to = {x: edge.x + (dx * width) / distance, y: edge.y + (dy * width) / distance};
        const sw = Math.min(width, fs * 0.048);
        if (h.arrow) p.arrow(from, to, sw, fs * 0.41, fs * 0.23, false, color);
        else p.line(from.x, from.y, to.x, to.y, sw, color);
      }
    }
  }
  offsetLabel(p, withTextOrigin(label, {...label, leader: false}), at, fs, 0, -fs * 0.74);
}
