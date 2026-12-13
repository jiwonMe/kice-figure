import type {RayDiagramMark} from "./ray-types.js";
import {drawRayObject} from "./ray-object.js";
import {DiagramPainter} from "../../graphics/diagram.js";
import {rayLayout} from "./ray-geometry.js";
import {offsetPoint, directionOf} from "../../graphics/diagram-vector.js";
import {diagramGuide} from "../../graphics/diagram-guides.js";
import {diagramText} from "../../graphics/diagram-text.js";
import {offsetLabel} from "../../graphics/diagram-label.js";

export function rayDiagram(m: RayDiagramMark) {
  const p = new DiagramPainter(m.strokeWidth ?? 1.14);
  const {objects, media, boundaries, positions, rays, angles, guides, fs} = rayLayout(m);
  for (const {area, d} of media) p.path(d, area.strokeWidth ?? 0, area.fill ?? "white");
  for (const {edge, d} of boundaries)
    if (!edge.hidden)
      p.path(d, edge.strokeWidth ?? p.strokeWidth, undefined, edge.stroke ?? "black", undefined, edge.dash);
  for (const {node, normal} of positions) {
    if (!normal || !node.normal) continue;
    const {a, b} = normal;
    p.path(
      "M" + [a.x, a.y] + "L" + [b.x, b.y],
      node.normal.strokeWidth ?? 0.94,
      undefined,
      "black",
      undefined,
      node.normal.dash ?? [4, 3],
    );
  }
  for (const {guide, a, b} of guides) diagramGuide(p, guide, a, b, fs);
  for (const {ray, d, legs} of rays) {
    const width = ray.strokeWidth ?? 2.25,
      head = ray.headSize ?? fs * 0.5;
    p.path(d, width, undefined, "black", undefined, ray.dash);
    for (const {at, length, angle, tip} of legs) {
      if (!at || length < 0.001) continue;
      const size = Math.min(length, head);
      p.arrow(offsetPoint(tip, angle, -size), tip, width, size, size * 0.7);
    }
    if (ray.emitter) {
      const {width: w, length: h, fill = "white"} = ray.emitter;
      const {a, angle} = legs[0];
      const pt = (x: number, y: number) => {
        const q = offsetPoint(offsetPoint(a, angle, -x), angle + 90, y);
        return q.x + "," + q.y;
      };
      p.path("M" + [pt(0, -w / 2), pt(h, -w / 2), pt(h, w / 2), pt(0, w / 2)].join("L") + "Z", 1.1, fill);
      if (fill !== "white") {
        const b = offsetPoint(a, angle, -w * 0.5);
        p.circle(b.x, b.y, w * 0.13, 0, "white");
      }
    }
  }
  for (const {item, path, mid, label, size, sweep} of angles) {
    if (Math.abs(sweep) > 0.001) p.path(path, 0.92);
    if (item.label) {
      if (item.leader) {
        const a = offsetPoint(label, directionOf(label, mid), size * 0.65);
        if (Math.hypot(a.x - mid.x, a.y - mid.y) > 1) p.arrow(a, mid, 0.88, size * 0.42, size * 0.23);
      }
      p.label(item, "label", () =>
        diagramText(
          p,
          label.x,
          label.y,
          item.label === "auto" ? Number(Math.abs(sweep).toFixed(1)) + "°" : item.label!,
          size,
        ),
      );
    }
  }
  for (const item of objects) drawRayObject(p, item);
  for (const {node, p: pos} of positions) {
    if (node.dot) p.circle(pos.x, pos.y, node.dot, 0, "black");
    offsetLabel(p, node.label, pos, fs, 0, -fs * 0.68);
  }
  for (const {area, center} of media) offsetLabel(p, area.label, center, fs);
  p.annotate(m.annotations, 1);
  return p.group(m);
}
