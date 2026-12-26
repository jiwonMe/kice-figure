import { t as tr } from "../i18n/index.js";
import {degrees} from "../earth/orbit-geometry.js";
import {directionOf} from "../graphics/diagram-vector.js";
import {flowLayout, circularLink, sideAxis, sideSign, flowSides, type FlowFrame} from "./flow-geometry.js";
import type {FlowDiagramMark, FlowLink, FlowNode, FlowShape, FlowSide} from "./flow-types.js";
import {distance} from "../graphics/routed-path.js";
import {nextId} from "../science-edit.js";
import {address, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {labelBox} from "../graphics/diagram-label.js";

export function flowPart(m: FlowDiagramMark, key: string) {
  if (key === "diagram") return {kind: key, i: 0, j: 0} as const;
  if (key === "ring" && m.ring) return {kind: key, i: 0, j: 0} as const;
  const i = m.nodes.findIndex((q) => key === "nodes:" + q.id);
  if (i >= 0) return {kind: "nodes", i, j: 0} as const;
  const match = /^branch:(\d+):(\d+)$/.exec(key);
  if (match && m.links?.[+match[1]]?.branches?.[+match[2]])
    return {kind: "branch", i: +match[1], j: +match[2]} as const;
  const j = m.links?.findIndex((e) => key === "links:" + e.id) ?? -1;
  if (j >= 0) return {kind: "links", i: j, j: 0} as const;
}
export function removeFlowPart(m: FlowDiagramMark, key: string) {
  const q = flowPart(m, key);
  if (!q || q.kind === "diagram") return m;
  if (q.kind === "ring") return releaseRing(m);
  if (q.kind === "branch") {
    const next = structuredClone(m);
    next.links![q.i].branches!.splice(q.j, 1);
    return next;
  }
  if (q.kind === "links") return {...m, links: m.links!.filter((_, j) => j !== q.i)};
  if (q.kind !== "nodes" || m.nodes.length === 1) return m;
  const n = m.nodes[q.i],
    frame = flowLayout(m).frames[q.i];
  // A deleted group releases its contents without moving them.
  const nodes = m.nodes
    .filter((t) => t !== n)
    .map((t) => {
      if (t.parent !== n.id) return t;
      const next = {...t, x: t.x + (n.parent ? n.x : frame.x), y: t.y + (n.parent ? n.y : frame.y)};
      if (n.parent) next.parent = n.parent;
      else delete next.parent;
      return next;
    });
  const links = m.links
    ?.filter((l) => l.from !== n.id && l.to !== n.id)
    .map((e) => (e.branches ? {...e, branches: e.branches.filter((b) => b.target !== n.id)} : e));
  return {...m, nodes, ...(links && {links})};
}
export function parentChoices(m: FlowDiagramMark, id: string) {
  const byId = new Map(m.nodes.map((q) => [q.id, q]));
  return m.nodes.filter((n) => {
    for (let q: FlowNode | undefined = n; q; q = q.parent ? byId.get(q.parent) : undefined)
      if (q.id === id) return false;
    return true;
  });
}
export function reparentFlow(m: FlowDiagramMark, i: number, parent?: string) {
  if (m.nodes[i].angle != null) m = releaseRing(m, i);
  const {frames, byId} = flowLayout(m),
    old = frames[i];
  const origin = parent ? byId.get(parent) : undefined;
  if (parent && !parentChoices(m, old.n.id).some((t) => t.id === parent)) return m;
  const n = {...old.n, x: old.x - (origin?.x ?? 0), y: old.y - (origin?.y ?? 0)};
  if (parent) n.parent = parent;
  else delete n.parent;
  const nodes = m.nodes.slice();
  nodes[i] = n;
  return {...m, nodes};
}
export function fitFlowNode(n: FlowNode, fs: number) {
  if (!n.label?.text) return n;
  const {width, height} = labelBox(n.label, {x: 0, y: 0}, fs);
  const w = width + 2 * Math.abs(n.label.dx ?? 0),
    h = height + 2 * Math.abs(n.label.dy ?? 0);
  const factor = n.shape === "diamond" ? 1.76 : n.shape === "ellipse" ? 1.34 : 1;
  const xPad = n.shape === "pill" ? h * 0.91 : fs * 0.94;
  return {
    ...n,
    width: Math.ceil((w + xPad) * factor),
    height: Math.ceil(((h + fs * 0.44) * factor) / (n.shape === "document" ? 1 - 2 * (n.waveDepth ?? 0.145) : 1)),
  };
}

export function appendFlowLink(
  m: FlowDiagramMark,
  from: string,
  to: string,
  exit?: FlowSide,
  entry?: FlowSide,
  elbow = false,
) {
  const id = nextId(m.links ?? [], "E");
  const link: FlowLink = {id, from, to};
  if (exit) link.exit = exit;
  if (entry) link.entry = entry;
  if (elbow) link.route = sideAxis(exit ?? "right") === "x" ? "xFirst" : "yFirst";
  return {key: "links:" + id, next: {...m, links: [...(m.links ?? []), link]}};
}
export function reconnectFlow(m: FlowDiagramMark, i: number, end: "from" | "to", id: string, side?: FlowSide) {
  const links = m.links!.slice(),
    a = links[i];
  if (a[end === "from" ? "to" : "from"] === id || !m.nodes.some((n) => n.id === id)) return m;
  const pin = end === "from" ? "exit" : "entry",
    offset = end === "from" ? "exitOffset" : "entryOffset";
  const link = {...a, [end]: id};
  if (circularLink(link.route) && (side || m.nodes.find((n) => n.id === id)?.angle == null)) link.route = "straight";
  delete link[offset];
  if (side) link[pin] = side;
  else delete link[pin];
  links[i] = link;
  return {...m, links};
}

export function addFlowNode(
  m: FlowDiagramMark,
  shape: FlowShape | "copy",
  index?: number,
  direction: FlowSide = "right",
) {
  const {fs, frames} = flowLayout(m);
  const ref = frames[index ?? m.nodes.length - 1],
    src = ref.n;
  const id = nextId(m.nodes, "N"),
    other = shape === "diamond",
    circle = shape === "ellipse";
  const q: FlowNode =
    shape === "copy"
      ? {...structuredClone(src), id}
      : {
          id,
          x: src.x,
          y: src.y,
          shape,
          width: fs * (other ? 7 : circle ? 2.6 : 4.25),
          height: fs * (other ? 3.6 : circle ? 2.6 : 1.86),
          label: {text: other ? "조건?" : id},
        };
  if (shape === "document") {
    q.width = fs * 6;
    q.height = fs * 2.6;
    q.label = {text: "결론"};
  }
  if (shape === "sperm") {
    q.width = fs * 0.42;
    q.height = fs * 0.72;
    q.strokeWidth = fs * 0.048;
    delete q.label;
  }
  if (src.parent) q.parent = src.parent;
  if (src.angle != null) {
    delete q.angle;
    q.x = ref.x;
    q.y = ref.y;
  }
  const key = sideAxis(direction),
    size = key === "x" ? "width" : "height";
  q[key] += sideSign(direction) * ((src[size] + q[size]) / 2 + fs * 2);
  const nodes = [...m.nodes, q];
  const next =
    shape !== "copy" && index !== undefined ? appendFlowLink({...m, nodes}, src.id, q.id).next : {...m, nodes};
  return {key: "nodes:" + id, next};
}

export function flowTarget(frames: FlowFrame[], p: Point, exclude: string, z: number) {
  const candidates = frames
    .filter((t) => t.n.id !== exclude)
    .map((t) => {
      const ports = flowSides.map((side) => ({side, d: distance(p, t.port(side)) * z}));
      const {d, side} = ports.sort((a, b) => a.d - b.d)[0];
      return {frame: t, dist: d, area: t.w * t.h, side: d < 12 ? side : undefined, inside: t.contains(p)};
    })
    .filter((q) => q.inside || q.dist < 12);
  // The innermost hit wins. It remains possible to connect to the outer
  // frame by aiming at one of its four attachment points.
  return candidates.sort((a, b) => Number(!a.side) - Number(!b.side) || a.area - b.area || a.dist - b.dist)[0];
}
export function flowBend(a: Point, b: Point, x: number, y: number) {
  const length = distance(a, b);
  return length ? ((a.y - b.y) * x + (b.x - a.x) * y) / length : y;
}

export function flowSheets(m: FlowDiagramMark, path: Path) {
  const nodes: Sheet = {
    headers: ["ID", "이름", "X", "Y", "너비", "높이"],
    rows: m.nodes.map((q) => [
      {value: q.id, locked: true},
      {value: q.label?.text ?? ""},
      {value: q.x},
      {value: q.y},
      {value: q.width},
      {value: q.height},
    ]),
    write({row, col}, matrix) {
      const next = structuredClone(m.nodes);
      matrix.forEach((line, j) =>
        line.forEach((raw, i) => {
          const x = col + i,
            y = row + j,
            n = next[y],
            where = address(y, x);
          if (!n || x > 5) throw Error(tr('{0} 도형을 먼저 추가하세요.', where));
          if (x === 0) {
            if (raw !== n.id) throw Error(tr('{0} ID는 변경할 수 없습니다.', where));
          } else if (x === 1) {
            if (raw) n.label = {...n.label, text: raw};
            else delete n.label;
          } else {
            if (!raw.trim() || !Number.isFinite(+raw) || (x > 3 && +raw <= 0))
              throw Error(tr('{0} 올바른 위치 또는 크기를 입력하세요.', where));
            n[(["x", "y", "width", "height"] as const)[x - 2]] = +raw;
          }
        }),
      );
      return [[[...path, "nodes"], next]];
    },
  };
  const links: Sheet = {
    headers: ["ID", "출발", "도착", "표기"],
    rows: (m.links ?? []).map((e) => [
      {value: e.id, locked: true},
      {value: e.from},
      {value: e.to},
      {value: e.label?.text ?? ""},
    ]),
    write({row, col}, matrix) {
      const next = structuredClone(m.links ?? []);
      matrix.forEach((line, j) =>
        line.forEach((raw, i) => {
          const x = col + i,
            y = row + j,
            e = next[y],
            where = address(y, x);
          if (!e || x > 3) throw Error(tr('{0} 연결선을 먼저 추가하세요.', where));
          if (x === 0) {
            if (e.id !== raw) throw Error(tr('{0} ID는 변경할 수 없습니다.', where));
          } else if (x === 3) {
            if (raw) e.label = {...e.label, text: raw};
            else delete e.label;
          } else {
            if (!m.nodes.some((q) => q.id === raw)) throw Error(tr('{0} 도형 ID를 입력하세요.', where));
            e[x === 1 ? "from" : "to"] = raw;
          }
        }),
      );
      flowLayout({...m, links: next});
      return [[[...path, "links"], next]];
    },
  };
  return {nodes, links};
}
export function makeFlow(x: number, y: number, k = 1): FlowDiagramMark {
  const node = (
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    shape: FlowShape = "box",
  ): FlowNode => ({id, x: x * k, y: y * k, width: w * k, height: h * k, shape, label: {text}});
  return {
    type: "flowDiagram",
    x,
    y,
    fontSize: 19 * k,
    strokeWidth: 1.28 * k,
    headSize: 10 * k,
    nodes: [
      node("N1", 0, -97, 147, 36, "관찰 대상", "pill"),
      node("N2", 0, -3, 221, 86, "조건을\n만족하는가?", "diamond"),
      node("N3", -165, 84, 93, 38, "A"),
      node("N4", 165, 84, 93, 38, "B"),
    ],
    links: [
      {id: "E1", from: "N1", to: "N2", route: "yFirst"},
      {id: "E2", from: "N2", to: "N3", route: "xFirst", label: {segment: "first", text: "예"}},
      {id: "E3", from: "N2", to: "N4", route: "xFirst", label: {segment: "first", text: "아니요"}},
    ],
  };
}

/** Reverse endpoints while preserving the visible path, its text and junctions. */
export function reverseFlowLink(e: FlowLink, bend: number) {
  const {route} = e;
  const v: FlowLink = {...e, from: e.to, to: e.from};
  const pairs = [
    ["entry", "exit"],
    ["entryOffset", "exitOffset"],
    ["endGap", "startGap"],
  ] as const;
  for (const [a, b] of pairs) {
    delete v[a];
    delete v[b];
    if (e[b] != null) Object.assign(v, {[a]: e[b]});
    if (e[a] != null) Object.assign(v, {[b]: e[a]});
  }
  if (route === "pair") {
    v.swap = !e.swap;
    if (e.pairOffset) v.pairOffset = -e.pairOffset;
  }
  if (circularLink(route)) v.route = route === "clockwise" ? "counterclockwise" : "clockwise";
  if (route === "stepX" || route === "stepY") {
    v.route = route === "stepX" ? "stepY" : "stepX";
    if (e.secondBend === undefined) delete v.bend;
    else v.bend = e.secondBend;
    if (e.bend === undefined) delete v.secondBend;
    else v.secondBend = e.bend;
  }
  if (route === "arc") v.bend = -bend;
  if (route === "xFirst" || route === "yFirst") v.route = route === "xFirst" ? "yFirst" : "xFirst";
  for (const k of ["label", "caption"] as const)
    if (e[k]) {
      const a = {...e[k]};
      if (a.at != null) a.at = 1 - a.at;
      if (a.segment) a.segment = a.segment === "first" ? "last" : "first";
      v[k] = a;
    }
  if (v.headAt != null && v.headAt > 0 && v.headAt < 1) v.headAt = 1 - v.headAt;

  if (e.branches) v.branches = e.branches.map((b) => ({...b, at: 1 - b.at}));
  return v;
}

/** Leaving the ring keeps the current centres, and converts affected circular
 * connectors to ordinary editable arcs rather than dropping any links. */
export function releaseRing(m: FlowDiagramMark, index?: number) {
  if (!m.ring) return m;
  const {frames, edges} = flowLayout(m);
  const next = structuredClone(m),
    released = new Set<string>();
  for (const [i, q] of frames.entries()) {
    if (!q.polar || (index !== undefined && i !== index)) continue;
    next.nodes[i].x = q.x;
    next.nodes[i].y = q.y;
    delete next.nodes[i].angle;
    released.add(q.n.id);
  }
  for (const [i, q] of edges.entries())
    if (q.cycle && (released.has(q.edge.from) || released.has(q.edge.to))) {
      const e = next.links![i];
      e.route = "arc";
      e.bend = q.bend;
      delete e.entry;
      delete e.exit;
    }
  if (index === undefined) delete next.ring;
  return next;
}
export function attachToRing(m: FlowDiagramMark, i: number) {
  const {frames} = flowLayout(m),
    n = frames[i],
    ring = m.ring;
  if (!ring) return m;
  const next = structuredClone(m),
    item = next.nodes[i];
  delete item.parent;
  item.angle = degrees(directionOf(ring, n) - (ring.rotation ?? 0));
  item.x = 0;
  item.y = 0;
  return next;
}
export function arrangeFlowRing(m: FlowDiagramMark) {
  const {frames, fs} = flowLayout(m),
    roots = frames.filter((q) => !q.n.parent);
  if (roots.length < 2) return m;
  const mean = (key: "x" | "y") => roots.reduce((s, q) => s + q[key], 0) / roots.length;
  const radius = Math.max(
    fs * 4.3,
    (Math.max(...roots.map((q) => Math.hypot(q.w, q.h))) * 1.27) / Math.sin(Math.PI / roots.length),
  );
  const next = structuredClone(m);
  next.ring = {x: +mean("x").toFixed(2), y: +mean("y").toFixed(2), radius: +radius.toFixed(2)};
  const angles = new Map<string, number>();
  for (const [i, frame] of roots.entries()) {
    const n = next.nodes[frames.indexOf(frame)];
    n.angle = +degrees(90 - (360 * i) / roots.length).toFixed(4);
    n.x = n.y = 0;
    angles.set(n.id, n.angle);
  }
  for (const e of next.links ?? [])
    if (angles.has(e.from) && angles.has(e.to)) {
      e.route = degrees(angles.get(e.from)! - angles.get(e.to)!) <= 180 ? "clockwise" : "counterclockwise";
      delete e.entry;
      delete e.exit;
      delete e.entryOffset;
      delete e.exitOffset;
      delete e.bend;
    }
  return next;
}
export function makeFlowCycle(x: number, y: number, k = 1): FlowDiagramMark {
  const nodes: FlowNode[] = ["X", "Y", "Z"].map((id, i) => ({
    id,
    x: 0,
    y: 0,
    width: 66 * k,
    height: 31 * k,
    angle: 90 - i * 120,
    label: {text: id},
  }));
  return {
    type: "flowDiagram",
    x,
    y,
    ring: {x: 0, y: 0, radius: 94 * k},
    nodes,
    fontSize: 21 * k,
    strokeWidth: 1.62 * k,
    headSize: 11.65 * k,
    links: nodes.map((n, i) => ({id: "E" + (i + 1), from: n.id, to: nodes[(i + 1) % 3].id, route: "clockwise"})),
  };
}

/** Attach both daughter cells to the parent so a drag translates the whole branch. */
export function forkFlowNode(m: FlowDiagramMark, i: number, span?: number, drop?: number) {
  const next = structuredClone(m),
    n = next.nodes[i],
    {fs} = flowLayout(m);
  const diameter = Math.min(n.width, n.height) * 0.75;
  for (const sign of [-1, 1]) {
    const id = nextId(next.nodes, "N");
    const gap = Math.max(diameter * 0.8, fs * 1.35);
    next.nodes.push({
      id,
      shape: "ellipse",
      parent: n.id,
      x: sign * (span ?? gap),
      y: drop ?? Math.max(fs * 2.4, n.height * 1.8),
      width: diameter,
      height: diameter,
    });
    const links = (next.links ??= []);
    links.push({
      id: nextId(links, "E"),
      from: n.id,
      to: id,
      startGap: fs * 0.15,
      endGap: fs * 0.15,
      strokeWidth: fs * 0.043,
    });
  }
  return next;
}
export function makeDivision(x: number, y: number, k = 1) {
  const m: FlowDiagramMark = {
    type: "flowDiagram",
    x,
    y: y - 76 * k,
    fontSize: 21 * k,
    headSize: 10 * k,
    strokeWidth: 1.47 * k,
    nodes: [
      {
        id: "N1",
        shape: "ellipse",
        width: 47 * k,
        height: 47 * k,
        x: 0,
        y: 0,
        caption: {text: "Ⅰ", dx: -51 * k, dy: 0, leader: true},
      },
    ],
  };
  const two = forkFlowNode(m, 0, 70 * k, 79 * k);
  const four = forkFlowNode(forkFlowNode(two, 1, 35 * k, 69 * k), 2, 35 * k, 69 * k);
  four.nodes[2].caption = {text: "Ⅱ", dx: 47 * k, dy: 0, leader: true};
  return four;
}
