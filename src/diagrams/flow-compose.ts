import { t as tr } from "../i18n/index.js";
import type {FlowShape, FlowDiagramMark, FlowNode, FlowSide} from "./flow-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {appendFlowLink, releaseRing} from "./flow-edit.js";
import {flowLayout, sideAxis, sideSign} from "./flow-geometry.js";
import {nextId} from "../science-edit.js";
import {shapeDraft} from "../drawing/shape-transform.js";

export type NodeShape = Exclude<FlowShape, "sperm">;
export type FlowTool = "flowBox" | "flowDecision" | "flowOval" | "flowStart" | "flowText" | "flowDocument";
const shapes: Record<FlowTool, NodeShape> = {
  flowBox: "box",
  flowDecision: "diamond",
  flowOval: "ellipse",
  flowStart: "pill",
  flowText: "text",
  flowDocument: "document",
};
export const flowTool = (t: string): t is FlowTool => Object.hasOwn(shapes, t);
const fix = (v: number) => Math.round(v * 1000) / 1000;
function freshNode(shape: NodeShape, fs: number): FlowNode {
  const [w, h, text] = (
    {
      box: [5.4, 2.4, "과정"],
      diamond: [7.2, 3.8, "조건?"],
      ellipse: [3.2, 3.2, "A"],
      pill: [5.2, 2.3, "시작"],
      text: [4.5, 1.5, "텍스트"],
      document: [6, 2.6, "결론"],
    } satisfies Record<NodeShape, [number, number, string]>
  )[shape];
  return {id: "N1", shape, x: 0, y: 0, width: fix(w * fs), height: fix(h * fs), label: {text}};
}
/** A click centres a default node. A drag defines its exact extent. */
export function flowDraft(
  tool: FlowTool,
  x: number,
  y: number,
  dx: number,
  dy: number,
  fs: number,
  sw: number,
  shift = false,
): FlowDiagramMark {
  const n = freshNode(shapes[tool], fs);
  if (Math.hypot(dx, dy) >= 3) {
    const [a, b, width, height] = shapeDraft("rect", x, y, dx, dy, shift, false);
    n.width = Math.max(1, Math.abs(width));
    n.height = Math.max(1, Math.abs(height));
    x = fix(a + width / 2);
    y = fix(b + height / 2);
  }
  return {type: "flowDiagram", x, y, fontSize: fs, strokeWidth: sw, nodes: [n], links: []};
}
export function placeFlowNode(m: FlowDiagramMark, node: FlowNode, at: Point) {
  const id = nextId(m.nodes, "N");
  const item = {...node, id, x: fix(at.x), y: fix(at.y)};
  return {part: "nodes:" + id, mark: {...m, nodes: [...m.nodes, item]}};
}
/** Create the destination and its connection atomically. Keep enough room
 * for an arrowhead when releasing just beyond the source port. */
export function extendFlow(
  m: FlowDiagramMark,
  from: string,
  exit: FlowSide,
  shape: NodeShape,
  drop?: Point,
  elbow = false,
) {
  const {byId, fs, headSize} = flowLayout(m);
  const src = byId.get(from);
  if (!src) throw Error(tr('시작 도형을 찾을 수 없습니다.'));
  const item = freshNode(shape, fs);
  const axis = sideAxis(exit),
    cross = axis === "x" ? "y" : "x";
  const a = axis === "x" ? "width" : "height",
    b = axis === "x" ? "height" : "width";
  const sign = sideSign(exit);
  const near = (src.n[a] + item[a]) / 2;
  const point: Point = drop ? {...drop} : {x: src.x, y: src.y};
  if (!drop) point[axis] = src[axis] + sign * (near + 2.8 * fs);
  else if (
    (drop[axis] - src[axis]) * sign < near + headSize &&
    Math.abs(drop[cross] - src[cross]) < (src.n[b] + item[b]) / 2 + headSize
  ) {
    point[axis] = src[axis] + sign * (near + headSize + fs * 0.5);
  }
  if (Math.abs(point[cross] - src[cross]) < fs * 0.35) point[cross] = src[cross];
  const placed = placeFlowNode(m, item, point);
  const to = placed.mark.nodes.at(-1)!.id;
  return {part: placed.part, mark: appendFlowLink(placed.mark, from, to, exit, undefined, elbow).next};
}

/** Keep links within the copied subgraph, never resolve an outside ID
 * against an unrelated destination. A copied container owns its subtree. */
export function flowFragment(source: FlowDiagramMark, ids: string[]): FlowDiagramMark {
  const m = releaseRing(source);
  const {frames, byId} = flowLayout(m);
  const selected = new Set(ids);
  if (!ids.length || ids.some((s) => !byId.has(s))) throw Error(tr('복사할 도형을 선택하세요.'));
  const nodes = frames.flatMap(({n, x, y}) => {
    for (let q: FlowNode | undefined = n; q; q = q.parent ? byId.get(q.parent)?.n : undefined) {
      if (!selected.has(q.id)) continue;
      const copy = structuredClone(n);
      if (q === n) {
        let parent = n.parent;
        while (parent && !selected.has(parent)) parent = byId.get(parent)?.n.parent;
        if (!parent) {
          delete copy.parent;
          copy.x = x;
          copy.y = y;
        }
      }
      return [copy];
    }
    return [];
  });
  const keep = new Set(nodes.map((n) => n.id));
  const links = structuredClone((m.links ?? []).filter((l) => keep.has(l.from) && keep.has(l.to)));
  for (const l of links) {
    if (l.branches) l.branches = l.branches.filter((b) => !b.target || keep.has(b.target));
  }
  const result = {...m, nodes, links};
  delete result.name;
  delete result.annotations;
  return result;
}

export function pasteFlowFragment(m: FlowDiagramMark, fragment: FlowDiagramMark, delta = 12) {
  const nodes = m.nodes.slice();
  const links = (m.links ?? []).slice();
  const fresh = new Map<string, string>();
  for (const source of fragment.nodes) {
    const n = structuredClone(source);
    n.id = nextId(nodes, "N");
    fresh.set(source.id, n.id);
    nodes.push(n);
  }
  const roots: string[] = [];
  for (const n of nodes.slice(m.nodes.length)) {
    if (n.parent) n.parent = fresh.get(n.parent);
    if (n.parent) continue;
    n.x = fix(n.x + delta + fragment.x - m.x);
    n.y = fix(n.y + delta + fragment.y - m.y);
    roots.push(n.id);
  }
  for (const old of fragment.links ?? []) {
    const edge = structuredClone(old);
    edge.id = nextId(links, "E");
    edge.from = fresh.get(old.from)!;
    edge.to = fresh.get(old.to)!;
    for (const b of edge.branches ?? []) if (b.target) b.target = fresh.get(b.target);
    links.push(edge);
  }
  return {roots, mark: {...m, nodes, links}};
}
