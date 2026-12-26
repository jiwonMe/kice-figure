import {t as tr} from "../i18n/index.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {polyline} from "../graphics/snap/edges.js";
import {outlineEdges} from "../graphics/snap/outline.js";
import type {Boundary} from "../graphics/snap/pick.js";
import {curvePath} from "../graphics/cubic.js";
import {plateGeometry} from "../illustration/bitmap-geometry.js";
import type {BitmapPlateMark} from "../illustration/bitmap-types.js";
import type {ContourDrawingMark} from "./contour-types.js";
import {guideStroke} from "./guide-geometry.js";
import type {DrawingGuideMark} from "./guide-types.js";

type Drawing = DrawingGuideMark | ContourDrawingMark | BitmapPlateMark;

/** Trace the construction itself so a point can land in a dashed gap, at
 * the very tip of an arrow, or on a different stroke of its own layer. */
export function drawingSurfaces(m: Drawing, z: number, moving: ReadonlySet<string> = new Set()): Boundary[] {
  const targets: Boundary[] = [];
  const add = (id: string, label: string, kind: Boundary["kind"], path: string, vertices?: Point[]) => {
    const edges = path ? outlineEdges(path, 0.012 / z) : [];
    if (edges.length || vertices?.length) targets.push({id, label, kind, path, edges, vertices});
  };
  if (m.type === "contourDrawing") {
    for (const [i, s] of m.shapes.entries()) {
      if (
        moving.has("shapes:" + s.id) ||
        s.opacity === 0 ||
        ((s.strokeOpacity === 0 || s.stroke === "none" || (s.strokeWidth ?? m.strokeWidth) === 0) &&
          !(s.fill && s.fill !== "none" && s.fillOpacity !== 0) &&
          !s.pattern)
      )
        continue;
      const key = "knots:" + i + ":";
      const knots = s.knots;
      const fixed = knots.map((_, j) => !moving.has(key + j));
      const vertices = knots.filter((_, j) => fixed[j]);
      const count = s.closed ? knots.length : knots.length - 1;
      let path = "";
      if (fixed.every(Boolean)) path = curvePath(s.closed ? [...knots, knots[0]] : knots) + (s.closed ? "Z" : "");
      else {
        // Remove both segments that deform with a dragged Bézier knot.
        for (let j = 0; j < count; j++) {
          const next = (j + 1) % knots.length;
          if (fixed[j] && fixed[next]) path += curvePath([knots[j], knots[next]]);
        }
      }
      add("shape:" + i, s.title ?? tr("펜 경로"), s.closed ? "shape" : "line", path, vertices);
    }
  } else if (m.type === "drawingGuide") {
    for (const [i, g] of (m.guides ?? []).entries()) {
      const id = "guides:" + i;
      if (moving.has(id) || g.kind === "dimension" || g.kind === "lengthArc") continue;
      add(
        id,
        g.kind === "arrow" || g.kind === "double" ? tr("화살표") : tr("보조선"),
        "line",
        guideStroke(g, g.from, g.to, m.fontSize ?? 18).full,
        [g.from, g.to],
      );
    }
    for (const [i, g] of (m.angles ?? []).entries()) {
      const id = "angles:" + i;
      if (moving.has(id)) continue;
      if (g.rays !== false)
        for (const [j, p] of [g.from, g.to].entries())
          add(id + ":" + j, tr("각의 변"), "line", curvePath([g.vertex, p]), [g.vertex, p]);
      else add(id, tr("각의 꼭짓점"), "point", "", [g.vertex]);
    }
  } else {
    const vertices = [
      {x: 0, y: 0},
      {x: m.width, y: 0},
      {x: m.width, y: m.height},
      {x: 0, y: m.height},
    ];
    targets.push({id: "plate", label: tr("이미지 가장자리"), kind: "border", vertices, edges: polyline(vertices, true)});
    for (const [i, n] of m.notes.entries()) {
      const id = "note:" + i;
      if (moving.has(id) || n.hidden || n.kind === "label" || n.kind === "dimension") continue;
      const {grips, ink} = plateGeometry(m, n);
      if (n.kind === "point") add(id, tr("표시점"), "point", "", [grips.a]);
      else if (ink[0]) {
        const shape = n.kind === "box" || n.kind === "ellipse";
        const endpoints = grips.b ? [grips.a, grips.b] : [grips.a];
        add(
          id,
          shape ? tr("표시선") : tr("보조선"),
          shape ? "shape" : "line",
          ink[0].d,
          n.kind === "ellipse" ? undefined : n.kind === "leader" ? [grips.a] : endpoints,
        );
      }
    }
  }
  return targets;
}
