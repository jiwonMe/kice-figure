import type {DrawingGuideMark} from "./guide-types.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {diagramAngle, diagramGuide} from "../graphics/diagram-guides.js";
import {offsetLabel} from "../graphics/diagram-label.js";
export function drawingGuide(m: DrawingGuideMark) {
  const fs = m.fontSize ?? 18;
  const p = new DiagramPainter(m.strokeWidth ?? 1.1);
  for (const item of m.guides ?? []) diagramGuide(p, item, item.from, item.to, fs);
  for (const item of m.angles ?? []) {
    if (item.rays !== false) {
      for (const end of [item.from, item.to]) p.line(item.vertex.x, item.vertex.y, end.x, end.y);
    }
    diagramAngle(p, item, item.vertex, item.from, item.to, fs);
  }
  offsetLabel(p, m.formula, {x: 0, y: 0}, fs);
  // Standalone text boxes and speech balloons use the drawing tool's pen.
  p.annotate(m.annotations, p.strokeWidth, p.strokeWidth);
  return p.group(m);
}
