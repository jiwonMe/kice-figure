import {DiagramPainter} from "../../graphics/diagram.js";
import {offsetLabel} from "../../graphics/diagram-label.js";
import {curvedArrow} from "../../graphics/diagram-guides.js";
import {dimensionArrow} from "../../graphics/diagram-dimension.js";
import {railLayout} from "./rail-geometry.js";
import type {RailCircuitMark, RailProbe} from "./rail-types.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";

export function railCircuit(m: RailCircuitMark) {
  const p = new DiagramPainter(m.strokeWidth ?? 2.5);
  const {fs, upper, lower, bars, measures, resistor, step, radial} = railLayout(m);
  const drawProbe = (probe?: DiagramPoint & {spec: RailProbe}) => {
    if (!probe) return;
    p.circle(probe.x, probe.y, probe.spec.radius ?? 0.15 * fs, 0, "black");
    offsetLabel(p, probe.spec.label, probe, fs, 0.58 * fs, 0);
  };
  p.path(upper);
  p.path(lower);
  if (resistor) {
    const {d, spec: r, mid, leads} = resistor;
    if (radial) p.path(leads);
    p.path(d, r.strokeWidth ?? p.strokeWidth, undefined, "black", "round");
    offsetLabel(p, r.label, mid, fs, 0, fs * 0.99);
  }
  if (step?.square) p.path(step.square, 0.97);
  drawProbe(step?.probe);
  for (const {a, b, mid, length, spec: d} of measures) {
    dimensionArrow(
      p,
      a,
      b,
      length,
      d.label,
      fs,
      d.strokeWidth ?? 0.94,
      d.headSize ?? Math.min(0.25 * length, fs * 0.42),
    );
    offsetLabel(p, d.label, mid, fs);
  }
  for (const {body, cap, start, label, corners, indicator, probe, velocity, turn, spec: q} of bars) {
    if (indicator?.d) {
      p.path(indicator.d, 0.94);
      offsetLabel(p, indicator.spec.label, indicator.mid, fs, fs * 0.5, 0);
    }
    for (const corner of corners) p.path(corner, 0.94);
    const sw = q.strokeWidth ?? 1.08;
    p.path(body, sw, q.fill ?? "#ccc");
    p.path(cap, sw, q.fill ?? "#ccc");
    if (radial) p.circle(start.x, start.y, fs * 0.083, 0, "black");
    offsetLabel(p, q.label, label, fs, 0, -fs * 0.71, (q.thickness ?? fs * 0.24) / 2);
    drawProbe(probe);
    if (velocity) {
      const {start, end, mid, spec: v} = velocity;
      const head = v.headSize ?? fs * 0.46;
      p.arrow(start, end, v.strokeWidth ?? 1.98, head, head * 0.74);
      offsetLabel(p, v.label, mid, fs, 0, -fs * 0.6);
    }
    if (turn) {
      const {c, mid, startAngle, spec: u} = turn;
      curvedArrow(
        p,
        {id: "", cx: c.x, cy: c.y, rx: u.radius},
        startAngle + u.sweep,
        Math.sign(u.sweep),
        u.headSize ?? fs * 0.41,
        0,
        u.strokeWidth ?? 0.94,
        Math.abs(u.sweep),
      );
      offsetLabel(p, u.label, mid, fs, 0, -fs * 0.59);
    }
  }
  p.annotate(m.annotations);
  return p.group(m);
}
