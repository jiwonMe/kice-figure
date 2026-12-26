import {DiagramPainter} from "../graphics/diagram.js";
import type {NerveDiagramMark, FiberLabel} from "./nerve-types.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {polyline} from "../graphics/projected.js";
import {breakPath, nerveLayout} from "./nerve-geometry.js";

export function nerveDiagram(m: NerveDiagramMark) {
  const {rows, sites, distances, ruler, fs} = nerveLayout(m),
    p = new DiagramPainter(m.strokeWidth ?? 2);
  function label(q: FiberLabel | undefined, at: DiagramPoint, dx = 0, dy = 0) {
    offsetLabel(p, q, at, fs, dx, dy);
  }
  const cut = (pos: DiagramPoint, size: number) => {
    p.rect(pos.x - size * 0.41, pos.y - size * 0.5, size * 0.82, size, 0, "white");
    p.path(breakPath(pos, size), Math.max(0.9, size * 0.09), undefined, "black", "round");
  };
  if (ruler) {
    const {left, right, y, height, ticks, spec: q} = ruler,
      sw = q.strokeWidth ?? 0.84;
    p.line(left, y, right, y, sw);
    for (const x of ticks) p.line(x, y, x, y - height, sw);
    label(q.label, {x: right, y}, fs * 1.32, fs * 0.57);
  }
  for (const {start, end, tick, display, spec: q} of sites) {
    if (!q.hidden) p.path(polyline(start, end), m.lineWidth ?? 0.82, undefined, "black", undefined, m.dash ?? [5, 3.1]);
    label(q.label, end, 0, fs * 0.52);
    if (tick) label(display, tick, 0, fs * 0.62);
  }
  for (const {spec: f, start, cell, terminal, line, scale: s, sw, features, sheaths, labelX} of rows) {
    if (line) {
      p.path(line, sw);
      if (f.coreWidth) p.path(line, f.coreWidth, undefined, "white");
    }
    for (const wrap of sheaths) {
      const {x, y, width, height} = wrap;
      const pen = Math.min(1.23, height * 0.095);
      p.path(wrap.d, pen, f.myelinFill ?? "#eeeeee");
      if (height > sw * 1.7) {
        const r = width / 2 - height * 0.07;
        p.line(x - r, y, x + r, y, Math.min(sw, height * 0.26));
        if (f.coreWidth) p.line(x - r, y, x + r, y, Math.min(f.coreWidth, height * 0.17), "white");
      }
      if (f.schwannNuclei && width >= 1.5 * height) {
        const center = {x: x + width * 0.12, y: y - height * 0.33};
        p.circle(center.x, center.y, height * 0.12, 0, "#666666");
      }
    }
    function neuron(body: NonNullable<typeof cell>, scale: number) {
      p.path(body.body, Math.min(1.28, scale * (f.variant === 4 ? 0.92 : 1.37)), "white");
      p.path(body.branches, Math.min(0.92, scale * 0.98), undefined, "black", "round");
      p.circle(body.core.x, body.core.y, scale * 2.14, f.hollow ? 0.82 : 0, f.hollow ? "#ccc" : "black");
    }
    if (cell) neuron(cell, s);
    if (terminal) p.path(terminal, Math.min(1.02, s * 1.04), undefined, "black", "round");
    label(f.label, start, labelX);
    for (const feature of features) {
      const {pos} = feature;
      switch (feature.kind) {
        case "relay":
          p.path(feature.terminal, feature.scale * 1.04, undefined, "black", "round");
          neuron(feature.cell, feature.scale);
          label(feature.spec.label, pos, 0, feature.scale * 36);
          break;
        case "break":
          cut(pos, feature.size);
          if (feature.spec.onRuler && ruler) cut({x: pos.x, y: ruler.y}, feature.size);
          break;
        case "box": {
          const q = feature.spec;
          p.path(feature.d, q.strokeWidth ?? 1.48, "white", "black", undefined, q.dash ?? [5.2, 3.04]);
          label(q.label, pos);
          break;
        }
        case "stimulus": {
          const q = feature.spec,
            head = q.headSize ?? fs * 0.47;
          p.arrow(feature.tail, pos, 1.17, head, head * 0.65);
          label(q.label, feature.tail, 0, -fs * 0.59);
          label(q.caption, pos, 0, fs * 0.84);
        }
      }
    }
  }
  for (const {a, b, length, spec: d, mid} of distances) {
    const head = Math.min(length * 0.5, d.headSize ?? fs * 0.47);
    if (length) p.arrow(a, b, 1.03, head, head * 0.68, true);
    label(d.label, mid, 0, -fs * 0.62);
  }
  p.annotate(m.annotations);
  return p.group(m);
}
