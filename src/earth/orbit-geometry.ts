import type {DiagramPoint} from "../graphics/diagram-types.js";
import type {Orbit, OrbitAnchor, OrbitAngle, OrbitBody, OrbitSector, OrbitSystemMark} from "./orbit-types.js";

export const rad = Math.PI / 180;
export const degrees = (angle: number) => ((angle % 360) + 360) % 360;
export const orbitCenter = (o: Orbit) => ({x: o.cx ?? 0, y: o.cy ?? 0});

export function orbitPoint(o: Orbit, angle: OrbitAngle, offset = 0): DiagramPoint {
  const center = orbitCenter(o);
  const a = o.rx,
    b = o.ry ?? a,
    tilt = (o.rotation ?? 0) * rad;
  const c = Math.cos(tilt),
    s = Math.sin(tilt);
  let x = 0,
    y = 0;
  if (typeof angle === "number") {
    x = (a + offset) * Math.cos(angle * rad);
    y = (b + offset) * Math.sin(angle * rad);
  } else if (angle !== "center") {
    const f = Math.sqrt(Math.abs(a * a - b * b)) * (angle === "focus-" ? -1 : 1);
    if (a >= b) x = f;
    else y = f;
  }
  return {x: center.x + x * c - y * s, y: center.y - x * s - y * c};
}

/** Inverse of orbitPoint, including tilted and non-circular paths. */
export function orbitAngle(o: Orbit, point: DiagramPoint, offset = 0) {
  const {x, y} = orbitCenter(o);
  const u = point.x - x,
    v = y - point.y;
  const t = (o.rotation ?? 0) * rad;
  return degrees(
    Math.atan2(
      (v * Math.cos(t) - u * Math.sin(t)) / ((o.ry ?? o.rx) + offset),
      (u * Math.cos(t) + v * Math.sin(t)) / (o.rx + offset),
    ) / rad,
  );
}

export function orbitArc(o: Orbit, from: number, sweep: number, offset = 0) {
  const end = orbitPoint(o, from + sweep, offset);
  return (
    "A" +
    (o.rx + offset) +
    "," +
    ((o.ry ?? o.rx) + offset) +
    " " +
    -(o.rotation ?? 0) +
    " " +
    Number(Math.abs(sweep) > 180) +
    "," +
    Number(sweep < 0) +
    " " +
    end.x +
    "," +
    end.y
  );
}

export function orbitLayout(mark: OrbitSystemMark) {
  const orbits = new Map(mark.orbits.map((o) => [o.id, o]));
  const bodies = new Map(mark.bodies.map((b) => [b.id, b]));
  if (orbits.size !== mark.orbits.length || bodies.size !== mark.bodies.length)
    throw new TypeError("Duplicate orbit or body ID");
  function path(id: string) {
    const o = orbits.get(id);
    if (!o) throw new TypeError("Unknown orbit: " + id);
    return o;
  }
  for (const o of orbits.values())
    if (o.arrows?.some((a) => (a.offset ?? 0) <= -Math.min(o.rx, o.ry ?? o.rx)))
      throw new RangeError("Orbit arrow is inside the centre: " + o.id);
  function body(id: string): OrbitBody {
    const b = bodies.get(id);
    if (!b) throw new TypeError("Unknown orbit body: " + id);
    return b;
  }
  function point(anchor: OrbitAnchor): DiagramPoint {
    const p = typeof anchor === "string" ? body(anchor).at : anchor;
    return "orbit" in p ? orbitPoint(path(p.orbit), p.angle) : p;
  }
  function sectorAngle(o: Orbit, a: OrbitSector["from"]) {
    if (typeof a === "number") return a;
    const {at} = body(a);
    if (!("orbit" in at) || at.orbit !== o.id || typeof at.angle !== "number")
      throw new TypeError("A sector boundary must be on its orbit: " + a);
    return at.angle;
  }
  const positions = mark.bodies.map((b) => point(b.at));
  const guides = (mark.guides ?? []).map((g) => ({from: point(g.from), to: point(g.to)}));
  const angles = (mark.angles ?? []).map((g) => ({vertex: point(g.vertex), from: point(g.from), to: point(g.to)}));
  const sectors = (mark.sectors ?? []).map((s) => {
    const orbit = path(s.orbit);
    const from = sectorAngle(orbit, s.from),
      to = sectorAngle(orbit, s.to);
    const origin = s.origin === undefined ? orbitCenter(orbit) : point(s.origin);
    return {orbit, origin, from, to, sweep: degrees(to - from)};
  });
  return {positions, guides, angles, sectors, point, path};
}

export function bodyRadius(b: OrbitBody, size: number) {
  return b.radius ?? size * (b.kind === "sun" ? 0.55 : b.kind === "point" || !b.kind ? 0.16 : 0.36);
}

export function bodyOffset(b: OrbitBody, fontSize: number) {
  const size = b.fontSize ?? fontSize;
  return {dx: b.dx ?? 0, dy: b.dy ?? bodyRadius(b, fontSize) + size * 0.75};
}

export function arcPosition(a: number, start: number, sweep: number) {
  const offset = degrees(a - start);
  if (offset <= sweep) return start + offset;
  return start + (offset - sweep <= 360 - offset ? sweep : 0);
}
