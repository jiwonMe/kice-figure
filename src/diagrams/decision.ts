import type {FlowNode, FlowLink, FlowDiagramMark} from "./flow-types.js";
import type {SymbolLegendMark} from "./key-types.js";
import {flowLayout} from "./flow-geometry.js";
import {nextId} from "../science-edit.js";

function choiceLink(id: string, from: string, to: string, fs: number, yes: boolean): FlowLink {
  const common = {id, from, to, entry: "top" as const, headSize: fs * 0.5, headWidth: fs * 0.34};
  return yes
    ? {...common, exit: "bottom", label: {text: "예", dx: fs * 0.7, dy: -fs * 0.08}}
    : {
        ...common,
        exit: "right",
        route: "xFirst",
        dash: [fs * 0.26, fs * 0.13],
        label: {text: "아니요", segment: "first"},
      };
}

export function missingChoices(m: FlowDiagramMark, index: number) {
  const from = m.nodes[index].id;
  const outgoing = m.links?.filter((e) => e.from === from) ?? [];
  const used = new Set(
    outgoing.map((e) =>
      e.label?.text?.trim() === "예"
        ? true
        : e.label?.text?.trim() === "아니요"
          ? false
          : e.exit === "bottom"
            ? true
            : e.exit === "right"
              ? false
              : undefined,
    ),
  );
  return [true, false].filter((yes) => !used.has(yes));
}

/** Add only missing branches. Both destinations share a row. A container's
 * children use local positions even when the parent is on a ring. */
export function addDecision(m: FlowDiagramMark, index: number, shape: "document" | "diamond") {
  const {frames, fs} = flowLayout(m);
  const src = frames[index].n;
  const branches = missingChoices(m, index);
  const nodes = m.nodes.slice(),
    links = (m.links ?? []).slice();
  const width = fs * (shape === "document" ? 6.2 : 7),
    height = fs * (shape === "document" ? 2.65 : 2.35);
  const step = fs * 2.1;
  const x0 = src.parent ? src.x : frames[index].x;
  const y0 = src.parent ? src.y : frames[index].y;
  const columns = branches.map((yes) => x0 + (yes ? 0 : (width + src.width) / 2 + fs * 4.8));
  let y = y0 + (src.height + height) / 2 + step;
  // Never cover a sibling's label, even after hand edits to the layout.
  const siblings = frames.filter((q) => q.n.parent === src.parent && q.n !== src);
  for (const q of siblings.sort((a, b) => a.y - b.y)) {
    const {x: nx, y: ny} = src.parent ? q.n : q;
    if (
      columns.some((x) => Math.abs(nx - x) < q.w + width / 2 + fs * 0.4) &&
      Math.abs(ny - y) < q.h + height / 2 + fs * 0.4
    )
      y = ny + q.h + height / 2 + step;
  }
  const used = new Set(nodes.map((n) => n.label?.text));
  for (const [i, yes] of branches.entries()) {
    const id = nextId(nodes, "N");
    const candidates =
      shape === "document"
        ? ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"].map((s) => s + "의 입장")
        : [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
    const text = candidates.find((s) => !used.has(s)) ?? (shape === "document" ? "결론 " + id : id);
    used.add(text);
    const n: FlowNode = {id, x: columns[i], y, width, height, shape, label: {text}};
    if (src.parent) n.parent = src.parent;
    nodes.push(n);
    links.push(choiceLink(nextId(links, "E"), src.id, id, fs, yes));
  }
  return {...m, nodes, links};
}

export function decisionFlow(x: number, y: number, k = 1): FlowDiagramMark {
  const fs = 19 * k;
  const node = (
    id: string,
    text: string,
    u: number,
    v: number,
    width: number,
    height: number,
    shape: FlowNode["shape"],
  ): FlowNode => ({id, label: {text}, shape, x: u * k, y: v * k, width: width * k, height: height * k});
  return {
    type: "flowDiagram",
    x,
    y,
    fontSize: fs,
    strokeWidth: k,
    headSize: 10 * k,
    nodes: [
      node("start", "사상가 갑, 을의\n입장을 탐구한다.", -102, -117, 164, 62, "box"),
      node("A", "A", -102, -38, 132, 43, "diamond"),
      node("B", "B", -102, 39, 132, 43, "diamond"),
      node("C", "C", 110, 39, 132, 43, "diamond"),
      node("result1", "갑의 입장", -102, 123, 116, 50, "document"),
      node("result2", "을의 입장", 110, 123, 116, 50, "document"),
    ],
    links: [
      {id: "intro", from: "start", to: "A", exit: "bottom", entry: "top", arrow: "none"},
      choiceLink("aYes", "A", "B", fs, true),
      choiceLink("aNo", "A", "C", fs, false),
      choiceLink("bYes", "B", "result1", fs, true),
      choiceLink("cYes", "C", "result2", fs, true),
    ],
  };
}
export function decisionKey(x: number, y: number, k = 1): SymbolLegendMark {
  return {
    type: "symbolLegend",
    x: x - 54 * k,
    y: y - 29 * k,
    title: "〈범   례〉",
    frame: {paddingX: 11 * k, paddingY: 10 * k, strokeWidth: 0.85 * k, titleOnBorder: true},
    fontSize: 17 * k,
    strokeWidth: k,
    indent: 40 * k,
    separatorAt: 29 * k,
    spacing: 7 * k,
    entries: [
      {id: "start", symbol: "swatch", text: "출발 조건", size: 38 * k, height: 17 * k},
      {id: "test", symbol: "diamond", text: "판단 내용", size: 42 * k, height: 15 * k},
      {id: "branch", symbol: "choiceArrows", text: "판단 방향", size: 40 * k, height: 18 * k},
      {id: "result", symbol: "document", text: "사상가의 입장", size: 42 * k, height: 18 * k},
    ],
  };
}
