import {componentSpan, distance, isTwoTerminal, placementSegment, wirePoints} from "./circuit-geometry.js";
import type {
  CircuitInline,
  CircuitMark,
  CircuitPoint,
  CircuitRoute,
  CircuitTwoTerminal,
  CircuitWire
} from "./circuit-types.js";

/** Circuit-local coordinates. A standalone device's ID also identifies its leads. */
export type WireHit = CircuitPoint & {wire: string; segment: number; at: number};
/** Fractions along one leg, ordered from the wire's from terminal towards to. */
export type WireRange = {wire: string; segment: number; start: number; end: number};

const epsilon = 1e-8;
const finite = (p: CircuitPoint) => Number.isFinite(p.x) && Number.isFinite(p.y);

function conductors(mark: CircuitMark) {
  const nodes = new Map(mark.nodes.map((n) => [n.id, n]));
  const lookup = (id: string) => {
    const n = nodes.get(id);
    if (!n) throw Error(`접속점 ${id}을 찾을 수 없습니다.`);
    return n;
  };
  const parts = new Map<string, (CircuitInline | CircuitTwoTerminal)[]>();
  const edges: (CircuitWire | CircuitTwoTerminal)[] = [...(mark.wires ?? [])];
  for (const c of mark.components) {
    if (isTwoTerminal(c)) {
      edges.push(c);
      parts.set(c.id, [c]);
    } else if ("wire" in c) {
      if (!parts.has(c.wire)) parts.set(c.wire, []);
      parts.get(c.wire)!.push(c);
    }
  }
  return edges.map((edge) => {
    const points = wirePoints(mark, edge, lookup);
    const bodies = (parts.get(edge.id) ?? []).map((part) => ({
      part,
      segment: placementSegment(points, edge, part.placement),
      at: part.placement?.at ?? 0.5,
      radius: componentSpan(part) / 2
    }));
    return {edge, points, bodies};
  });
}

type Conductor = ReturnType<typeof conductors>[number];

// Distances are measured along a single straight leg, including diagonal legs.
// A negative value means the projected point is inside a device.
function clearance(c: Conductor, segment: number, at: number) {
  const length = distance(c.points[segment], c.points[segment + 1]);
  let room = length * Math.min(at, 1 - at);
  for (const body of c.bodies) {
    if (body.segment === segment) room = Math.min(room, Math.abs(at - body.at) * length - body.radius);
  }
  return room;
}

function nearest(edges: Conductor[], point: CircuitPoint, tolerance: number, includeBodies = false) {
  if (!finite(point) || !(tolerance >= 0)) return;
  let best: WireHit | undefined;
  let limit = tolerance;
  for (const c of edges) {
    for (let segment = 0; segment + 1 < c.points.length; segment++) {
      const a = c.points[segment],
        b = c.points[segment + 1];
      const dx = b.x - a.x,
        dy = b.y - a.y,
        d2 = dx * dx + dy * dy;
      if (d2 <= epsilon ** 2) continue;
      const at = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / d2));
      const pos = {x: a.x + at * dx, y: a.y + at * dy};
      const d = distance(point, pos);
      if (d > limit || (best && d === limit)) continue;
      if (!includeBodies && clearance(c, segment, at) < -epsilon) continue;
      best = {wire: c.edge.id, segment, at, ...pos};
      limit = d;
    }
  }
  return best;
}

export function hitWire(mark: CircuitMark, point: CircuitPoint, tolerance: number): WireHit | undefined {
  return nearest(conductors(mark), point, tolerance);
}

export function snapPoint(mark: CircuitMark, point: CircuitPoint, tolerance: number): CircuitPoint {
  let best: CircuitPoint | undefined;
  let limit = tolerance;
  for (const node of mark.nodes) {
    const d = distance(node, point);
    if (d <= limit && (!best || d < limit)) {
      best = node;
      limit = d;
    }
  }
  // Prefer an existing terminal to creating a tiny extra leg beside it.
  const target = best ?? hitWire(mark, point, tolerance) ?? point;
  return {x: target.x, y: target.y};
}

function pointAt(c: Conductor, segment: number, at: number): CircuitPoint {
  const a = c.points[segment],
    b = c.points[segment + 1];
  return {x: a.x + at * (b.x - a.x), y: a.y + at * (b.y - a.y)};
}

function legLength(c: Conductor, segment: number) {
  if (!Number.isInteger(segment) || segment < 0 || segment + 1 >= c.points.length) return 0;
  const length = distance(c.points[segment], c.points[segment + 1]);
  return Number.isFinite(length) && length > epsilon ? length : 0;
}

function validHit(c: Conductor | undefined, hit: WireHit): c is Conductor {
  const {segment, at} = hit;
  return (
    !!c &&
    legLength(c, segment) > 0 &&
    Number.isFinite(at) &&
    at >= 0 &&
    at <= 1 &&
    finite(hit) &&
    distance(hit, pointAt(c, segment, at)) <= epsilon
  );
}

function available(c: Conductor | undefined, hit: WireHit) {
  return validHit(c, hit) ? 2 * Math.max(0, clearance(c, hit.segment, hit.at)) : 0;
}

export function freeSpan(mark: CircuitMark, hit: WireHit): number {
  return available(
    conductors(mark).find((c) => c.edge.id === hit.wire),
    hit
  );
}

// Junctions already divide the network into edges. A crossing with another
// wire does not shorten this interval, even when their coordinates coincide.
function visibleRange(c: Conductor, segment: number, at: number): WireRange | undefined {
  const length = legLength(c, segment);
  if (!length) return;
  let start = 0,
    end = length;
  for (const body of c.bodies) {
    if (body.segment !== segment) continue;
    const left = body.at * length - body.radius,
      right = body.at * length + body.radius;
    if (at * length <= left + epsilon) end = Math.min(end, left);
    else if (at * length >= right - epsilon) start = Math.max(start, right);
    else return;
  }
  if (end - start > epsilon) return {wire: c.edge.id, segment, start: start / length, end: end / length};
}

export function wireRange(mark: CircuitMark, hit: WireHit): WireRange | undefined {
  const c = conductors(mark).find((c) => c.edge.id === hit.wire);
  if (validHit(c, hit)) return visibleRange(c, hit.segment, hit.at);
}

function checkedRange(mark: CircuitMark, {wire, segment, start, end}: WireRange) {
  const c = conductors(mark).find((c) => c.edge.id === wire);
  const length = c && legLength(c, segment);
  if (
    !c ||
    !length ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    end > 1 ||
    (end - start) * length <= epsilon
  )
    throw Error("유효한 도선 구간을 선택하세요.");
  const visible = visibleRange(c, segment, (start + end) / 2);
  if (!visible || (visible.start - start) * length > epsilon || (end - visible.end) * length > epsilon)
    throw Error("소자 본체를 가로질러 도선을 삭제할 수 없습니다.");
  return c;
}

export function rangePoints(mark: CircuitMark, range: WireRange): [CircuitPoint, CircuitPoint] {
  const c = checkedRange(mark, range);
  return [pointAt(c, range.segment, range.start), pointAt(c, range.segment, range.end)];
}

function ids(mark: CircuitMark) {
  return new Set([...mark.nodes, ...(mark.wires ?? []), ...mark.components].map((item) => item.id));
}

const tidy = (v: number) => Math.round(v * 1000) / 1000;

/** The node a polyline vertex belongs to. Interior bends only count when the route names them. */
function vertexNode(edge: CircuitWire | CircuitTwoTerminal, count: number, index: number) {
  if (index === 0) return edge.from;
  if (index === count - 1) return edge.to;
  return edge.route && "via" in edge.route ? edge.route.via[index - 1] : undefined;
}

function copy(mark: CircuitMark): CircuitMark {
  // Arrays only: split() builds new objects for the pieces it replaces.
  const wires = mark.wires && [...mark.wires];
  return {...mark, nodes: [...mark.nodes], ...(wires && {wires}), components: [...mark.components]};
}

/**
 * Nodes that continue the dragged line: joined by straight conductors lying on
 * the same infinite line. A detour or a corner ends the run.
 */
function railNodes(mark: CircuitMark, seeds: string[], a: CircuitPoint, b: CircuitPoint) {
  const ux = b.x - a.x,
    uy = b.y - a.y,
    size = Math.hypot(ux, uy),
    slack = 1e-6 * size;
  const onLine = (p: CircuitPoint) => Math.abs((p.x - a.x) * uy - (p.y - a.y) * ux) <= slack;
  const straight = (points: CircuitPoint[]) =>
    points.every(onLine) && points.every((p, i) => i === 0 || distance(p, points[i - 1]) > epsilon);
  const graph = new Map<string, string[]>();
  const link = (u: string, v: string) => graph.set(u, [...(graph.get(u) ?? []), v]);
  for (const c of conductors(mark)) {
    const first = vertexNode(c.edge, c.points.length, 0),
      last = vertexNode(c.edge, c.points.length, c.points.length - 1);
    if (!first || !last || first === last || !straight(c.points)) continue;
    link(first, last);
    link(last, first);
  }
  const result = new Set(seeds);
  const queue = [...seeds];
  while (queue.length) {
    for (const next of graph.get(queue.pop()!) ?? [])
      if (!result.has(next)) {
        result.add(next);
        queue.push(next);
      }
  }
  return result;
}

function routeValue(mark: CircuitMark, id: string, key: "viaX" | "viaY") {
  const edge = (mark.wires?.find((w) => w.id === id) ?? mark.components.find((c) => c.id === id)) as
    | {route?: CircuitRoute}
    | undefined;
  const route = edge?.route;
  return route && key in route ? (route as Record<string, number>)[key] : undefined;
}

function setRoute(mark: CircuitMark, id: string, key: "viaX" | "viaY", value: number) {
  const edge = (mark.wires?.find((w) => w.id === id) ?? mark.components.find((c) => c.id === id)) as
    | {id: string; route?: CircuitRoute}
    | undefined;
  if (!edge) throw Error("도선을 찾을 수 없습니다.");
  const route = {...edge.route, [key]: value} as CircuitRoute;
  const wire = mark.wires?.findIndex((w) => w.id === id) ?? -1;
  if (mark.wires && wire >= 0) {
    mark.wires[wire] = {...mark.wires[wire], route};
    return;
  }
  const part = mark.components.findIndex((c) => c.id === id);
  mark.components[part] = {...mark.components[part], route} as CircuitMark["components"][number];
}

/** Split one leg at a fraction and return the node that now joins both pieces. */
function nodeAt(
  draft: CircuitMark & {wires: CircuitWire[]},
  used: Set<string>,
  c: Conductor,
  segment: number,
  at: number
) {
  const id = nextId(used, "n");
  draft.nodes.push({id, ...pointAt(c, segment, at)});
  split(draft, used, c, {wire: c.edge.id, segment, start: at, end: at}, id);
  return id;
}

/** The wire that begins at a node just created by a split. */
function wireFrom(draft: CircuitMark, node: string) {
  const wire = draft.wires?.find((w) => w.from === node);
  if (!wire) throw Error("도선 구간을 나우지 못했습니다.");
  return wire.id;
}

function nextId(used: Set<string>, prefix: string) {
  let i = 1;
  while (used.has(prefix + i)) i++;
  const id = prefix + i;
  used.add(id);
  return id;
}

export function insertPart(mark: CircuitMark, hit: WireHit, part: CircuitInline): CircuitMark {
  const c = conductors(mark).find((edge) => edge.edge.id === hit.wire);
  const span = componentSpan(part);
  const space = available(c, hit);
  if (!c || !Number.isFinite(span) || span <= 0 || !space || span > space + epsilon) {
    throw Error("소자를 놓을 공간이 부족합니다. 꺾임이나 다른 소자에서 더 떨어진 곳을 선택하세요.");
  }
  const used = ids(mark);
  if (!part.id.trim() || used.has(part.id)) throw Error("중복되지 않는 소자 ID를 입력하세요.");
  used.add(part.id);
  let wire = c.edge.id;
  const result = {...mark, components: [...mark.components]};
  if ("kind" in c.edge) {
    // Keep the original component ID, orientation, labels and lead width.
    const {from, to, route, ...device} = c.edge;
    const body = c.bodies[0];
    const length = distance(c.points[body.segment], c.points[body.segment + 1]);
    if (length * Math.min(body.at, 1 - body.at) + epsilon < body.radius)
      throw Error("기존 소자가 도선 구간을 벗어납니다. 길이나 위치를 먼저 조정하세요.");
    wire = nextId(used, "w");
    const host: CircuitWire = {id: wire, from, to};
    if (route) host.route = route;
    if (device.strokeWidth !== undefined) host.strokeWidth = device.strokeWidth;
    result.wires = [...(mark.wires ?? []), host];
    result.components[mark.components.indexOf(c.edge)] = {...device, wire};
  }
  result.components.push({...part, wire, placement: {segment: hit.segment, at: hit.at}});
  return result;
}

// Keep via IDs and parametric bends where possible. Splitting a three-leg
// detour on its middle leg produces two opposite right-angle routes.
function subroute(route: CircuitRoute | undefined, first: number, count: number): CircuitRoute | undefined {
  if (!route || count <= 1) return;
  if ("via" in route) return {via: route.via.slice(first, first + count - 1)};
  if ("mode" in route || count === 3) return route;
  const horizontal = "viaX" in route === (first === 0);
  return {mode: horizontal ? "horizontalFirst" : "verticalFirst"};
}

function referencedNodes(mark: CircuitMark, includeBends: boolean) {
  const refs = new Set<string>();
  for (const c of [...(mark.wires ?? []), ...mark.components]) {
    if ("from" in c) {
      refs.add(c.from);
      refs.add(c.to);
    }
    if (includeBends && "route" in c && c.route && "via" in c.route) for (const point of c.route.via) refs.add(point);
    if ("ports" in c) for (const pin of Object.values(c.ports)) refs.add(pin);
    if ("tap" in c && c.tap) refs.add(c.tap);
    if ("terminal" in c) refs.add(c.terminal);
  }
  return refs;
}

/** Only the original endpoints can be orphaned. Leave independent anchors alone. */
export function withoutOrphanEndpoints(mark: CircuitMark, original: CircuitWire) {
  const keep = referencedNodes(mark, true);
  return mark.nodes.filter((n) => (n.id !== original.from && n.id !== original.to) || keep.has(n.id));
}

/** A branch splits at a shared node. A deletion leaves separate free ends.
 * Changes are confined to the draft arrays. */
function split(
  mark: CircuitMark & {wires: CircuitWire[]},
  used: Set<string>,
  c: Conductor,
  {segment, start, end}: WireRange,
  junction?: string
) {
  const {edge, points} = c;
  const length = legLength(c, segment);
  const atStart = start * length <= epsilon,
    atEnd = (1 - end) * length <= epsilon;
  const leftCount = segment + (atStart ? 0 : 1);
  const rightFirst = segment + (atEnd ? 1 : 0);
  // A detour can have coincident bends. Never keep an all-zero stub.
  const hasLeft = !atStart || points.slice(0, segment).some((p) => distance(p, points[segment]) > epsilon);
  const hasRight = !atEnd || points.slice(segment + 2).some((p) => distance(p, points[segment + 1]) > epsilon);
  const via = edge.route && "via" in edge.route ? edge.route.via : undefined;
  const terminals = via && !junction ? referencedNodes(mark, false) : undefined;
  function endpoint(at: number, bend: boolean, vertex: number) {
    if (junction) return junction;
    // An explicit waypoint is geometry only. Reuse it unless that would
    // silently connect a crossing to an unrelated electrical terminal.
    const id = bend && via?.[vertex - 1];
    if (id && terminals && !terminals.has(id)) {
      terminals.add(id);
      return id;
    }
    const fresh = nextId(used, "n");
    mark.nodes.push({id: fresh, ...pointAt(c, segment, at)});
    return fresh;
  }
  function piece(id: string, from: string, to: string, first: number, count: number) {
    const wire: CircuitWire = {id, from, to};
    const route = subroute(edge.route, first, count);
    if (route) wire.route = route;
    if (edge.strokeWidth !== undefined) wire.strokeWidth = edge.strokeWidth;
    return wire;
  }
  const left = hasLeft ? piece(edge.id, edge.from, endpoint(start, atStart, segment), 0, leftCount) : undefined;
  const right = hasRight
    ? piece(
        left ? nextId(used, "w") : edge.id,
        endpoint(end, atEnd, segment + 1),
        edge.to,
        rightFirst,
        points.length - 1 - rightFirst
      )
    : undefined;
  const wires = mark.wires;
  if (!("kind" in edge)) wires.splice(wires.indexOf(edge), 1, ...[left, right].filter((w) => w !== undefined));
  for (const body of c.bodies) {
    const {part} = body;
    const before = body.segment < segment || (body.segment === segment && body.at < start);
    const host = before ? left : right;
    if (!host) throw Error("소자가 있는 구간은 삭제할 수 없습니다.");
    const placement = {
      segment: body.segment - (before ? 0 : rightFirst),
      at: body.segment !== segment ? body.at : before ? body.at / start : (body.at - end) / (1 - end)
    };
    const i = mark.components.indexOf(part);
    if ("wire" in part) {
      mark.components[i] = {...part, wire: host.id, placement};
    } else {
      // The original standalone device owns its surviving portion of the route.
      const {route: _route, ...device} = part;
      mark.components[i] = {...device, ...host, id: part.id, placement};
      if (left && right) wires.push(before ? right : {...left, id: right.id});
    }
  }
}

/** Remove only the chosen visible subinterval, leaving every device in place. */
export function removeWireRange(mark: CircuitMark, range: WireRange): CircuitMark {
  const c = checkedRange(mark, range);
  const draft = {...mark, nodes: [...mark.nodes], wires: [...(mark.wires ?? [])], components: [...mark.components]};
  split(draft, ids(mark), c, range);
  draft.nodes = withoutOrphanEndpoints(draft, c.edge);
  if (!mark.wires && !draft.wires.length) {
    const {wires, ...result} = draft;
    return result;
  }
  return draft;
}

function overlaps(a: CircuitPoint, b: CircuitPoint, points: CircuitPoint[]) {
  const length = distance(a, b),
    dx = (b.x - a.x) / length,
    dy = (b.y - a.y) / length;
  const along = (p: CircuitPoint) => dx * (p.x - a.x) + dy * (p.y - a.y);
  const onLine = (p: CircuitPoint) => Math.abs(dy * (p.x - a.x) - dx * (p.y - a.y)) <= epsilon;
  return points.some((p, i) => {
    if (i === 0 || !onLine(p) || !onLine(points[i - 1])) return false;
    const s = along(points[i - 1]),
      t = along(p);
    return Math.min(length, Math.max(s, t)) - Math.max(0, Math.min(s, t)) > epsilon;
  });
}

export function connectWire(mark: CircuitMark, start: CircuitPoint, end: CircuitPoint): CircuitMark {
  if (!finite(start) || !finite(end) || distance(start, end) <= epsilon) throw Error("서로 다른 두 지점을 선택하세요.");
  let edges = conductors(mark);
  if (edges.some((c) => overlaps(start, end, c.points))) throw Error("기존 도선과 겹치는 구간이 있습니다.");
  const used = ids(mark);
  const draft = {...mark, nodes: [...mark.nodes], wires: [...(mark.wires ?? [])], components: [...mark.components]};
  function endpoint(point: CircuitPoint) {
    const node = draft.nodes.find((n) => distance(n, point) <= epsilon);
    if (node && edges.some((c) => c.edge.from === node.id || c.edge.to === node.id)) return node.id;
    const hit = nearest(edges, point, epsilon);
    if (!hit && !node && nearest(edges, point, epsilon, true))
      throw Error("소자 본체에는 도선을 연결할 수 없습니다. 양쪽 도선을 선택하세요.");
    const id = node?.id ?? nextId(used, "n");
    if (!node) draft.nodes.push({id, x: point.x, y: point.y});
    if (hit) {
      split(
        draft,
        used,
        edges.find((c) => c.edge.id === hit.wire)!,
        {wire: hit.wire, segment: hit.segment, start: hit.at, end: hit.at},
        id
      );
      // Both ends of a new branch can land on the same multi-leg wire.
      edges = conductors(draft);
    }
    return id;
  }
  const from = endpoint(start),
    to = endpoint(end);
  if (from === to) throw Error("서로 다른 두 지점을 선택하세요.");
  draft.wires.push({id: nextId(used, "w"), from, to});
  return draft;
}

/** Unit normal of the leg under the pointer, for perpendicular dragging. */
export function segmentNormal(mark: CircuitMark, hit: {wire: string; segment: number}) {
  const c = conductors(mark).find((edge) => edge.edge.id === hit.wire);
  const length = c && legLength(c, hit.segment);
  if (!c || !length) return;
  const a = c.points[hit.segment],
    b = c.points[hit.segment + 1];
  return {x: -(b.y - a.y) / length, y: (b.x - a.x) / length};
}

const conductorOf = (mark: CircuitMark, id: string) =>
  conductors(mark).find((edge) => edge.edge.id === id);

// A whole leg slides by moving the line it belongs to. Nodes keep their shared
// identity, so every wire and device that meets the line stretches with it.
function slideLeg(mark: CircuitMark, c: Conductor, segment: number, ox: number, oy: number) {
  const draft = copy(mark);
  const count = c.points.length;
  const seeds = [vertexNode(c.edge, count, segment), vertexNode(c.edge, count, segment + 1)].filter(
    (id): id is string => !!id
  );
  if (seeds.length) {
    const index = new Map(draft.nodes.map((n, i) => [n.id, i]));
    for (const id of railNodes(mark, seeds, c.points[segment], c.points[segment + 1])) {
      const i = index.get(id);
      if (i === undefined) continue;
      const n = draft.nodes[i];
      draft.nodes[i] = {...n, x: tidy(n.x + ox), y: tidy(n.y + oy)};
    }
    return draft;
  }
  // A detour leg between two bends is stored as a route parameter.
  const route = c.edge.route;
  const key = route && "viaX" in route ? "viaX" : route && "viaY" in route ? "viaY" : undefined;
  const value = key && routeValue(mark, c.edge.id, key);
  if (!key || value === undefined) throw Error("이 도선 구간은 수직으로 이동할 수 없습니다.");
  setRoute(draft, c.edge.id, key, tidy(value + (key === "viaX" ? ox : oy)));
  return draft;
}

// Part of one leg slides on its own. Both ends stay on the original line and
// short jogs tie them back to the wire that was left in place.
function jogLeg(mark: CircuitMark, c: Conductor, range: WireRange, ox: number, oy: number) {
  const {segment, start, end} = range;
  const length = legLength(c, segment);
  const count = c.points.length;
  if (!mark.wires || !length) throw Error("이 도선 구간은 나누어 이동할 수 없습니다.");
  const atStart = start * length <= epsilon,
    atEnd = (1 - end) * length <= epsilon;
  const draft = copy(mark) as CircuitMark & {wires: CircuitWire[]};
  const used = ids(mark);
  // Split the far boundary first so the near part keeps the original wire ID.
  let edge = conductorOf(draft, c.edge.id);
  if (!edge) throw Error("도선 구간을 나누지 못했습니다.");
  let last = atEnd ? vertexNode(c.edge, count, segment + 1) : undefined;
  if (!last) {
    last = nodeAt(draft, used, edge, segment, end);
    edge = conductorOf(draft, c.edge.id)!;
  }
  let first = atStart ? vertexNode(c.edge, count, segment) : undefined;
  // The remaining piece spans only the first part of the leg.
  if (!first) first = nodeAt(draft, used, edge, segment, atEnd ? start : start / end);
  if (first === last) throw Error("이동할 구간이 너무 짧습니다.");
  const id = atStart ? c.edge.id : wireFrom(draft, first);
  const wire = draft.wires.find((w) => w.id === id);
  const from = draft.nodes.find((n) => n.id === first),
    to = draft.nodes.find((n) => n.id === last);
  if (!wire || !from || !to) throw Error("도선 구간을 나누지 못했습니다.");
  const bend = (p: CircuitPoint) => ({id: nextId(used, "n"), x: tidy(p.x + ox), y: tidy(p.y + oy)});
  const left = bend(from),
    right = bend(to);
  draft.nodes.push(left, right);
  wire.route = {via: [left.id, right.id]};
  return draft;
}

/**
 * Move a straight span perpendicular to itself. The span is translated only
 * across its own direction; the caller's pointer delta is projected. A span
 * that was narrowed by hand slides on its own (`line: false`); otherwise the
 * whole line moves and every wire meeting it stretches.
 */
export function slideWireSegment(
  mark: CircuitMark,
  range: WireRange,
  dx: number,
  dy: number,
  {line = false}: {line?: boolean} = {}
): CircuitMark {
  const c = conductorOf(mark, range.wire);
  const length = c && legLength(c, range.segment);
  if (!c || !length) throw Error("이동할 도선 구간을 찾을 수 없습니다.");
  const a = c.points[range.segment],
    b = c.points[range.segment + 1];
  const ux = (b.x - a.x) / length,
    uy = (b.y - a.y) / length;
  const shift = dx * -uy + dy * ux;
  if (!Number.isFinite(shift) || Math.abs(shift) < 1e-4) return mark;
  const ox = -uy * shift,
    oy = ux * shift;
  // A device owns its whole lead route, so the visible part beside it slides
  // with the line instead of being cut into a jog.
  const whole = line || (range.start * length <= epsilon && (1 - range.end) * length <= epsilon);
  if (whole || "kind" in c.edge) return slideLeg(mark, c, range.segment, ox, oy);
  return jogLeg(mark, c, range, ox, oy);
}
