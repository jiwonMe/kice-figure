import {DiagramPainter} from "../../graphics/diagram.js";
import {waveLayout} from "./wave-geometry.js";
import type {WavefrontMark, WaveSource} from "./wave-types.js";
import {offsetPoint} from "../../graphics/diagram-vector.js";
import {offsetLabel} from "../../graphics/diagram-label.js";
import {diagramAngle, diagramGuide} from "../../graphics/diagram-guides.js";

export function waveGenerator(p: DiagramPainter, s: WaveSource) {
  const g = s.generator;
  if (!g) return;
  const a = s.angle ?? 0,
    center = offsetPoint(s, a, -g.distance);
  const pt = (along: number, v: number) => {
    const q = offsetPoint(offsetPoint(center, a + 90, along), a, v);
    return q.x + "," + q.y;
  };
  const block = (x: number, y: number, w: number, h: number, width: number, fill: string) =>
    p.path("M" + [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)].join("L") + "Z", width, fill);
  const d = g.thickness,
    l = g.length;
  block(-l / 2, -d / 2, l, d, 0, g.fill ?? "#808080");
  if (g.mounts)
    for (const k of [-1, 1]) {
      const x = k * l * 0.307;
      block(x - d * 0.37, -2.05 * d, 0.74 * d, 2.05 * d, 0.99, "#e4e4e4");
      block(x - l * 0.15, -2.19 * d, l * 0.3, 0.38 * d, 0.9, "#ededed");
    }
}

export function wavefronts(m: WavefrontMark) {
  const {positions, sources, guides, angles, regions, fs} = waveLayout(m);
  const p = new DiagramPainter(m.strokeWidth ?? 1.24);
  const dash = m.dash ?? [4.6, 3];
  for (const {area} of regions)
    p.path("M" + area.polygon.map((t) => [t.x, t.y]).join("L") + "Z", area.strokeWidth ?? 0, area.fill ?? "#e4e4e4");
  for (const {layers} of sources)
    for (const {polygon, fill} of layers)
      if (fill && polygon.length > 2) p.path("M" + polygon.map((t) => [t.x, t.y]).join("L") + "Z", 0, fill);
  if (m.grid) {
    const {
      x = 0,
      y = 0,
      width: w = m.width,
      height: h = m.height,
      columns: u,
      rows: v,
      strokeWidth: sw = 0.85,
      dash: d = [1.3, 2.6],
    } = m.grid;
    for (let i = 0; i <= u; i++)
      p.path(
        "M" + [x + (w * i) / u, m.grid.extend ? 0 : y] + "v" + (m.grid.extend ? m.height : h),
        sw,
        undefined,
        "black",
        undefined,
        d,
      );
    for (let i = 0; i <= v; i++)
      p.path(
        "M" + [m.grid.extend ? 0 : x, y + (h * i) / v] + "h" + (m.grid.extend ? m.width : w),
        sw,
        undefined,
        "black",
        undefined,
        d,
      );
  }
  for (const {source: s, fronts} of sources) {
    waveGenerator(p, s);
    for (const {f, d} of fronts)
      if (d)
        p.path(
          d,
          (!f.crest ? s.troughWidth : undefined) ?? s.strokeWidth ?? p.strokeWidth,
          undefined,
          "black",
          "butt",
          f.crest ? undefined : (s.dash ?? dash),
        );
  }
  for (const {guide, a, b} of guides) diagramGuide(p, guide, a, b, fs);
  for (const {item, p: point, a, b} of angles) diagramAngle(p, item, point, a, b, fs);
  for (const {source: s} of sources) {
    if (s.dot) p.circle(s.x, s.y, s.dot, 0, "black");
    offsetLabel(p, s.label, s, fs, 0, fs * 0.8);
  }
  for (const {point: t, p: q} of positions) {
    if (t.dot !== 0) p.circle(q.x, q.y, t.dot ?? fs * 0.16, 0, "black");
    offsetLabel(p, t.label, q, fs, 0, -fs * 0.72);
  }
  for (const {area, center} of regions) offsetLabel(p, area.label, center, fs);
  if (m.legend) {
    const {x, y, fontSize: size = fs * 0.87, gap = size * 0.46, length = size * 1.3, vertical} = m.legend;
    for (const j of [0, 1]) {
      const left = x + (vertical ? 0 : length + size * 3.5) * j,
        cy = y + (vertical ? size * 1.22 * j : 0);
      p.path("M" + [left, cy] + "h" + length, p.strokeWidth, undefined, "black", undefined, j ? dash : undefined);
      p.text(left + length + gap, cy, j ? "골" : "마루", {fontSize: size, align: "left"});
    }
  }
  p.annotate(m.annotations, 1);
  return p.group(m);
}
