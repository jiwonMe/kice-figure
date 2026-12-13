import type {DiagramPoint} from "../../graphics/diagram-types.js";
import type {WaveAnchor, WaveIndex, WaveSite, WaveSource, WavefrontMark} from "./wave-types.js";
import {directionOf, offsetPoint} from "../../graphics/diagram-vector.js";
import {cross, cutCircle, cutLine, delta, dot} from "../../graphics/geometry-clip.js";
import {waveLayers, crossingAxis} from "./wave-layers.js";
import {degrees} from "../../earth/orbit-geometry.js";

export const frontFraction = (s: WaveSource, index: number) =>
  (s.phase ?? (s.kind === "plane" ? 0 : 0.5)) + index * (s.alternate === false ? 1 : 0.5);
export function waveFront(s: WaveSource, index: number) {
  const distance = frontFraction(s, index) * s.wavelength;
  const crest = (s.first !== "trough") !== (s.alternate !== false && index % 2 === 1);
  if (s.kind === "circular") {
    if (distance <= 0) throw new RangeError("Circular wavefronts need positive radii");
    return {kind: s.kind, index, source: s, crest, center: {x: s.x, y: s.y}, distance};
  }
  const direction = s.angle ?? 0;
  return {
    kind: s.kind,
    index,
    source: s,
    crest,
    center: offsetPoint(s, direction, distance),
    angle: direction + 90,
    distance,
  };
}
export type WaveFront = ReturnType<typeof waveFront>;
const tangent = (angle: number) => offsetPoint({x: 0, y: 0}, angle, 1);
export function projectFront(front: WaveFront, p: DiagramPoint) {
  return front.kind === "circular"
    ? degrees(directionOf(front.center, p))
    : dot(delta(p, front.center), tangent(front.angle));
}
export function frontPosition(front: WaveFront, angleOrDistance: number) {
  return front.kind === "circular"
    ? offsetPoint(front.center, angleOrDistance, front.distance)
    : offsetPoint(front.center, front.angle, angleOrDistance);
}

export function frontMeeting(a: WaveFront, b: WaveFront, side = 1): DiagramPoint | undefined {
  const d = delta(b.center, a.center),
    eps = 1e-7;
  if (a.kind === "plane" && b.kind === "plane") {
    const u = tangent(a.angle),
      v = tangent(b.angle),
      den = cross(u, v);
    return Math.abs(den) < eps ? undefined : frontPosition(a, cross(d, v) / den);
  }
  if (a.kind === "circular" && b.kind === "circular") {
    const r = a.distance,
      t = b.distance,
      l = Math.hypot(d.x, d.y);
    if (l < eps || l > r + t + eps || l < Math.abs(r - t) - eps) return;
    const x = (r * r - t * t + l * l) / (2 * l),
      h = Math.sqrt(Math.max(0, r * r - x * x));
    return {x: a.center.x + (d.x * x + d.y * h * side) / l, y: a.center.y + (d.y * x - d.x * h * side) / l};
  }
  if (a.kind === "plane" && b.kind === "circular") {
    const projection = projectFront(a, b.center),
      p = frontPosition(a, projection);
    const r = b.distance,
      h = delta(p, b.center),
      disc = r * r - dot(h, h);
    return disc < -eps ? undefined : frontPosition(a, projection + side * Math.sqrt(Math.max(0, disc)));
  }
  return frontMeeting(b, a, side);
}

export function waveLayout(m: WavefrontMark) {
  const {width: w, height: h, fontSize: fs = 26} = m;
  const frame = [
    {x: 0, y: 0},
    {x: w, y: 0},
    {x: w, y: h},
    {x: 0, y: h},
  ];
  const media = m.media ?? [],
    points = m.points ?? [];
  const areas = new Map(media.map((a) => [a.id, a.polygon]));
  if (areas.size !== media.length) throw new TypeError("Duplicate wave medium");
  const ids = new Set([...m.sources, ...points].map((q) => q.id));
  if (ids.size !== m.sources.length + points.length) throw new TypeError("Duplicate wave point or source");
  const sources = m.sources.map((source) => {
    if (source.kind === "circular" && source.generator) throw new TypeError("Linear generators need plane waves");
    const layers = waveLayers(source, frame).map((layer) => {
      const polygons = [layer.polygon];
      if (source.medium) {
        const region = areas.get(source.medium);
        if (!region) throw new TypeError("Unknown wave medium: " + source.medium);
        polygons.push(region);
      }
      const fronts = Array.from({length: source.count}, (_, i) => {
        const f = waveFront(layer.source, i);
        const pieces =
          f.kind === "plane"
            ? cutLine(f.center, f.angle, polygons, source.span).map((t) => ({
                ...t,
                d: "M" + [t.a.x, t.a.y] + "L" + [t.b.x, t.b.y],
              }))
            : cutCircle(f.center, f.distance, polygons);
        const longest = pieces.reduce<{mid: DiagramPoint; length: number} | undefined>(
          (a, b) => (!a || b.length > a.length ? b : a),
          undefined,
        );
        return {f, pieces, d: pieces.map((v) => v.d).join(""), mid: longest?.mid};
      });
      return {...layer, fronts};
    });
    return {source, layers, fronts: layers.flatMap((layer) => layer.fronts)};
  });
  const map = new Map(sources.map((s) => [s.source.id, s]));
  function front(ref: WaveIndex) {
    const f = map.get(ref.source)?.layers[ref.layer ?? 0]?.fronts[ref.front]?.f;
    if (!f) throw new TypeError("Unknown wavefront: " + ref.source + " " + ref.front);
    return f;
  }
  function site(a: WaveSite): DiagramPoint {
    if (!("source" in a)) return {x: a.x, y: a.y};
    const f = front(a);
    if (a.crossing) {
      const {edge, step = 0, along = 0, across = 0} = a.crossing;
      const {layers, source} = map.get(a.source)!;
      const r = source.refraction,
        after = layers[edge + 1];
      if (!r || !after) throw new TypeError("Unknown wave interface: " + a.source + " " + edge);
      const theta = crossingAxis(source, a.crossing);
      const unit = tangent(r.normal + 90);
      const pitch =
        (after.source.wavelength * (source.alternate === false ? 1 : 0.5)) /
        dot(unit, tangent(after.source.angle ?? 0));
      const origin = offsetPoint(after.source, r.normal + 90, (a.front + step) * pitch);
      return offsetPoint(offsetPoint(origin, theta, along), theta + 90, across);
    }
    if (a.meet) {
      const p = frontMeeting(f, front(a.meet), a.meet.side);
      if (!p) throw new RangeError("Selected wavefronts do not intersect");
      return p;
    }
    return frontPosition(f, f.kind === "plane" ? (a.along ?? 0) : (a.angle ?? 0));
  }
  const positions = points.map((point) => ({point, p: site(point.at)}));
  const byId = new Map(positions.map((r) => [r.point.id, r.p]));
  function anchor(a: WaveAnchor): DiagramPoint {
    if (typeof a !== "string") return site(a);
    const p = byId.get(a) ?? map.get(a)?.source;
    if (!p) throw new TypeError("Unknown wave point or source: " + a);
    return {x: p.x, y: p.y};
  }
  const guides = (m.guides ?? []).map((guide) => ({guide, a: anchor(guide.from), b: anchor(guide.to)}));
  const angles = (m.angles ?? []).map((item) => ({
    item,
    p: anchor(item.vertex),
    a: anchor(item.from),
    b: anchor(item.to),
  }));
  const regions = media.map((area) => ({
    area,
    center: {
      x: area.polygon.reduce((v, p) => v + p.x, 0) / area.polygon.length,
      y: area.polygon.reduce((v, p) => v + p.y, 0) / area.polygon.length,
    },
  }));
  return {positions, sources, front, site, anchor, guides, angles, regions, fs};
}
