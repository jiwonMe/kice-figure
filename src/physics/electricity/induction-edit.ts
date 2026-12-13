import type {ConductorShape, InductionLoopMark, LoopPose, LoopSite} from "./induction-types.js";
import {inductionLayout, frameAngles} from "./induction-geometry.js";
import type {Path} from "../../workspace/figure-path.js";
import {nextId, scienceSheet} from "../../science-edit.js";
import {offsetPoint} from "../../graphics/diagram-vector.js";

export function inductionPart(m: InductionLoopMark, key: string) {
  if (key === "shape") return {kind: key, i: 0} as const;
  if (!key.startsWith("positions:")) return;
  const i = m.positions.findIndex((p) => p.id === key.slice(10));
  if (i >= 0) return {kind: "positions", i} as const;
}
export function removeInductionPart(m: InductionLoopMark, key: string) {
  const part = inductionPart(m, key);
  if (part?.kind !== "positions" || m.positions.length === 1) return m;
  return {...m, positions: m.positions.filter((_, i) => i !== part.i)};
}
export function repeatPosition(m: InductionLoopMark, i: number) {
  const p = structuredClone(m.positions[i]),
    fs = m.fontSize ?? 26;
  const width = m.shape.kind === "frame" ? m.shape.width : m.shape.radius * 2;
  const dist = width + fs * 1.85;
  const id = nextId(m.positions, "P");
  let pos = offsetPoint(p, p.velocity?.angle ?? 0, dist);
  for (let j = 2; m.positions.some((q) => Math.hypot(pos.x - q.x, pos.y - q.y) < fs * 0.2); j++)
    pos = offsetPoint(p, p.velocity?.angle ?? 0, dist * j);
  delete p.dimensions;
  delete p.callout;
  const copy = {...p, ...pos, id, dash: [fs * 0.28, fs * 0.16]};
  return {next: {...m, positions: [...m.positions, copy]}, key: "positions:" + id};
}
export function convertLoop(m: InductionLoopMark, shape: ConductorShape) {
  const before = inductionLayout(m);
  const positions = m.positions.map((p, i) => {
    const from = before.positions[i];
    const bare = {x: p.x, y: p.y, id: p.id, angle: p.angle};
    const to = inductionLayout({...m, shape, positions: [bare]}).positions[0];
    const snap = (s: LoopSite) => {
      if (s.edge !== "center" && !to.edges.some((e) => e.name === s.edge))
        Object.assign(s, to.nearest(from.site(s), false));
    };
    const q = structuredClone(p);
    if (q.marker) snap(q.marker);
    if (q.callout) snap(q.callout);
    if (q.velocity?.site) snap(q.velocity.site);
    for (const square of q.squares ?? []) snap(square);
    if (shape.kind !== "frame") delete q.dimensions;
    return q;
  });
  return {...m, shape, positions};
}
export function changeLoopKind(m: InductionLoopMark, kind: ConductorShape["kind"]) {
  const s = m.shape;
  const radius = s.kind === "frame" ? Math.max(s.width, s.height) / 2 : s.radius;
  return convertLoop(
    m,
    kind === "frame"
      ? {kind, width: radius * 2, height: radius * 2}
      : kind === "ring"
        ? {kind, radius}
        : {kind, radius, sweep: 90},
  );
}
// Resize about the opposite edge of the picked pose. Its peers keep their own centres.
export function resizeLoop(
  m: InductionLoopMark,
  i: number,
  side: keyof typeof frameAngles,
  dx: number,
  dy: number,
  proportional = false,
) {
  if (m.shape.kind !== "frame") return m;
  const pose = m.positions[i],
    s = m.shape;
  const normal = (pose.angle ?? 0) + frameAngles[side],
    u = offsetPoint({x: 0, y: 0}, normal, 1);
  const width = side === "left" || side === "right";
  const v = width ? s.width : s.height;
  const size = Math.max(1, +(v + dx * u.x + dy * u.y).toFixed(4));
  const shape = {
    ...s,
    width: width ? size : proportional ? (s.width * size) / v : s.width,
    height: !width ? size : proportional ? (s.height * size) / v : s.height,
  };
  const positions = m.positions.map((p, j) => (i !== j ? p : {...p, ...offsetPoint(p, normal, (size - v) / 2)}));
  return {...m, positions, shape};
}

export function inductionSheet(m: InductionLoopMark, base: Path) {
  return scienceSheet(
    m.positions,
    [...base, "positions"],
    [
      {key: "id", name: "위치", locked: true},
      {key: "x", name: "가로", numeric: true},
      {key: "y", name: "세로", numeric: true},
      {key: "angle", name: "각도", numeric: true, optional: true},
    ],
  );
}

export function makeInductionLoop(x: number, y: number, k = 1): InductionLoopMark {
  const w = 117 * k,
    h = 99 * k;
  const pose: LoopPose = {
    id: "P1",
    x: -116 * k,
    y: 0,
    marker: {edge: "right", label: {text: "p", dy: -1 * k}},
    velocity: {angle: 0, length: 38 * k, gap: 11 * k, label: {text: "*v*"}},
    dimensions: [{side: "bottom", distance: 24 * k, label: {text: "2*d*"}}],
  };
  const m: InductionLoopMark = {
    type: "inductionLoop",
    x,
    y,
    fontSize: 22 * k,
    strokeWidth: 2.6 * k,
    shape: {kind: "frame", width: w, height: h},
    positions: [pose],
  };
  const next = repeatPosition(m, 0).next;
  next.positions[1].x = 116 * k;
  return next;
}
