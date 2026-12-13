import type {DiagramPoint} from "../../graphics/diagram-types.js";
import type {LightRay, RayAnchor, RayDiagramMark, RayGuideAnchor, RayHeading, RayNode} from "./ray-types.js";
import {rayLayout, surfaceProjection} from "./ray-geometry.js";
import {between, offsetPoint} from "../../graphics/diagram-vector.js";
import {arcPosition} from "../../earth/orbit-geometry.js";
import {nextId} from "../../science-edit.js";

const named = ["nodes", "boundaries", "rays", "media", "objects"] as const;
type RayList = (typeof named)[number] | "angles" | "guides";
export function rayPart(m: RayDiagramMark, key: string): {kind: RayList; i: number} | undefined {
  const split = key.indexOf(":"),
    kind = key.slice(0, split),
    value = key.slice(split + 1);
  if (split < 1) return;
  if (kind === "angles" || kind === "guides") {
    if (/^\d+$/.test(value) && m[kind]?.[+value]) return {kind, i: +value};
  }
  for (const k of named)
    if (kind === k) {
      const i = m[k]?.findIndex((n) => n.id === value) ?? -1;
      if (i >= 0) return {kind: k, i};
    }
}

function detached(n: RayNode, p: DiagramPoint, angle: number): RayNode {
  if (!("on" in n)) return {...n, ...p};
  const {on, at, ...base} = n;
  // Preserve the normal's orientation when its support is removed.
  return {...base, ...p, ...(base.normal && {normal: {...base.normal, angle}})};
}
export function placeRayNode(m: RayDiagramMark, i: number, p: DiagramPoint, on?: string) {
  const layout = rayLayout(m),
    n = m.nodes[i];
  const nodes = m.nodes.slice();
  if (on) {
    const {id, dot, label, normal} = n;
    const at = surfaceProjection(layout.surface(on), p);
    nodes[i] = {id, on, at, ...(dot && {dot}), ...(label && {label}), ...(normal && {normal})};
  } else nodes[i] = detached(n, p, layout.normalAngle(n.id));
  const next = {...m, nodes};
  rayLayout(next);
  return next;
}
export function validRayEdit(m: RayDiagramMark, change: () => RayDiagramMark) {
  try {
    const next = change();
    rayLayout(next);
    return next;
  } catch (e) {
    if (e instanceof RangeError || e instanceof TypeError) return m;
    throw e;
  }
}
export function resizeRayArc(m: RayDiagramMark, i: number, start: number, sweep: number) {
  const next = structuredClone(m),
    s = next.boundaries![i];
  if (s.kind !== "arc") throw Error("Expected a circular boundary");
  s.start = start;
  s.sweep = sweep;
  for (const node of next.nodes) if ("on" in node && node.on === s.id) node.at = arcPosition(node.at, start, sweep);
  return next;
}

export const rayHeads = (r: LightRay) => r.heads?.slice() ?? r.via.slice(1).map(() => 0.64);
export function reverseRay(r: LightRay): LightRay {
  return {...r, via: [...r.via].reverse(), ...(r.heads && {heads: [...r.heads].reverse()})};
}
// A leg owns its outgoing head. Keep the other heads in order across insertion,
// deletion and the collapse of a return path A → B → A.
export function dropRayPoint(r: LightRay, i: number): LightRay {
  const via = r.via.slice(),
    heads = r.heads?.slice();
  via.splice(i, 1);
  heads?.splice(Math.min(i, heads.length - 1), 1);
  if (i > 0 && via[i - 1] === via[i]) {
    via.splice(i, 1);
    heads?.splice(i - 1, 1);
  }
  return {...r, via, ...(heads && {heads})};
}
export function insertRayPoint(m: RayDiagramMark, i: number, after: number, node?: string) {
  const next = structuredClone(m),
    r = next.rays[i],
    {point, fs} = rayLayout(m);
  if (!node) {
    const a = point(r.via[after]),
      b = r.via[after + 1];
    const pos = b ? between(a, point(b)) : offsetPoint(a, 35, fs * 3);
    node = nextId(next.nodes, "P");
    next.nodes.push({id: node, ...pos});
  }
  r.via.splice(after + 1, 0, node);
  r.heads?.splice(after + 1, 0, 0.64);
  rayLayout(next);
  return next;
}
export function removeRayPart(m: RayDiagramMark, key: string) {
  const sel = rayPart(m, key);
  if (!sel) return m;
  const {kind, i} = sel;
  const next = structuredClone(m);
  const layout = rayLayout(m);
  if (kind === "nodes") {
    const id = m.nodes[i].id;
    const freeze = (a: RayAnchor) => (a === id ? layout.point(id) : a);
    const uses = (h: RayHeading) => h === id || (typeof h === "object" && "reverse" in h && h.reverse === id);
    const pin = (a: RayGuideAnchor) =>
      a === id || (typeof a === "object" && "node" in a && (a.node === id || uses(a.direction))) ? layout.anchor(a) : a;
    for (const edge of next.boundaries ?? []) {
      if (edge.kind === "arc") edge.center = freeze(edge.center);
      else {
        edge.from = freeze(edge.from);
        edge.to = freeze(edge.to);
      }
    }
    for (const area of next.media ?? []) if ("polygon" in area) area.polygon = area.polygon.map(freeze);
    for (const obj of next.objects ?? []) {
      obj.at = freeze(obj.at);
      if (obj.kind !== "eye") {
        obj.end = freeze(obj.end);
        obj.image = freeze(obj.image);
      }
    }
    for (const g of next.guides ?? []) {
      g.from = pin(g.from);
      g.to = pin(g.to);
    }
    if (next.angles) next.angles = next.angles.filter((a) => a.at !== id && !uses(a.from) && !uses(a.to));
    next.rays = next.rays.flatMap((r) => {
      while (r.via.includes(id)) r = dropRayPoint(r, r.via.indexOf(id));
      return r.via.length >= 2 ? [r] : [];
    });
  } else if (kind === "boundaries") {
    const id = m.boundaries![i].id;
    next.nodes = next.nodes.map((n) =>
      "on" in n && n.on === id ? detached(n, layout.point(n.id), layout.normalAngle(n.id)) : n,
    );
    if (next.media)
      next.media = next.media.filter((area) => {
        if ("polygon" in area) return true;
        if (area.inner === id) delete area.inner;
        return area.rim !== id;
      });
  }
  next[kind]!.splice(i, 1);
  return next;
}

type Add = "nodes" | "rays" | "line" | "arc" | "angles" | "media" | "guides" | "sector" | "eye" | "pencil";
export function addRayPart(m: RayDiagramMark, kind: Add, focus?: string) {
  const next = structuredClone(m),
    layout = rayLayout(m),
    sel = rayPart(m, focus ?? "");
  const fs = layout.fs;
  function node(p: DiagramPoint) {
    const id = nextId(next.nodes, "P");
    next.nodes.push({id, ...p});
    return id;
  }
  const source = sel?.kind === "nodes" ? m.nodes[sel.i].id : undefined;
  const center = source
    ? layout.point(source)
    : layout.positions.length
      ? {
          x: layout.positions.reduce((v, q) => v + q.p.x, 0) / layout.positions.length,
          y: layout.positions.reduce((v, q) => v + q.p.y, 0) / layout.positions.length,
        }
      : {x: fs * 4, y: fs * 3};
  const pt = (dx: number, dy: number) => ({x: center.x + fs * dx, y: center.y + fs * dy});
  let key: string;
  if (kind === "nodes") {
    const id = node(pt(1, -1));
    next.nodes.at(-1)!.dot = fs * 0.16;
    key = "nodes:" + id;
    if (sel?.kind === "boundaries") {
      const edge = m.boundaries![sel.i];
      const x = layout.boundaries[sel.i].mid;
      next.nodes[next.nodes.length - 1] = {
        id,
        on: edge.id,
        at: surfaceProjection(layout.surface(edge.id), x),
        dot: fs * 0.16,
      };
    }
  } else if (kind === "eye" || kind === "pencil") {
    const objects = (next.objects ??= []);
    const id = nextId(objects, kind === "eye" ? "E" : "T");
    if (kind === "eye") objects.push({id, kind, at: source ?? pt(2.4, -2.8), size: fs * 1.22});
    else
      objects.push({
        id,
        kind,
        at: source ?? center,
        end: pt(2.7, -3.1),
        image: pt(-2.7, 1.21),
        extension: fs * 4.23,
        width: fs * 0.47,
      });
    key = "objects:" + id;
  } else if (kind === "rays") {
    const id = nextId(next.rays, "R");
    const via = source ? [source, node(pt(2.8, 1.6))] : [node(pt(-3, -1.5)), node(pt(2.5, 0.7))];
    next.rays.push({id, via});
    key = "rays:" + id;
  } else if (kind === "arc" || kind === "line") {
    const id = nextId(next.boundaries ?? [], "S");
    (next.boundaries ??= []).push(
      kind === "arc"
        ? {id, kind, center: source ?? center, radius: fs * 3}
        : {id, kind, from: source ?? pt(-4, 1.15), to: pt(4, 1.15)},
    );
    key = "boundaries:" + id;
  } else if (kind === "angles") {
    const at = source ?? m.nodes.find((n) => "on" in n)?.id ?? m.nodes[0]?.id ?? node(center);
    const ray = m.rays.find((r) => r.via.includes(at)),
      j = ray?.via.indexOf(at) ?? 0;
    const from = ray?.via[j - 1] ?? ray?.via[j + 1] ?? 135;
    const n = next.nodes.find((n) => n.id === at)!;
    n.normal ??= {};
    const k = (next.angles ??= []).push({at, from, to: {normal: 1}, radius: fs * 1.2, label: "auto"});
    key = "angles:" + (k - 1);
  } else if (kind === "guides") {
    const k = (next.guides ??= []).push({from: source ?? pt(-3, 0.8), to: pt(2, 2), dash: [4, 3]});
    key = "guides:" + (k - 1);
  } else {
    const id = nextId(next.media ?? [], "M");
    const edge = sel?.kind === "boundaries" ? m.boundaries![sel.i] : undefined;
    const rim = edge?.kind === "arc" ? edge.id : m.boundaries?.find((e) => e.kind === "arc")?.id;
    const style = {id, fill: "#e4e4e4", label: {text: id}};
    (next.media ??= []).push(
      kind === "sector" && rim
        ? {...style, rim}
        : {...style, polygon: [pt(-3, 0), pt(3, 0), pt(3, 1.8), pt(-3, 1.8)], strokeWidth: 1},
    );
    key = "media:" + id;
  }
  return {key, next};
}
