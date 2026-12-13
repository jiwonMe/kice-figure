import {degrees, orbitAngle, orbitLayout} from "./orbit-geometry.js";
import {nextId} from "../science-edit.js";
import type {Orbit, OrbitAnchor, OrbitBody, OrbitPosition, OrbitSystemMark} from "./orbit-types.js";

export function appendOrbit(m: OrbitSystemMark, o: Orbit) {
  const id = nextId(m.orbits, "o");
  const path: Orbit = {id, cx: o.cx ?? 0, cy: o.cy ?? 0, rx: o.rx * 0.68};
  if (o.ry) path.ry = o.ry * 0.68;
  if (o.rotation) path.rotation = o.rotation;
  return {...m, orbits: [...m.orbits, path]};
}

export function appendBody(m: OrbitSystemMark, o: Orbit) {
  const id = nextId(m.bodies, "P");
  const angles = m.bodies
    .flatMap((b) =>
      "orbit" in b.at && b.at.orbit === o.id && typeof b.at.angle === "number" ? [degrees(b.at.angle)] : [],
    )
    .sort((x, y) => x - y);
  let angle = 45,
    span = 0;
  angles.forEach((a, i) => {
    const next = angles[i + 1] ?? angles[0] + 360;
    if (next - a > span) {
      angle = degrees((next + a) / 2);
      span = next - a;
    }
  });
  const body: OrbitBody = {id, label: id, at: {orbit: o.id, angle}, kind: "disk", radius: (m.fontSize ?? 24) * 0.28};
  return {...m, bodies: [...m.bodies, body]};
}

export function attachBody(m: OrbitSystemMark, id: string, orbit?: string) {
  const layout = orbitLayout(m);
  const p = layout.point(id);
  const at: OrbitPosition = orbit ? {orbit, angle: orbitAngle(layout.path(orbit), p)} : {x: p.x, y: p.y};
  return moveBody(m, id, at);
}

// Preserve the printed area as two angles when one boundary is detached.
export function moveBody(m: OrbitSystemMark, id: string, at: OrbitPosition) {
  const bodies = m.bodies.map((b) => (b.id === id ? {...b, at} : b));
  if (!m.sectors) return {...m, bodies};
  const layout = orbitLayout(m);
  const sectors = m.sectors.map((s, i) => {
    if ("orbit" in at && s.orbit === at.orbit && typeof at.angle === "number") return s;
    return {...s, from: s.from === id ? layout.sectors[i].from : s.from, to: s.to === id ? layout.sectors[i].to : s.to};
  });
  return {...m, bodies, sectors};
}

export function orbitPart(m: OrbitSystemMark, key: string) {
  for (const [i, o] of m.orbits.entries()) {
    if (key === "path:" + o.id) return {kind: "path", i} as const;
    const j = o.arrows?.findIndex((_, k) => key === "arrow:" + k + ":" + o.id) ?? -1;
    if (j >= 0) return {kind: "arrow", i, j} as const;
  }
  for (const [i, b] of m.bodies.entries()) if (key === "body:" + b.id) return {kind: "body", i} as const;
  for (const kind of ["sectors", "guides", "angles"] as const) {
    const i = m[kind]?.findIndex((_, j) => key === kind + ":" + j) ?? -1;
    if (i >= 0) return {kind, i};
  }
}

export function removeOrbitPart(m: OrbitSystemMark, key: string) {
  const part = orbitPart(m, key);
  if (!part) return m;
  const {i} = part;
  if (part.kind === "arrow") {
    const next = structuredClone(m);
    next.orbits[i].arrows!.splice(part.j, 1);
    return next;
  }
  if (part.kind === "sectors" || part.kind === "guides" || part.kind === "angles") {
    const next = structuredClone(m);
    next[part.kind]!.splice(i, 1);
    return next;
  }
  if (part.kind === "path" && m.orbits.length === 1) return m;
  const path = part.kind === "path" ? m.orbits[i].id : undefined;
  const removed = new Set(
    m.bodies
      .filter((b, j) => (part.kind === "body" ? i === j : "orbit" in b.at && b.at.orbit === path))
      .map((b) => b.id),
  );
  function keep(p?: OrbitAnchor) {
    if (typeof p === "string") return !removed.has(p);
    return !p || !("orbit" in p) || p.orbit !== path;
  }
  const next = {
    ...m,
    orbits: m.orbits.filter((o) => o.id !== path),
    bodies: m.bodies.filter((b) => !removed.has(b.id)),
  };
  if (m.guides) next.guides = m.guides.filter((g) => keep(g.from) && keep(g.to));
  if (m.angles) next.angles = m.angles.filter((g) => keep(g.from) && keep(g.to) && keep(g.vertex));
  if (m.sectors)
    next.sectors = m.sectors.filter(
      (s) =>
        s.orbit !== path &&
        keep(s.origin) &&
        (typeof s.from === "number" || keep(s.from)) &&
        (typeof s.to === "number" || keep(s.to)),
    );
  return next;
}
