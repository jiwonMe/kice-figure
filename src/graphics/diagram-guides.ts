import {withTextOrigin} from "../print/text-source.js";
import type {RadialGradient} from "vega";
import type {DiagramPoint, DiagramGuide, DiagramAngleGuide} from "./diagram-types.js";
import {guideStroke} from "../drawing/guide-geometry.js";
import {fitDash, lengthArc} from "../drawing/length-arc.js";
import type {DiagramPainter} from "./diagram.js";
import type {Orbit} from "../earth/orbit-types.js";
import {diagramText} from "./diagram-text.js";
import {dimension, dimensionBaseline} from "./diagram-dimension.js";
import {printLabelWidth} from "../print/typography.js";
import {degrees, orbitArc, orbitPoint, rad} from "../earth/orbit-geometry.js";

const xy = (p: DiagramPoint) => p.x + "," + p.y;
export const highlight: RadialGradient = {
  gradient: "radial",
  x1: 0.42,
  y1: 0.42,
  r1: 0,
  x2: 0.5,
  y2: 0.5,
  r2: 0.55,
  stops: [
    {offset: 0, color: "#fff"},
    {offset: 1, color: "#717171"},
  ],
};

export function diagramGuide(
  p: DiagramPainter,
  g: DiagramGuide<unknown>,
  a: DiagramPoint,
  b: DiagramPoint,
  size: number,
) {
  if (g.kind === "dimension") {
    dimension(
      p,
      a,
      b,
      withTextOrigin(g, {
        ...g,
        baseline: dimensionBaseline(a, b, g, size),
      }),
      size,
    );
    return;
  }
  if (Math.hypot(b.x - a.x, b.y - a.y) < 0.001) return;
  if (g.kind === "lengthArc") {
    const {pieces, label} = lengthArc(g, a, b, size);
    for (const {d, length} of pieces)
      p.path(d, g.strokeWidth ?? 0.9, undefined, g.stroke, undefined, g.dash && fitDash(g.dash, length));
    if (g.label) p.label(g, "label", () => diagramText(p, label.x, label.y, g.label!, g.fontSize ?? size));
    return;
  }
  const {
    mid: {x, y},
    path,
    repeat,
    head,
    rear,
    front,
  } = guideStroke(g, a, b, size);
  const sw = g.strokeWidth ?? 0.95;
  if (head && !g.bend && !g.dash) {
    const h = g.headSize ?? size * 0.43;
    p.arrow(a, b, sw, h, h * 0.7, g.kind === "double", g.stroke);
  } else {
    p.path(path, sw, undefined, g.stroke, repeat ? "round" : undefined, g.dash);
    if (head) {
      p.arrow(front, b, 0, head, head * 0.7, false, g.stroke);
      if (g.kind === "double") p.arrow(rear, a, 0, head, head * 0.7, false, g.stroke);
    }
  }
  if (g.label) {
    const fs = g.fontSize ?? size;
    const w = printLabelWidth(g.label, fs);
    p.rect(x + (g.dx ?? 0) - w / 2 - 2, y + (g.dy ?? 0) - fs * 0.45, w + 4, fs * 0.9, 0, "white");
    p.label(g, "label", () => diagramText(p, x + (g.dx ?? 0), y + (g.dy ?? 0), g.label!, fs));
  }
}

export function diagramAngle(
  p: DiagramPainter,
  g: DiagramAngleGuide<unknown>,
  origin: DiagramPoint,
  from: DiagramPoint,
  to: DiagramPoint,
  size: number,
  source?: {owner: object; key: string},
) {
  const {x, y} = origin,
    r = g.radius;
  const start = Math.atan2(y - from.y, from.x - x) / rad;
  const end = Math.atan2(y - to.y, to.x - x) / rad;
  const sweep = degrees(end - start + 180) - 180;
  const o = {id: "", cx: x, cy: y, rx: r};
  const a = orbitPoint(o, start),
    b = orbitPoint(o, end);
  p.path(
    "M" + xy(a) + (g.square ? "L" + (a.x + b.x - x) + "," + (a.y + b.y - y) + "L" + xy(b) : orbitArc(o, start, sweep)),
    0.9,
  );
  if (g.label) {
    const fs = g.fontSize ?? size,
      mid = orbitPoint(o, start + sweep / 2, fs * 0.85);
    const text = g.label === "auto" ? Number(Math.abs(sweep).toFixed(1)) + "°" : g.label;
    const x = mid.x + (g.dx ?? 0),
      y = mid.y + (g.dy ?? 0);
    p.label(source?.owner ?? g, source?.key ?? "label", () => {
      if (g.haloWidth) p.text(x, y, text, {fontSize: fs, haloWidth: g.haloWidth});
      else diagramText(p, x, y, text, fs);
    });
  }
}

/** Circular or elliptical path ending in a tangent arrowhead. */
export function curvedArrow(
  p: DiagramPainter,
  o: Orbit,
  a: number,
  sign: number,
  size: number,
  offset: number,
  width: number,
  tail?: number,
) {
  const tip = orbitPoint(o, a, offset),
    back = orbitPoint(o, a - sign * 0.01, offset);
  const len = Math.hypot(tip.x - back.x, tip.y - back.y);
  if (tail) {
    const start = a - sign * tail;
    p.path("M" + xy(orbitPoint(o, start, offset)) + orbitArc(o, start, sign * tail, offset), width);
  }
  if (len > 0)
    p.arrow(
      {x: tip.x + ((back.x - tip.x) * size) / len, y: tip.y + ((back.y - tip.y) * size) / len},
      tip,
      width,
      size,
      size * 0.72,
    );
}
