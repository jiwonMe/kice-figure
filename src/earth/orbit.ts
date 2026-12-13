import type {DiagramPoint} from "../graphics/diagram-types.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {printLabelWidth} from "../print/typography.js";
import {diagramAngle, diagramGuide, highlight, curvedArrow} from "../graphics/diagram-guides.js";
import {diagramText} from "../graphics/diagram-text.js";
import type {OrbitBody, OrbitSystemMark} from "./orbit-types.js";
import {bodyOffset, bodyRadius, orbitArc, orbitLayout, orbitPoint, rad} from "./orbit-geometry.js";

const xy = (p: DiagramPoint) => p.x + "," + p.y;
function body(p: DiagramPainter, b: OrbitBody, {x, y}: DiagramPoint, fs: number) {
  const r = bodyRadius(b, fs),
    sw = b.strokeWidth ?? 1.1,
    kind = b.kind ?? "point";
  const {dx, dy} = bodyOffset(b, fs),
    size = b.fontSize ?? fs;
  const a = (b.tilt ?? 0) * rad,
    c = Math.cos(a),
    s = Math.sin(a);
  if (b.leader && b.label) {
    const lines = b.label.split("\n");
    const w = 4 + Math.max(...lines.map((line) => printLabelWidth(line, size))) / 2;
    const h = lines.length * size * 0.63;
    const t = 1 - Math.min(1, w / Math.max(0.01, Math.abs(dx)), h / Math.max(0.01, Math.abs(dy)));
    p.line(x, y, x + dx * t, y + dy * t, 0.9);
  }
  if (kind === "point") p.circle(x, y, r, 0, b.fill ?? "black");
  else if (kind === "cross") {
    p.line(x - r, y, x + r, y, sw);
    p.line(x, y - r, x, y + r, sw);
  } else if (kind === "sun") {
    const sun = Array.from({length: 48}, (_, i) => {
      const d = r * (i % 2 ? 0.97 : i % 6 ? 1.22 : 1.42);
      return [x + d * Math.cos((i * Math.PI) / 24), y + d * Math.sin((i * Math.PI) / 24)].join(",");
    });
    p.path("M" + sun.join("L") + "Z", 0, "#777");
    p.circle(x, y, r, 0, b.fill ?? highlight);
  } else if (kind !== "hidden") {
    if (kind === "planet") p.line(x - s * r * 1.62, y + c * r * 1.62, x + s * r * 1.62, y - c * r * 1.62, sw * 1.2);
    p.circle(x, y, r, sw, b.fill ?? (kind === "disk" ? "white" : highlight));
    if (kind === "planet") {
      p.path(
        "M" +
          (x - r * c) +
          "," +
          (y - r * s) +
          "q" +
          (r * c - 0.54 * r * s) +
          "," +
          (r * s + 0.54 * r * c) +
          " " +
          2 * r * c +
          "," +
          2 * r * s,
        sw * 0.8,
      );
    }
    if (b.pole) {
      const k = r * (b.pole === "north" ? 0.39 : -0.39);
      p.circle(x + k * s, y - k * c, r * 0.102, 0, "black");
    }
  }
  if (b.label) p.label(b, "label", () => diagramText(p, x + dx, y + dy, b.label!, size));
}

export function orbitSystem(mark: OrbitSystemMark) {
  const sw = mark.strokeWidth ?? 1.45,
    fs = mark.fontSize ?? 24;
  const p = new DiagramPainter(sw);
  const layout = orbitLayout(mark);
  layout.sectors.forEach(({orbit: o, origin, from, sweep}, i) => {
    const sector = mark.sectors![i];
    const a = orbitPoint(o, from),
      b = orbitPoint(o, from + sweep);
    const edges = "M" + xy(b) + "L" + xy(origin) + "L" + xy(a);
    p.path(edges + orbitArc(o, from, sweep) + "Z", 0, sector.fill ?? "#e4e4e4");
    p.path(edges, sector.strokeWidth ?? 1);
    if (sector.label) {
      const mid = orbitPoint(o, from + sweep / 2);
      p.label(sector, "label", () =>
        diagramText(
          p,
          origin.x + (mid.x - origin.x) * 0.62 + (sector.dx ?? 0),
          origin.y + (mid.y - origin.y) * 0.62 + (sector.dy ?? 0),
          sector.label!,
          sector.fontSize ?? fs,
        ),
      );
    }
  });
  const projected = mark.bodies.some((b) => b.behindOrbits);
  if (projected) {
    for (const o of mark.orbits)
      p.path(
        "M" + xy(orbitPoint(o, 0)) + orbitArc(o, 0, 180),
        o.strokeWidth ?? sw,
        undefined,
        "black",
        undefined,
        o.dash,
      );
    mark.bodies.forEach((b, i) => {
      if (b.behindOrbits) body(p, b, layout.positions[i], fs);
    });
  }
  mark.orbits.forEach((o) => {
    const start = orbitPoint(o, 0);
    const line = o.strokeWidth ?? sw;
    const arc = projected
      ? "M" + xy(orbitPoint(o, 180)) + orbitArc(o, 180, 180)
      : "M" + xy(start) + orbitArc(o, 0, 180) + orbitArc(o, 180, 180) + "Z";
    p.path(arc, line, undefined, "black", undefined, o.dash);
    for (const arrow of o.arrows ?? []) {
      const {angle: a, offset = 0, size = fs * 0.52} = arrow;
      const sign = o.clockwise ? -1 : 1;
      curvedArrow(p, o, a, sign, size, offset, arrow.strokeWidth ?? line, arrow.tail);
    }
  });
  layout.guides.forEach(({from, to}, i) => diagramGuide(p, mark.guides![i], from, to, fs));
  layout.angles.forEach(({vertex, from, to}, i) => diagramAngle(p, mark.angles![i], vertex, from, to, fs));
  mark.bodies.forEach((b, i) => {
    if (!b.behindOrbits) body(p, b, layout.positions[i], fs);
  });
  p.annotate(mark.annotations, 1);
  return p.group(mark);
}
