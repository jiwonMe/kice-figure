import type {OceanAnchor, OceanWaveMark} from "./ocean-types.js";
import {sectionY, type CurveKnot} from "../graphics/cubic.js";
import {orbitPoint} from "./orbit-geometry.js";
import {between} from "../graphics/diagram-vector.js";

const tau = 2 * Math.PI;
/** Invert x(phase) for a non-overturning trochoid. */
export function oceanSurface(m: OceanWaveMark) {
  const {width, wavelength: L, crest: c, amplitude: a, drift: b = 0, profile} = m;
  if (!profile && Math.abs(b) * tau >= L) throw new RangeError("Ocean drift must be smaller than wavelength / 2π");
  const stop = Math.min(width, m.stop ?? width);
  if (!profile && stop / L > 256) throw new RangeError("Too many ocean waves");
  const k = m.harmonic ?? 0;
  function envelope(x: number) {
    if (stop >= width) return {weight: 1, derivative: 0};
    const span = L / 7,
      v = Math.max(0, Math.min(1, (stop - x) / span));
    return {weight: v * v * (3 - 2 * v), derivative: (-6 * v * (1 - v)) / span};
  }
  const height = (angle: number) => -a * ((1 + k) * Math.cos(angle) - k * Math.cos(3 * angle));
  const position = (t: number) => {
    const x = c + L * t - (profile ? 0 : b * Math.sin(t * tau));
    return {x, y: profile ? sectionY(profile, x) : height(t * tau) * envelope(x).weight};
  };
  const inverse = (x: number) => {
    const mid = (x - c) / L;
    if (!b || profile) return mid;
    let lo = mid - 0.25,
      hi = mid + 0.25;
    for (let i = 0; i < 42; i++) {
      const t = (lo + hi) / 2;
      if (position(t).x < x) lo = t;
      else hi = t;
    }
    return (lo + hi) / 2;
  };
  const slope = (t: number, h: number) => {
    const angle = t * tau;
    const dx = L - b * tau * Math.cos(angle);
    const dy = a * tau * ((1 + k) * Math.sin(angle) - 3 * k * Math.sin(3 * angle));
    const {weight, derivative} = envelope(position(t).x);
    return {x: h * dx, y: h * (dy * weight + dx * height(angle) * derivative)};
  };
  function analytic() {
    const start = inverse(0),
      end = inverse(stop);
    const steps = Math.max(2, Math.ceil((end - start) * (k || stop < width ? 20 : 10)));
    const step = (end - start) / steps;
    const line: CurveKnot[] = Array.from({length: steps + 1}, (_, i) => {
      const t = start + step * i;
      return {
        ...position(t),
        ...(i > 0 && {in: slope(t, -step / 3)}),
        ...(i < steps && {out: slope(t, step / 3)}),
        smooth: true,
      };
    });
    line[0].x = 0;
    line[steps].x = stop;
    if (stop < width) line.push({x: width, y: 0});
    return line;
  }
  return {position, inverse, knots: profile ?? analytic(), stop};
}

export function oceanLayout(m: OceanWaveMark) {
  const {fontSize: fs = 23, depth: d, bottom} = m;
  const surface = oceanSurface(m);
  const {position, inverse} = surface;
  const bed = (x: number) => (bottom && x >= bottom[0].x ? sectionY(bottom, x) : d);
  const particles = (m.particles ?? []).map((item) => {
    const p = position(item.phase);
    p.y += item.depth ?? 0;
    const angle = 90 + item.phase * 360;
    const {rx, ry = m.amplitude, id} = item;
    const offset = orbitPoint({id, rx, ry}, angle);
    const orbit = {id, cx: p.x - offset.x, cy: p.y - offset.y, rx, ry};
    const center = {x: orbit.cx, y: orbit.cy};
    const tip = item.arrow && orbitPoint(orbit, item.arrow.angle + item.arrow.sweep, item.arrow.gap ?? fs * 0.56);
    return {item, p, center, orbit, angle, tip};
  });
  function y(on: Exclude<OceanAnchor, string | {x: number; y: number}>["on"], x: number) {
    switch (on) {
      case "bed":
        return bed(x);
      case "surface":
        return position(inverse(x)).y;
      case "mean":
        return 0;
      case "crest":
        return -m.amplitude;
      case "trough":
        return m.amplitude;
      case "bottom":
        return d;
    }
  }
  const stations = (m.stations ?? []).map((item) => {
    const p = {x: item.at, y: y(item.on ?? "mean", item.at)};
    const end = {x: item.at, y: bed(item.at)};
    return {item, p, end, mid: between(p, end)};
  });
  const byId = new Map([...particles, ...stations].map(({item, p}) => [item.id, p]));
  if (byId.size !== particles.length + stations.length) throw new TypeError("Duplicate ocean station or particle");
  function anchor(a: OceanAnchor) {
    if (typeof a === "string") {
      const point = byId.get(a);
      if (!point) throw new TypeError("Unknown ocean station: " + a);
      return point;
    }
    if ("x" in a) return a;
    return {x: a.at + (a.dx ?? 0), y: y(a.on, a.at) + (a.dy ?? 0)};
  }
  const guides = (m.guides ?? []).map((guide) => ({guide, a: anchor(guide.from), b: anchor(guide.to)}));
  const travel = m.travel && {
    a: {x: m.travel.x, y: m.travel.y},
    b: {x: m.travel.x + m.travel.length, y: m.travel.y},
    mid: {x: m.travel.x + m.travel.length / 2, y: m.travel.y},
  };
  return {surface, bed, particles, stations, guides, anchor, travel, fs};
}
