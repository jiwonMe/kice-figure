import {polygon} from "../graphics/projected.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {offsetPoint} from "../graphics/diagram-vector.js";
import {flowLayout, type FlowFrame} from "./flow-geometry.js";
import type {FlowDiagramMark} from "./flow-types.js";

export function flowDiagram(m: FlowDiagramMark) {
  const {fs, sw, containers, leaves, edges} = flowLayout(m),
    p = new DiagramPainter(sw);
  function node(q: FlowFrame) {
    const {n, shape} = q;
    if (q.cell) {
      const w = n.strokeWidth ?? sw;
      p.path(q.cell.path, w, n.fill ?? "white");
      p.path(q.cell.tail, w * 0.94, undefined, "black", "round");
      p.path(q.cell.neck, w * 1.86, undefined, "black", "round");
    } else if (shape !== "text") p.path(q.d, n.strokeWidth ?? sw, n.fill ?? "white", "black", undefined, n.dash);
    offsetLabel(p, n.label, q, fs, 0, q.labelY);
    let surface: number | undefined;
    if (shape === "ellipse" && n.caption?.leader) {
      const dx = n.caption.dx ?? 0,
        dy = n.caption.dy ?? q.h + fs * 0.76;
      surface =
        n.caption.leaderPath === "xFirst"
          ? q.w
          : n.caption.leaderPath === "yFirst"
            ? q.h
            : Math.hypot(dx, dy) / Math.max(0.0001, Math.hypot(dx / q.w, dy / q.h));
    }
    offsetLabel(p, n.caption, q, fs, 0, q.h + fs * 0.76, surface);
  }
  containers.forEach(node);
  const paths = edges.flatMap((q) => [q, ...q.branches.map((b) => b.path)]);
  for (const {line, edge: e, front, rear, pair, headSize} of paths)
    if (line) {
      if (pair) {
        for (const {a, b} of pair.arrows) p.arrow(a, b, e.strokeWidth ?? sw, headSize, e.headWidth ?? headSize * 0.68);
        if (pair.frame)
          p.path(
            pair.frame,
            e.frame!.strokeWidth ?? 0.92,
            undefined,
            "black",
            undefined,
            e.frame!.dash ?? [3.23, 2.34],
          );
        continue;
      }
      p.path(line, e.strokeWidth ?? sw, undefined, "black", undefined, e.dash);
      for (const head of [front, rear])
        if (head && head.size > 0.0001) {
          const base = offsetPoint(head.tip, head.angle, -head.size);
          if (e.headShape === "triangle")
            p.path(
              polygon(
                head.tip,
                offsetPoint(base, head.angle + 90, head.width / 2),
                offsetPoint(base, head.angle - 90, head.width / 2),
              ),
              0,
              "black",
            );
          else p.arrow(base, head.tip, 0, head.size, head.width);
        }
    }
  leaves.forEach(node);
  for (const path of paths)
    for (const key of ["label", "caption"] as const) {
      const t = path.edge[key];
      if (!t) continue;
      const {origin, dx, dy} = path.captionPosition(key, fs);
      offsetLabel(p, t, origin, fs, dx, dy);
    }
  p.annotate(m.annotations);
  return p.group(m);
}
