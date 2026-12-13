import type {EnergyLevelsMark} from "./energy-types.js";
import {energyLayout, energyState} from "./energy-geometry.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {curvedArrow} from "../graphics/diagram-guides.js";
import {offsetPoint} from "../graphics/diagram-vector.js";
import {orbitArc, orbitPoint, rad} from "../earth/orbit-geometry.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";

const xy = ({x, y}: DiagramPoint) => x + "," + y;

function wave(start: DiagramPoint, length: number, cycles: number, amp: number, angle = 0) {
  const parts = 2 * cycles;
  let d = "M" + xy(start);
  for (let j = 0; j < parts; j++) {
    const mid = offsetPoint(start, angle, (length * (j + 0.5)) / parts);
    const tip = offsetPoint(start, angle, (length * (j + 1)) / parts);
    d += "Q" + xy(offsetPoint(mid, angle + 90, (j % 2 ? -2 : 2) * amp)) + " " + xy(tip);
  }
  return d;
}

export function energyLevels(mark: EnergyLevelsMark) {
  const {height, width, radial, levels, axisWidth = 1.1, strokeWidth = 1.6, fontSize: fs = 26} = mark;
  const p = new DiagramPainter(strokeWidth);
  const layout = energyLayout(mark);
  const {center, start, sweep} = layout;
  if (radial) {
    const r = radial.nucleusRadius ?? fs * 0.32;
    offsetLabel(p, radial.caption, center, fs, 0, r + fs * 0.7);
    p.circle(0, height, r, 1.15, "#bbb");
    p.line(-r * 0.77, height, r * 0.77, height, 1.2);
    p.line(0, height - r * 0.77, 0, height + r * 0.77, 1.2);
  } else if (mark.axis !== false) {
    p.arrow(center, {x: 0, y: 0}, axisWidth, fs * 0.53, fs * 0.34);
    offsetLabel(p, mark.title, {x: 0, y: 0}, fs * 0.85, -fs * 1.72, fs * 0.45);
    offsetLabel(p, mark.rightTitle, {x: width, y: 0}, fs * 0.85, fs * 1.12, fs * 0.45);
  }
  layout.rows.forEach(({a, b, y, radius}, i) => {
    const l = levels[i];
    const sw = l.strokeWidth ?? strokeWidth;
    const dash = l.dash ?? (l.pattern === "dash" ? [4.5, 3] : undefined);
    if (l.pattern !== "hidden") {
      let d = "M" + xy(a) + "L" + xy(b);
      if (radial) {
        const o = {id: l.id, rx: radius, cy: height};
        d = "M" + xy(b) + orbitArc(o, start, sweep / 2) + orbitArc(o, start + sweep / 2, sweep / 2);
        if (sweep === 360) d += "Z";
        if (l.electron) {
          const {angle, radius: r = fs * 0.21, clockwise} = l.electron;
          const pos = orbitPoint(o, angle),
            sign = clockwise ? -1 : 1;
          if (clockwise !== undefined) {
            const lead = Math.min(sweep * 0.3, (fs * 0.78) / (radius * rad));
            curvedArrow(p, o, angle + sign * lead, sign, Math.min(radius * 0.35, fs * 0.38), 0, 1.2, Math.abs(lead));
          }
          p.circle(pos.x, pos.y, r, 1.1, "white");
        }
      } else if (l.step) {
        const k = l.step.x,
          v = Math.sign(y - a.y);
        const r = Math.min(8, Math.abs(a.y - y) / 2, Math.abs(b.x - k), Math.abs(k - a.x));
        d =
          "M" +
          xy(a) +
          "H" +
          (k - r) +
          "Q" +
          k +
          "," +
          a.y +
          " " +
          k +
          "," +
          (a.y + v * r) +
          "V" +
          (y - v * r) +
          "Q" +
          k +
          "," +
          y +
          " " +
          (k + r) +
          "," +
          y +
          "H" +
          b.x;
      }
      p.path(d, sw, undefined, l.stroke ?? "black", undefined, dash);
    }
  });
  layout.bands.forEach(({y}, i) => {
    const b = mark.bands![i],
      occupied = b.occupied ?? (b.side === "above" ? 0 : 1);
    p.rect(b.x, y, b.width, b.height, 0, "white");
    if (occupied) p.rect(b.x, y + b.height * (1 - occupied), b.width, b.height * occupied, 0, b.fill ?? "#ccc");
    p.rect(b.x, y, b.width, b.height, Math.min(1.2, axisWidth));
  });
  layout.transitions.forEach(({from, to, length, photon}, i) => {
    const t = mark.transitions![i];
    const h = Math.min(t.headSize ?? fs * 0.43, length * 0.65);
    p.arrow(from, to, t.strokeWidth ?? 1.24, h, h * 0.76, t.double);
    if (t.photon) {
      const angle = photon.direction;
      const {cycles = 3, amplitude = fs * 0.092, length: span = fs * 1.4} = t.photon;
      const head = Math.min(span * 0.28, fs * 0.42);
      p.path(wave(photon.tail, span - head * 0.85, cycles, amplitude, angle), 1.35);
      p.arrow(offsetPoint(photon.tip, angle, -head), photon.tip, 1.2, head, head * 0.72);
    }
  });
  for (const cut of mark.breaks ?? []) {
    const {x, y, width: w, amplitude = 2.8, cycles = 1, gap = 5} = cut;
    const path = (d: number) => wave({x, y: y + d}, w, cycles, amplitude);
    p.path(path(0), gap + 1, undefined, "white");
    p.path(path(-gap / 2), 1);
    p.path(path(gap / 2), 1);
  }
  layout.rows.forEach(({a, b}, i) => {
    const l = levels[i];
    offsetLabel(p, l.energy, a, fs, -fs, 0);
    offsetLabel(p, energyState(l), b, fs, fs * 1.18, 0);
  });
  layout.transitions.forEach(({mid, photon, to, labelDy}, i) => {
    const t = mark.transitions![i];
    offsetLabel(p, t.label, mid, fs, fs * 0.51, labelDy);
    offsetLabel(p, t.endLabel, to, fs, 0, fs);
    offsetLabel(p, t.photon?.label, photon.tip, fs, fs * 0.69, 0);
  });
  layout.bands.forEach(({center, radius, carriers}, i) => {
    const b = mark.bands![i];
    for (const q of carriers) p.circle(q.x, q.y, radius, 1.05, "white");
    offsetLabel(p, b.label, center, fs * 0.85);
  });
  p.annotate(mark.annotations, 1);
  return p.group(mark);
}
