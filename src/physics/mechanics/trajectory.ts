import {DiagramPainter} from "../../graphics/diagram.js";
import {offsetLabel} from "../../graphics/diagram-label.js";
import {trajectoryLayout} from "./trajectory-geometry.js";
import type {TrajectoryMark} from "./trajectory-types.js";

export function trajectory(m: TrajectoryMark) {
  const {curves, points, fs, sw} = trajectoryLayout(m),
    painter = new DiagramPainter(sw);
  for (const {arc, path} of curves)
    if (arc.line !== "hidden") {
      painter.path(
        path,
        arc.strokeWidth ?? sw,
        undefined,
        arc.stroke ?? "black",
        "butt",
        arc.line === "solid" ? undefined : (arc.dash ?? [fs * 0.18, fs * 0.14]),
      );
    }
  for (const {
    p,
    arrow,
    heading,
    foot,
    contact,
    anchor: {x, y},
    kind,
    radius: r,
  } of points) {
    if (arrow && arrow.v.length !== 0)
      painter.arrow(arrow.start, arrow.tip, arrow.strokeWidth, arrow.headLength, arrow.headWidth);
    if (!r) continue;
    if (heading) {
      painter.arrow(heading.start, heading.tip, 0, 2 * r, 1.52 * r, false, p.fill);
      continue;
    }
    const fill = p.fill ?? (kind === "dot" ? "black" : kind === "ball" ? "#e5e5e5" : "white");
    const w = p.strokeWidth ?? (kind === "dot" ? 0 : sw);
    if (kind === "ghost" || p.dash) {
      painter.path(
        `M${x + r},${y}a${r},${r} 0 1 1 ${-r * 2},0a${r},${r} 0 1 1 ${r * 2},0Z`,
        w,
        fill,
        "black",
        "butt",
        p.dash ?? [fs * 0.13, fs * 0.105],
      );
    } else painter.circle(x, y, r, w, fill);
    if (p.center) painter.circle(x, y, p.center, 0, "black");
    if (contact?.dot) painter.circle(foot.x, foot.y, contact.dot, 0, "black");
  }
  for (const {p, anchor, arrow, labelDy} of points) {
    offsetLabel(painter, p.label, anchor, fs, 0, labelDy);
    if (arrow) offsetLabel(painter, arrow.v.label, arrow.shaft, fs, 0, -fs * 0.8);
  }
  painter.annotate(m.annotations);
  return painter.group(m);
}
