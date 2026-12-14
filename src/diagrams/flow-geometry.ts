import {documentShape} from "./document-shape.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import type {FlowDiagramMark, FlowNode, FlowSide, FlowLink, FlowCaption, FlowBranch, FlowRing} from "./flow-types.js";
import {degrees, rad} from "../earth/orbit-geometry.js";
import {between, directionOf, offsetPoint} from "../graphics/diagram-vector.js";
import {arcRoute, elbowRoute, waveRoute, distance, leaveShape, visibleRoute} from "../graphics/routed-path.js";
import {ellipse, ellipsePath, polygon, polyline, xy} from "../graphics/projected.js";

export const flowSides: FlowSide[] = ["left", "top", "right", "bottom"];
export const sideAxis = (side: FlowSide) => (side === "top" || side === "bottom" ? "y" : "x");
export const sideSign = (side: FlowSide) => (side === "top" || side === "left" ? -1 : 1);

function rounded(x: number, y: number, w: number, h: number, r: number) {
  const a = x - w / 2,
    b = x + w / 2,
    c = y - h / 2,
    d = y + h / 2;
  if (!r) return "M" + [a, c] + "H" + b + "V" + d + "H" + a + "Z";
  const corner = "A" + [r, r] + " 0 0 1 ";
  return (
    "M" +
    [a + r, c] +
    "H" +
    (b - r) +
    corner +
    [b, c + r] +
    "V" +
    (d - r) +
    corner +
    [b - r, d] +
    "H" +
    (a + r) +
    corner +
    [a, d - r] +
    "V" +
    (c + r) +
    corner +
    [a + r, c] +
    "Z"
  );
}

function spermCell(n: FlowNode, x: number, y: number, w: number, h: number) {
  const tip = {x: x + (n.tail?.x ?? w * 2.84), y: y + (n.tail?.y ?? h * 3.31)};
  const path = ellipsePath((u, v) => ({x: x + w * (u + 0.34 * v), y: y + h * v}));
  const root = {x: x + w * 0.39, y: y + h * 0.91},
    dx = tip.x - root.x,
    dy = tip.y - root.y;
  const at = (a: number, b: number) => xy({x: root.x + dx * a, y: root.y + dy * b});
  const tail = "M" + xy(root) + "C" + [at(0.17, 0.69), at(0.98, 0.17), xy(tip)].join(" ");
  const neck = "M" + xy(root) + "C" + [at(0.07, 0.31), at(0.23, 0.32), at(0.44, 0.41)].join(" ");
  return {tip, root, path, tail, neck};
}
export function flowFrame(n: FlowNode, origin: Point = {x: 0, y: 0}, ring?: FlowRing) {
  const angle = n.angle === undefined ? undefined : n.angle + (ring?.rotation ?? 0);
  if (angle !== undefined && (!ring || n.parent))
    throw Error("flowDiagram requires a ring for polar coordinates and a single origin per node");
  const polar = ring && angle !== undefined ? {...offsetPoint(ring, angle, ring.radius), angle, ring} : undefined;
  if (polar) origin = polar;
  const {width, height, shape = "box"} = n,
    x = n.x + origin.x,
    y = n.y + origin.y,
    w = width / 2,
    h = height / 2;
  const r = Math.min(w, h, shape === "pill" ? Infinity : (n.corner ?? 0));
  const cell = shape === "sperm" ? spermCell(n, x, y, w, h) : undefined;
  const paper = shape === "document" ? documentShape(x, y, width, height, n.waveDepth) : undefined;
  const labelY = paper ? -paper.amplitude : 0;
  const d = paper
    ? paper.d
    : cell
      ? cell.path + cell.tail
      : shape === "diamond"
        ? polygon({x: x - w, y}, {x, y: y - h}, {x: x + w, y}, {x, y: y + h})
        : shape === "ellipse"
          ? ellipse({x, y}, w, h)
          : rounded(x, y, width, height, r);
  function extent(rx: number, ry: number, t: number) {
    const q = Math.min(Math.abs(t), ry);
    if (shape === "ellipse" || shape === "sperm") return rx * Math.sqrt(Math.max(0, 1 - (q / ry) ** 2));
    if (shape === "diamond") return rx * (1 - q / ry);
    const excess = Math.max(0, q - ry + r);
    return rx - r + Math.sqrt(Math.max(0, r * r - excess * excess));
  }
  const contains = (p: Point) =>
    paper
      ? Math.abs(p.x - x) <= w + 1e-8 && p.y >= y - h && p.y <= paper.bottom(p.x) + 1e-8
      : Math.abs(p.y - y) <= h && Math.abs(p.x - x) <= extent(w, h, p.y - y) + 1e-8;
  const port = (side?: FlowSide, offset = 0) => {
    if (!side) return {x, y};
    const horizontal = sideAxis(side) === "x",
      limit = horizontal ? h : w;
    const t = Math.max(-limit, Math.min(limit, offset)),
      sign = sideSign(side);
    if (paper) {
      if (horizontal) return {x: x + sign * w, y: Math.min(paper.base, y + t)};
      return {x: x + t, y: sign > 0 ? paper.bottom(x + t) : y - h};
    }
    return horizontal ? {x: x + sign * extent(w, h, t), y: y + t} : {x: x + t, y: y + sign * extent(h, w, t)};
  };
  return {n, x, y, w, h, shape, r, d, cell, paper, labelY, contains, port, polar};
}
export type FlowFrame = ReturnType<typeof flowFrame>;
export function circularLink(route?: string) {
  return route === "clockwise" || route === "counterclockwise";
}
export function cyclePath(from: FlowFrame, to: FlowFrame, clockwise: boolean, scale = 1) {
  const a = from.polar,
    b = to.polar;
  if (!a || !b) throw Error("A circular link needs two nodes on the flow diagram ring");
  const sign = clockwise ? -1 : 1;
  const sweep = degrees(sign * (b.angle - a.angle));
  const r = a.ring.radius * scale;
  return {
    a: offsetPoint(a.ring, a.angle, r),
    b: offsetPoint(b.ring, b.angle, r),
    bend: sign * r * (1 - Math.cos((sweep * rad) / 2)),
  };
}
function pairedArrows(e: FlowLink, start: Point, end: Point, headSize: number) {
  const separation = e.separation ?? headSize,
    angle = directionOf(start, end);
  const normal = {x: Math.sin(angle * rad), y: Math.cos(angle * rad)};
  const at = (p: Point, offset: number) => ({x: p.x + offset * normal.x, y: p.y + offset * normal.y});
  const half = separation / 2;
  const arrows = [-1, 1].map((sign) => {
    const forward = e.swap ? sign === -1 : sign === 1;
    const a = at(forward ? start : end, sign * half),
      b = at(forward ? end : start, sign * half);
    return {a, b, mid: between(a, b), sign};
  });
  const margin = e.frame?.margin ?? 0,
    h = half + (e.frame?.padding ?? 0);
  const left = offsetPoint(start, angle, -margin),
    right = offsetPoint(end, angle, margin);
  const frame = e.frame ? polygon(at(left, -h), at(right, -h), at(right, h), at(left, h)) : undefined;
  const d = arrows.map((q) => polyline(q.a, q.b)).join("") + (frame ?? "");
  return {arrows, angle, normal, at, separation, half, h, frame, d};
}
export function flowRoute(edge: FlowLink, from: FlowFrame, to: FlowFrame, defaultHead: number) {
  const {route = "straight", exit, entry, exitOffset, entryOffset} = edge;
  const cycle = circularLink(route) ? cyclePath(from, to, route === "clockwise", edge.radiusScale) : undefined;
  let a = cycle?.a ?? from.port(exit, exitOffset),
    b = cycle?.b ?? to.port(entry, entryOffset);
  if (route === "pair" && edge.pairOffset) {
    const normal = directionOf(a, b) - 90;
    a = offsetPoint(a, normal, edge.pairOffset);
    b = offsetPoint(b, normal, edge.pairOffset);
  }
  const mid = between(a, b),
    len = distance(a, b);
  const bend = cycle?.bend ?? edge.bend ?? (route === "arc" ? len * 0.25 : route === "wave" ? defaultHead * 0.25 : 0);
  const stepX = route === "stepX",
    stepY = route === "stepY";
  const x = mid.x + (stepY ? (edge.secondBend ?? 0) : bend),
    y = mid.y + (stepX ? (edge.secondBend ?? 0) : bend);
  let raw =
    cycle || route === "arc"
      ? arcRoute(a, b, bend)
      : elbowRoute(
          stepX
            ? [a, {x, y: a.y}, {x, y}, {x: b.x, y}, b]
            : stepY
              ? [a, {x: a.x, y}, {x, y}, {x, y: b.y}, b]
              : route === "xFirst"
                ? [a, {x: b.x, y: a.y}, b]
                : route === "yFirst"
                  ? [a, {x: a.x, y: b.y}, b]
                  : route === "viaX"
                    ? [a, {x, y: a.y}, {x, y: b.y}, b]
                    : route === "viaY"
                      ? [a, {x: a.x, y}, {x: b.x, y}, b]
                      : [a, b],
          edge.rounding,
        );
  const first = exit && !cycle ? 0 : leaveShape(raw, from.contains);
  const last = raw.length - (entry && !cycle ? 0 : leaveShape(raw, to.contains, true));
  // Keep a pair legible when moving the people closer together.
  const maxGap = route === "pair" && edge.pairLabels ? Math.max(0, (last - first) * 0.28) : Infinity;
  const start = first + Math.min(maxGap, edge.startGap ?? 0);
  const end = last - Math.min(maxGap, edge.endGap ?? 0);
  let crop = visibleRoute(raw, start, end);
  const normal =
    route === "viaY" || stepY
      ? {x: 0, y: 1}
      : route === "viaX" || stepX
        ? {x: 1, y: 0}
        : len
          ? {x: (a.y - b.y) / len, y: (b.x - a.x) / len}
          : {x: 0, y: 1};
  let handle = stepX
    ? {x, y: (a.y + y) / 2}
    : stepY
      ? {x: (a.x + x) / 2, y}
      : route === "viaX"
        ? {x, y: mid.y}
        : route === "viaY"
          ? {x: mid.x, y}
          : route === "arc"
            ? raw.point(raw.length / 2)
            : crop.mid;
  const arrows = edge.arrow ?? "end";
  const headSize = edge.headSize ?? defaultHead;
  if (route === "wave") {
    const before = arrows === "start" || arrows === "both",
      after = arrows === "end" || arrows === "both";
    const wave = waveRoute(crop.a, crop.b, bend, edge.cycles ?? 2, before ? headSize : 0, after ? headSize : 0);
    raw = wave.route;
    handle = wave.crest;
    crop = visibleRoute(raw, 0, raw.length);
  }
  function arrow(t: number, sign: number) {
    const tip = crop.at(t),
      step = Math.min(0.25, crop.length / 5),
      d = crop.start + crop.length * t;
    const forward = (sign > 0 && d - step < crop.start) || (sign < 0 && d + step > crop.end);
    const sample = raw.point(d + (forward ? sign : -sign) * step);
    const size = Math.min(headSize, crop.length * (arrows === "both" ? 0.49 : 0.97));
    const angle = forward ? directionOf(tip, sample) : directionOf(sample, tip);
    const width = (size * (edge.headWidth ?? headSize * 0.68)) / headSize;
    return {tip, angle, size, width};
  }
  const hasStart = arrows === "start" || arrows === "both",
    hasEnd = arrows === "end" || arrows === "both";
  const rear = hasStart ? arrow(0, -1) : undefined,
    front = hasEnd ? arrow(edge.headAt ?? 1, 1) : undefined;
  const trim = edge.headShape === "triangle" ? 0.95 : 0.58;
  const lineStart = crop.start + (rear?.size ?? 0) * trim;
  const lineEnd = crop.end - (edge.headAt === undefined || edge.headAt === 1 ? (front?.size ?? 0) * trim : 0);
  const line = crop.length ? raw.path(lineStart, lineEnd) : "";
  const pair = route === "pair" && crop.length > 0 ? pairedArrows(edge, crop.a, crop.b, headSize) : undefined;
  const anchor = (q: FlowCaption) => {
    const c = crop.at(q.at ?? 0.5, q.segment);
    if (!pair || !q.leader) return c;
    const side = (q.dx ?? 0) * pair.normal.x + (q.dy ?? -1) * pair.normal.y;
    return pair.at(c, Math.sign(side) * pair.h);
  };
  function captionPosition(key: "label" | "caption", fs: number) {
    const t = edge[key] ?? {text: ""};
    if (!pair || !edge.pairLabels) return {origin: anchor(t), dx: 0, dy: fs * (key === "label" ? -0.72 : 0.72)};
    const side = (key === "label" ? 1 : -1) * (edge.swap ? -1 : 1);
    const at = crop.at(t.at ?? 0.5, t.segment);
    const offset = side * (edge.labelGap ?? (t.fontSize ?? fs) * 0.7);
    const origin = pair.at(at, side * pair.h);
    // An explicit leader starts on its own arrow. Ordinary offsets are
    // fine adjustments in page units, added after the link rotates.
    if (t.leader) return {origin, dx: offset * pair.normal.x, dy: offset * pair.normal.y};
    return {origin: pair.at(origin, offset), dx: 0, dy: 0};
  }
  const elbow = stepX ? {x: (x + b.x) / 2, y} : stepY ? {x, y: (y + b.y) / 2} : undefined;
  return {
    ...crop,
    pair,
    cycle,
    elbow,
    raw,
    from,
    to,
    edge,
    handle,
    normal,
    route,
    bend,
    anchor,
    captionPosition,
    headSize,
    front,
    rear,
    line,
  };
}
export type FlowLayoutLink = ReturnType<typeof flowRoute>;

export function branchRoute(
  parent: FlowLayoutLink,
  b: FlowBranch,
  fs: number,
  headSize: number,
  byId: Map<string, FlowFrame>,
) {
  const pos = parent.at(b.at);
  function point(x: number, y: number) {
    return flowFrame({id: "", x, y, width: 0, height: 0, shape: "text"});
  }
  const q = b.target ? byId.get(b.target) : point(pos.x + (b.dx ?? fs), pos.y + (b.dy ?? -fs));
  if (!q) throw Error("flowDiagram branch references an unknown node: " + b.target);
  const branch: FlowLink = {
    id: "",
    from: "",
    to: q.n.id,
    exit: "right",
    entry: b.target ? undefined : "left",
    arrow: b.direction === "in" ? "start" : b.direction === "none" ? "none" : "end",
    endGap: b.gap,
    bend: b.bend,
    route: b.bend ? "arc" : "straight",
    label: b.label,
    strokeWidth: b.strokeWidth ?? parent.edge.strokeWidth,
    headSize: b.headSize ?? parent.headSize,
  };
  return flowRoute(branch, point(pos.x, pos.y), q, headSize);
}

export function flowLayout(mark: FlowDiagramMark) {
  const {nodes, links = [], fontSize: fs = 22, strokeWidth: sw = 1.32, headSize = fs * 0.59} = mark;
  const sources = new Map(nodes.map((n) => [n.id, n]));
  if (sources.size !== nodes.length) throw Error("flowDiagram node IDs must be unique");
  if (new Set(links.map((e) => e.id)).size !== links.length) throw Error("flowDiagram link IDs must be unique");
  const byId = new Map<string, FlowFrame>(),
    stack = new Set<string>(),
    groups = new Set<string>();
  function lookup(id: string): FlowFrame {
    const frame = byId.get(id);
    if (frame) return frame;
    const node = sources.get(id);
    if (!node) throw Error("flowDiagram references an unknown node: " + id);
    if (stack.has(id)) throw Error("flowDiagram cannot contain a parent cycle");
    stack.add(id);
    if (node.parent) groups.add(node.parent);
    const q = flowFrame(node, node.parent ? lookup(node.parent) : undefined, mark.ring);
    stack.delete(id);
    byId.set(id, q);
    return q;
  }
  const frames = nodes.map((n) => lookup(n.id));
  const edges = links.map((q) => {
    if (q.from === q.to) throw Error("flowDiagram needs distinct endpoints: " + q.id);
    const edge = flowRoute(q, lookup(q.from), lookup(q.to), headSize);
    const branches = (q.branches ?? []).map((spec) => ({spec, path: branchRoute(edge, spec, fs, headSize, byId)}));
    return {...edge, branches};
  });
  // Containers go underneath all links and their children, regardless of input order.
  const containers = Array.from(byId.values()).filter((q) => groups.has(q.n.id));
  const leaves = frames.filter((q) => !groups.has(q.n.id));
  return {frames, byId, edges, containers, leaves, fs, sw, headSize};
}
