import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {inkPattern} from "../graphics/diagram-pattern.js";
import type {SedimentBlockMark} from "./sediment-block-types.js";
import {blockGeometry, foresets, rippleTraces, point, xy} from "./sediment-block-geometry.js";
import {crackPattern, gradedClasts, laminae} from "./sediment-textures.js";

export function sedimentBlock(m: SedimentBlockMark) {
  const g = blockGeometry(m);
  const {layers, sw, stroke, fs, width, height, span, rise, depth, cap} = g;
  const p = new DiagramPainter(sw);
  const lid = span > 0 && rise > 0,
    wall = span > 0 && depth > 0;
  const surface = lid && m.surfacePattern !== false;
  const top = layers[0];
  if (lid) {
    p.path(cap, 0, m.topFill ?? top.style.fill);
    if (surface && top.bed.pattern)
      inkPattern(p, cap, top.bed.pattern, point((width + depth) / 2, -rise / 2), Math.hypot(width + depth, rise) / 2);
  }
  function clip(path: string, draw: (q: DiagramPainter) => void) {
    const q = new DiagramPainter(sw);
    draw(q);
    if (q.marks.length) p.marks.push({type: "group", clip: {path: {signal: JSON.stringify(path)}}, marks: q.marks});
  }
  for (const l of layers) {
    const {style: s, stroke: ink, bed, face, i, y, h} = l;
    p.path(face, 0, s.fill);
    if (wall) p.path(l.wall, 0, s.sideFill);
    if (bed.pattern) {
      inkPattern(p, face, bed.pattern, l.center, Math.hypot(width, h) / 2);
      if (wall) inkPattern(p, l.wall, bed.pattern, g.side(span / 2, y + h / 2), Math.hypot(depth, h + rise) / 2);
    }
    function line(path: string, d: string) {
      if (d) clip(path, (q) => q.path(d, s.sw, undefined, ink, "butt"));
    }
    if (bed.kind === "graded") {
      const paint = (q: DiagramPainter, paths: string[]) => {
        // Draw a row at a time. The rims of the exposed pebbles cover
        // the row behind, with a bounded number of SVG marks per layer.
        const n = paths.length / s.rows;
        for (let r = 0; r < s.rows; r++) q.path(paths.slice(n * r, n * (r + 1)).join(""), s.sw, s.featureFill, ink);
      };
      clip(face, (q) => paint(q, gradedClasts(width, l, g.front, s.seed)));
      if (wall) clip(l.wall, (q) => paint(q, gradedClasts(span, l, g.side, s.seed + 631)));
    } else if (bed.kind === "cross") {
      const curves = foresets(g, l);
      line(face, curves.map((t) => t.curve).join(""));
      if (wall) line(l.wall, curves.map((t) => t.wall).join(""));
      if (!i && surface) line(cap, curves.map((t) => t.cap).join(""));
    } else if (bed.kind === "ripples") {
      const curves = rippleTraces(g, l);
      line(face, curves.face);
      if (wall) line(l.wall, curves.wall);
    } else if (bed.kind === "lamination" || bed.kind === "cracks") {
      const lines = laminae(g, l);
      if (lines) p.path(lines, s.sw, undefined, ink, "butt");
      if (bed.kind === "cracks") {
        const cracks = crackPattern(g, l);
        const v = y + s.level * h;
        if (s.level > 0)
          p.path("M0," + v + "H" + width + (wall ? "L" + xy(g.side(span, v)) : ""), s.sw, undefined, ink, "butt");
        if (cracks.face) clip(face, (q) => q.path(cracks.face, s.sw, s.featureFill, ink));
        if (wall && cracks.wall) clip(l.wall, (q) => q.path(cracks.wall, s.sw, s.featureFill, ink));
        if (surface && cracks.cap)
          clip(cap, (q) => q.path(cracks.cap, s.size * 0.62, undefined, s.featureFill, "round"));
      }
    }
  }
  if (lid) p.path(cap, sw, undefined, stroke);
  p.path("M0,0H" + width + "V" + height + "H0Z", sw, undefined, stroke);
  if (wall)
    p.path(
      "M" + width + ",0L" + xy(g.side(span, 0)) + "v" + height + "L" + xy(point(width, height)),
      sw,
      undefined,
      stroke,
    );
  for (const l of layers) {
    if (l.i)
      p.path("M0," + l.y + "H" + width + (wall ? "L" + xy(g.side(span, l.y)) : ""), sw, undefined, l.stroke, "butt");
    offsetLabel(p, l.bed.label, l.label, fs);
  }
  offsetLabel(p, m.caption, g.caption, fs);
  p.annotate(m.annotations);
  return p.group(m);
}
