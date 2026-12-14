import {nextId} from "../science-edit.js";
import type {FlowDiagramMark, FlowLink} from "./flow-types.js";
import type {SymbolLegendMark} from "./key-types.js";
import {flowLayout} from "./flow-geometry.js";

/** Selection order defines the first argument. Existing pairs are kept intact. */
export function missingPairs(m: FlowDiagramMark, ids: string[]) {
  if (
    ids.length < 2 ||
    ids.length > 3 ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !m.nodes.some((n) => n.id === id))
  )
    return [];
  const [a, b, c] = ids;
  const pairs = c
    ? [
        [a, b],
        [c, b],
        [c, a],
      ]
    : [[a, b]];
  return pairs.filter(
    ([from, to]) =>
      !m.links?.some(
        (e) => e.route === "pair" && ((e.from === from && e.to === to) || (e.from === to && e.to === from)),
      ),
  );
}
export function connectPairs(m: FlowDiagramMark, ids: string[]): FlowDiagramMark {
  const pairs = missingPairs(m, ids);
  if (!pairs.length) return m;
  const {byId, fs} = flowLayout(m);
  const links = m.links?.slice() ?? [];
  const inUse = new Set(links.flatMap((e) => [e.label?.text, e.caption?.text]));
  let i = 0;
  const letter = () => {
    while (inUse.has(String.fromCharCode(65 + i))) i++;
    return {text: i < 26 ? String.fromCharCode(65 + i++) : String(++i), fontSize: fs * 1.12};
  };
  for (const [from, to] of pairs) {
    const a = byId.get(from)!,
      b = byId.get(to)!;
    const aligned = Math.abs(b.y - a.y) < Math.abs(b.x - a.x) * 0.25;
    const gap = (aligned ? 0.95 : 0.58) * fs;
    const e: FlowLink = {
      id: nextId(links, "E"),
      from,
      to,
      route: "pair",
      pairLabels: true,
      separation: fs * 0.88,
      headSize: fs * 0.54,
      headWidth: fs * 0.45,
      startGap: gap,
      endGap: gap,
      label: letter(),
      caption: letter(),
    };
    if (aligned && a.x < b.x) e.swap = true;
    links.push(e);
  }
  return {...m, links};
}

export function critiqueFlow(x: number, y: number, k = 1): FlowDiagramMark {
  const nodes = ["갑", "을", "병"].map((text, i) => ({
    id: ["N1", "N2", "N3"][i],
    x: [0, -108, 108][i] * k,
    y: (i ? 78 : -78) * k,
    width: 106 * k,
    height: 106 * k,
    shape: "ellipse" as const,
    label: {text},
  }));
  return connectPairs(
    {type: "flowDiagram", x, y, nodes, fontSize: 20 * k, strokeWidth: 1.25 * k},
    nodes.map((n) => n.id),
  );
}
export function critiqueKey(x: number, y: number, k = 1): SymbolLegendMark {
  return {
    type: "symbolLegend",
    x: x - 54 * k,
    y: y - 10 * k,
    title: "〈범   례〉",
    frame: {paddingX: 27 * k, paddingY: 13 * k, strokeWidth: 0.9 * k, titleOnBorder: true},
    fontSize: 18 * k,
    spacing: 9 * k,
    strokeWidth: 1.2 * k,
    indent: 38 * k,
    separatorAt: 27 * k,
    entries: [
      {id: "direction", symbol: "arrow", headSize: 10 * k, headWidth: 8 * k, size: 41 * k, text: "비판의 방향"},
      {id: "labels", symbol: "letters", size: 41 * k, letters: "A∼F", mathSize: 20 * k, text: "비판의 내용"},
    ],
  };
}
