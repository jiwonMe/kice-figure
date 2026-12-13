import {drawGrid} from "../../graphics/diagram-grid.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";
import {DiagramPainter} from "../../graphics/diagram.js";
import {diagramAngle, diagramGuide, highlight, curvedArrow} from "../../graphics/diagram-guides.js";
import {diagramText} from "../../graphics/diagram-text.js";
import type {FieldDiagramMark, FieldLabel, FieldPoint, FieldRegion} from "./field-types.js";
import {fieldLayout, offsetPoint, pointRadius} from "./field-geometry.js";
import {orbitArc, orbitPoint, rad} from "../../earth/orbit-geometry.js";

type Layout = ReturnType<typeof fieldLayout>;
const xy = ({x, y}: DiagramPoint) => x + "," + y;

function label(p: DiagramPainter, g: FieldLabel, at: DiagramPoint, size: number, dx = 0, dy = 0, fallback?: string) {
  const value = g.label ?? fallback;
  if (!value) return;
  const x = at.x + (g.dx ?? dx),
    y = at.y + (g.dy ?? dy),
    fontSize = g.fontSize ?? size;
  p.label(g, "label", () => {
    if (g.haloWidth) p.text(x, y, value, {fontSize, haloWidth: g.haloWidth});
    else diagramText(p, x, y, value, fontSize);
  });
}

function axis(p: DiagramPainter, m: FieldDiagramMark, key: "x" | "y", fs: number) {
  const horizontal = key === "x",
    a = horizontal ? m.xAxis : m.yAxis;
  if (!a) return;
  const angle = a.angle ?? (horizontal ? 0 : 90),
    origin = {x: 0, y: 0};
  const pt = (n: number) => offsetPoint(origin, angle, n * m.unit);
  const size = a.fontSize ?? fs,
    tip = pt(a.max),
    head = a.headSize ?? size * 0.55;
  p.arrow(pt(a.min), tip, a.strokeWidth ?? p.strokeWidth, head, head * 0.67);
  label(
    p,
    a,
    tip,
    size,
    horizontal ? -head * 0.52 : -size * 0.54,
    horizontal ? size * 0.56 : size * 0.22,
    "*" + key + "*",
  );
  for (const tick of a.ticks ?? []) {
    const center = pt(tick.at),
      gap = a.tickGap ?? size * 0.85;
    const len = tick.length ?? a.tickLength ?? size * 0.35;
    if (len > 0) {
      const start = offsetPoint(
        center,
        angle + 90,
        tick.side === "positive" ? 0 : tick.side === "negative" ? -len : -len / 2,
      );
      const end = offsetPoint(start, angle + 90, len);
      p.line(start.x, start.y, end.x, end.y, Math.min(1.1, p.strokeWidth));
    }
    label(p, tick, center, size, horizontal ? 0 : -gap, horizontal ? gap : 0);
  }
}

function cross(p: DiagramPainter, {x, y}: DiagramPoint, r: number, sw: number) {
  p.line(x - r, y - r, x + r, y + r, sw);
  p.line(x - r, y + r, x + r, y - r, sw);
}

function region(p: DiagramPainter, area: FieldRegion, layout: Layout, i: number, fs: number) {
  const {corners, center, sector, arrows, moments, symbols} = layout.regions[i];
  const {strokeWidth: sw = 1.1} = area;
  p.path(
    sector?.d ?? "M" + corners.map(xy).join("L") + "Z",
    area.border === "none" ? 0 : sw,
    area.fill,
    "black",
    undefined,
    area.border === "solid" ? undefined : area.border === "dot" ? [1.5, 1.5] : [5, 3],
  );
  if (area.direction === "parallel") {
    for (const {a, b, length} of arrows) {
      const size = Math.min(area.symbolSize ?? fs * 0.46, length * 0.525);
      p.arrow(a, b, area.symbolStrokeWidth ?? 1.6, size, size * 0.79);
    }
  } else if (area.direction === "moments") {
    const r = (area.symbolSize ?? fs * 0.91) * 0.5;
    for (const {center: c, angle} of moments) {
      p.circle(c.x, c.y, r, area.symbolStrokeWidth ?? 1.3, area.momentFill ?? "white");
      if (angle !== null)
        p.arrow(
          offsetPoint(c, angle, -r * 0.78),
          offsetPoint(c, angle, r * 0.8),
          area.symbolStrokeWidth ?? 1.04,
          r * 0.92,
          r * 0.76,
        );
    }
  } else if (area.direction && area.direction !== "unknown") {
    const symbol = area.symbolSize ?? fs * 0.41;
    for (const {center: pos, visible} of symbols) {
      if (!visible) continue;
      if (area.direction === "out") p.circle(pos.x, pos.y, symbol * 0.48, 0, "black");
      else cross(p, pos, symbol * 0.44, area.symbolStrokeWidth ?? Math.max(0.8, symbol * 0.18));
    }
  }
  label(p, area, center, fs);
}

function particle(p: DiagramPainter, m: FieldDiagramMark, pt: FieldPoint, pos: DiagramPoint, fs: number) {
  const {x, y} = pos;
  const r = pointRadius(m, pt),
    sw = pt.strokeWidth ?? 1.1,
    k = pt.kind ?? "charge";
  if (k === "dot") p.circle(x, y, r, 0, pt.fill ?? "black");
  else if (k !== "hidden") {
    if (pt.dash) {
      const o = {id: "", rx: r, cx: x, cy: y};
      p.path(
        "M" + (x + r) + "," + y + orbitArc(o, 0, 180) + orbitArc(o, 180, 180) + "Z",
        sw,
        pt.fill ?? "white",
        "black",
        undefined,
        pt.dash,
      );
    } else p.circle(x, y, r, sw, pt.fill ?? (k === "sphere" ? highlight : "white"));
    if (k === "positive" || k === "negative") p.line(x - r * 0.67, y, x + r * 0.67, y, 1.05);
    if (k === "positive") p.line(x, y - r * 0.67, x, y + r * 0.67, 1.05);
    if (k === "into") cross(p, pos, r * 0.61, 1.05);
    if (k === "out") p.circle(x, y, r * 0.32, 0, "black");
  }
  label(p, pt, pos, fs, 0, -r - fs * 0.63);
  if (pt.second) label(p, pt.second, pos, fs, 0, r + fs * 0.63);
}

function wires(p: DiagramPainter, mark: FieldDiagramMark, layout: Layout, fs: number) {
  layout.paths.forEach((path, i) => {
    const wire = mark.wires![i],
      w = wire.thickness ?? 5;
    let stroke: string;
    if (path.kind === "straight") stroke = "M" + xy(path.from) + "L" + xy(path.to);
    else {
      const o = path.orbit;
      const start = wire.kind === "loop" && wire.half ? (wire.halfStart ?? 0) : 0;
      stroke = "M" + xy(orbitPoint(o, start)) + orbitArc(o, start, 180);
      if (wire.kind === "loop" && wire.half) {
        p.path(
          "M" + xy(orbitPoint(o, start + 180)) + orbitArc(o, start + 180, 180),
          0.9,
          undefined,
          "black",
          undefined,
          [4, 3],
        );
      } else stroke += orbitArc(o, start + 180, 180) + "Z";
    }
    p.path(stroke, w, undefined, wire.surface === "solid" ? (wire.fill ?? "black") : "black", undefined, wire.dash);
    const core = w - 2 * (wire.rimWidth ?? 0.825);
    if (wire.surface === "metal") {
      // Parallel highlights follow curved and tilted conductors in print, too.
      const shades = ["#646464", "#989898", "#b3b3b3", "#d0d0d0", "#e7e7e7", "#fafafa"];
      shades.forEach((tone, j) =>
        p.path(stroke, (w * (shades.length - j)) / (shades.length + 1), undefined, tone, undefined, wire.dash),
      );
    } else if (wire.surface !== "solid" && core > 0.05)
      p.path(stroke, core, undefined, wire.fill ?? "#bbb", undefined, wire.dash);
    label(p, wire, path.center, fs, 0, -fs);
    if (wire.current) {
      const {from, to, pivot} = layout.current(i);
      const c = wire.current,
        sw = c.strokeWidth ?? 1.7;
      if (path.kind === "loop") {
        const a = c.at ?? 60,
          o = path.orbit,
          sign = c.reverse ? -1 : 1;
        const d = Math.max(c.offset ?? 12, 1 - Math.min(o.rx, o.ry));
        const speed = Math.hypot((o.rx + d) * Math.sin(a * rad), (o.ry + d) * Math.cos(a * rad));
        const sweep = Math.min(340, (c.length ?? fs * 1.8) / (speed * rad));
        curvedArrow(p, o, a + (sign * sweep) / 2, sign, Math.min(fs * 0.43, speed * 0.42), d, sw, sweep);
      } else p.arrow(from, to, sw, fs * 0.45, fs * 0.3);
      label(p, wire.current, pivot, fs, 0, -fs * 0.7);
    }
  });
}

export function fieldDiagram(mark: FieldDiagramMark) {
  const fs = mark.fontSize ?? 26,
    p = new DiagramPainter(mark.strokeWidth ?? 1.2);
  const layout = fieldLayout(mark);
  mark.regions?.forEach((r, i) => region(p, r, layout, i, fs));
  drawGrid(p, mark.grid, layout.plane.project);
  axis(p, mark, "x", fs);
  axis(p, mark, "y", fs);
  for (const g of mark.guides ?? []) diagramGuide(p, g, layout.resolve(g.from), layout.resolve(g.to), fs);
  for (const a of mark.angles ?? [])
    diagramAngle(p, a, layout.resolve(a.vertex), layout.resolve(a.from), layout.resolve(a.to), fs);
  wires(p, mark, layout, fs);
  mark.vectors?.forEach((v, i) => {
    const {origin, start, end, ripple, trail} = layout.vectors[i];
    const size = v.headSize ?? fs * 0.47;
    if (trail && v.trail) {
      p.path(
        "M" + xy(trail.back) + "L" + xy(trail.forward),
        v.trail.strokeWidth ?? 1.48,
        undefined,
        "black",
        undefined,
        v.trail.dash ?? [6, 3],
      );
    }
    if (ripple) p.path(ripple.path, v.strokeWidth ?? 1, undefined, "black", "round");
    p.arrow(ripple?.base ?? start, end, v.strokeWidth ?? (ripple ? 1 : 2.2), size, 0.78 * size);
    label(p, v, {x: (start.x + end.x) / 2, y: (start.y + end.y) / 2}, fs, 0, -fs * 0.66);
    if (v.reference !== undefined) {
      const ref = offsetPoint(origin, v.reference, 1);
      diagramAngle(
        p,
        {vertex: origin, from: ref, to: end, radius: v.angleRadius ?? fs * 1.15, label: v.angleLabel},
        origin,
        ref,
        end,
        fs,
        {owner: v, key: "angleLabel"},
      );
    }
  });
  mark.points.forEach((q, i) => particle(p, mark, q, layout.points[i], fs));
  p.annotate(mark.annotations, 1);
  return p.group(mark);
}
