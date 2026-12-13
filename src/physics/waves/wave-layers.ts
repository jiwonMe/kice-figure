import type {DiagramPoint} from "../../graphics/diagram-types.js";
import type {WaveSource, WaveCrossing} from "./wave-types.js";
import {between, offsetPoint} from "../../graphics/diagram-vector.js";
import {delta, dot, cutLine} from "../../graphics/geometry-clip.js";

const unit = (a: number) => offsetPoint({x: 0, y: 0}, a, 1);

function halfPlane(polygon: DiagramPoint[], normal: DiagramPoint, cut: number, sign: number) {
  const points: DiagramPoint[] = [];
  for (let j = polygon.length - 1, i = 0; i < polygon.length; j = i++) {
    const a = polygon[j],
      b = polygon[i];
    const p = sign * (dot(a, normal) - cut),
      q = sign * (dot(b, normal) - cut);
    if (p < 0 !== q < 0) points.push(between(a, b, p / (p - q)));
    if (q >= 0) points.push(b);
  }
  return points;
}

/** Extend the same numbered front from its intersection with each interface.
 * This preserves the spacing parallel to the boundary as directions change. */
export function waveLayers(s: WaveSource, frame: DiagramPoint[]) {
  const r = s.refraction;
  if (!r) return [{source: s, polygon: frame, fill: undefined, border: undefined}];
  if (s.kind !== "plane") throw new TypeError("Layered refraction needs plane waves");
  const n = unit(r.normal),
    along = unit(r.normal + 90);
  let remaining = frame,
    source = s;
  const layers = [];
  for (const [i, edge] of r.boundaries.entries()) {
    if (i > 0 && r.boundaries[i - 1].at >= edge.at) throw new RangeError("Wave interfaces must be ordered");
    const {at, angle} = edge;
    const polygon = halfPlane(remaining, n, at, -1);
    const border = cutLine(offsetPoint({x: 0, y: 0}, r.normal, at), r.normal + 90, [frame])[0];
    layers.push({source, polygon, border, fill: i === 0 ? r.fill : r.boundaries[i - 1].fill});
    remaining = halfPlane(remaining, n, at, 1);
    const theta = source.angle ?? 0,
      axis = unit(theta),
      t = unit(theta + 90);
    const newAxis = unit(angle),
      den = dot(t, n);
    const ratio = dot(newAxis, along) / dot(axis, along);
    if (Math.abs(den) < 1e-6 || !Number.isFinite(ratio) || !(ratio > 1e-6))
      throw new RangeError("Wavefronts must cross successive interfaces in the same order");
    const first = offsetPoint(source, theta, (source.phase ?? 0) * source.wavelength);
    const atBorder = offsetPoint(first, theta + 90, (edge.at - dot(first, n)) / den);
    source = {...source, ...atBorder, angle, phase: 0, wavelength: source.wavelength * ratio};
  }
  layers.push({source, polygon: remaining, border: undefined, fill: r.boundaries.at(-1)?.fill});
  return layers;
}

export function crossingAxis(source: WaveSource, {edge, axis}: WaveCrossing) {
  const r = source.refraction;
  if (!r?.boundaries[edge]) throw new TypeError("Unknown wave interface: " + source.id + " " + edge);
  if (axis === "normal") return r.normal;
  return axis === "transmitted" ? r.boundaries[edge].angle : (r.boundaries[edge - 1]?.angle ?? source.angle ?? 0);
}

/** Convert a wavelength drag in a downstream medium back into the incident field. */
export function spacingScale(first: DiagramPoint, second: DiagramPoint, angle: number) {
  return dot(delta(second, first), unit(angle));
}
