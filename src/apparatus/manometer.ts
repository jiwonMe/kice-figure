import type {LinearGradient} from "vega";
import {DiagramPainter} from "../graphics/diagram.js";
import {diagramGuide} from "../graphics/diagram-guides.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import type {ManometerMark} from "./manometer-types.js";
import {manometerLayout, type ArmFrame, type TubeFrame} from "./manometer-geometry.js";
import {drawFlask, drawTap} from "./pressure-flask.js";
import {ellipse} from "../graphics/projected.js";

function tubeFill(t: TubeFrame): string | LinearGradient {
  const fill = t.tube.fill ?? "#b3b3b3";
  if (!t.tube.shaded) return fill;
  const w = t.r / (t.rx + t.r);
  return {
    gradient: "linear",
    x1: 0,
    y1: 0,
    x2: 1,
    y2: 0,
    stops: [
      {offset: 0, color: fill},
      {offset: w / 2, color: "#eee"},
      {offset: w, color: fill},
      {offset: 0.5, color: "#f5f5f5"},
      {offset: 1 - w, color: fill},
      {offset: 1 - w / 2, color: "#eee"},
      {offset: 1, color: fill},
    ],
  };
}

function tubeArm(p: DiagramPainter, t: TubeFrame, frame: ArmFrame, sw: number, fs: number) {
  const {x, top, arm, link, surface} = frame,
    y = top.y,
    r = t.r;
  if (link) {
    const {spec, frame: f, end, valve, d} = link;
    p.path(d, 2 * r + sw);
    p.path(d, Math.max(0.1, 2 * r - sw), undefined, "white");
    if (f.flask.kind !== "round") {
      const bottom = f.lip + f.w * 0.195;
      p.line(end.x - r, f.lip, end.x - r, bottom, sw * 0.98);
      p.line(end.x + r, f.lip, end.x + r, bottom, sw * 0.98);
      if (f.flask.kind === "cone") p.line(end.x - r, bottom, end.x + r, bottom, sw);
    }
    if (spec.valve === "clamp") {
      const half = Math.min(5.79 * r, Math.abs(link.b.x - link.a.x) * 0.492),
        h = r * 1.71;
      const cx = valve.x,
        cy = valve.y;
      p.path(
        "M" +
          [cx - half, cy - h * 0.6] +
          "q" +
          [0, -h * 0.4, h * 0.55, -h * 0.4] +
          "h" +
          (half * 2 - h * 1.1) +
          "q" +
          [h * 0.55, 0, h * 0.55, h * 0.4] +
          "v" +
          1.2 * h +
          "q" +
          [0, h * 0.4, -h * 0.55, h * 0.4] +
          "h" +
          (h * 1.1 - half * 2) +
          "q" +
          [-h * 0.55, 0, -h * 0.55, -h * 0.4] +
          "Z",
        sw * 0.91,
        "#444",
      );
      if (!spec.closed)
        for (const s of [-1, 1]) p.line(cx - half * 0.31, cy + h * s, cx + half * 0.31, cy + h * s, h * 0.56, "white");
    } else if (spec.valve === "branch") {
      const h = r * 6.44;
      p.rect(valve.x - r, valve.y - r * 4.88, 2 * r, link.mount.y - valve.y + 3.88 * r, sw, "white");
      p.line(valve.x - r + sw, link.mount.y - r, valve.x + r - sw, link.mount.y - r, sw * 1.5, "white");
      drawTap(p, valve.x, valve.y, h, !!spec.closed, true);
    } else if (spec.valve === "tap") drawTap(p, valve.x, valve.y, r * 7.3, !!spec.closed);
    offsetLabel(p, spec.label, valve, fs * 0.84, 0, fs * 1.63);
  } else if (arm.end === "flat") p.line(x - r, y, x + r, y, sw);
  else if (arm.end === "cap") p.path("M" + [x - r, y] + "a" + [r, r, 0, 0, 1, 2 * r, 0], sw);
  else if (arm.end === "rim") {
    p.path(ellipse(top, r * 1.26, r * 0.275), sw, "white");
    p.path(ellipse(top, r * 0.92, r * 0.154), sw * 0.68);
    p.line(x - r, y + r * 0.46, x - r, y, sw, "white");
    p.line(x + r, y + r * 0.46, x + r, y, sw, "white");
    p.line(x - r, y + r * 0.23, x - r, y + r * 0.5, sw);
    p.line(x + r, y + r * 0.23, x + r, y + r * 0.5, sw);
  }
  if (arm.surface === "white") p.path(ellipse(surface, r * 0.954, r * 0.158), sw * 0.93, "#ddd", "white");
  if (arm.surface === "ellipse") p.path(ellipse(surface, r, r * 0.17), sw * 0.74, "#bdbdbd");
  if (arm.ticks)
    for (let k = 1; k <= arm.ticks; k++) {
      const at = y + k * (arm.tickStep ?? (frame.base - y) / (arm.ticks + 1));
      if (at > frame.base) break;
      p.line(x - r, at, x - r * 0.31, at, sw * 0.79);
    }
  offsetLabel(p, arm.label, top, fs, 0, -fs * 0.87);
}

export function manometer(m: ManometerMark) {
  const {flasks, tubes, bridges, fs, guides} = manometerLayout(m);
  const p = new DiagramPainter(m.strokeWidth ?? 1.03);
  for (const f of flasks) drawFlask(p, f, fs);
  for (const {bridge: c, a, b, valve: v} of bridges) {
    p.line(a.x, a.y, b.x, b.y, c.width + p.strokeWidth);
    p.line(a.x, a.y, b.x, b.y, Math.max(0.1, c.width - p.strokeWidth), "white");
    drawTap(p, v.x, v.y, c.width * 3.35, !!c.closed);
    offsetLabel(p, c.label, v, fs * 0.86, 0, fs * 1.6);
  }
  for (const f of tubes) {
    const {tube: t, inner, outer, liquid, pins} = f;
    const sw = t.strokeWidth ?? p.strokeWidth;
    p.path(liquid, 0, tubeFill(f));
    p.path(outer, sw);
    p.path(inner, sw);
    if (t.membrane) p.line(t.x, pins.middle.y - f.r, t.x, pins.middle.y + f.r, t.membrane);
    for (const arm of f.arms) tubeArm(p, f, arm, sw, fs);
    offsetLabel(p, t.label, pins.bottom, fs * 0.89, 0, fs * 1.13);
  }
  for (const {guide, a, b} of guides) diagramGuide(p, guide, a, b, fs);
  p.annotate(m.annotations, 1);
  return p.group(m);
}
