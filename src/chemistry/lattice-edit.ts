import { t as tr } from "../i18n/index.js";
import type {LatticeNetworkMark, LatticeNode, LatticeLayers} from "./lattice-types.js";
import {latticeProject, latticeVisible, bondKey, latticeLayout} from "./lattice-geometry.js";
import {address, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";
import {nextId} from "../science-edit.js";

export function latticePart(m: LatticeNetworkMark, key: string) {
  if (key === "diagram") return {kind: key, i: 0, j: 0} as const;
  if (key === "layers" && m.layers) return {kind: key, i: 0, j: 0} as const;
  const [kind, a, b] = key.split(":"),
    i = +a,
    j = Number(b ?? 0);
  if (kind === "nodes" && m.nodes[i] && j >= 0 && j < (m.layers?.count ?? 1) && latticeVisible(m.nodes[i], j))
    return {kind, i, j} as const;
  if (kind === "bonds" && m.bonds?.[i]) return {kind, i, j} as const;
}
export function removeLatticePart(m: LatticeNetworkMark, key: string) {
  const q = latticePart(m, key);
  if (!q || q.kind === "diagram") return m;
  if (q.kind === "layers") {
    if (!m.nodes.some((n) => latticeVisible(n, 0))) return m;
    const next = {...m};
    delete next.layers;
    return next;
  }
  if (q.kind === "bonds") return {...m, bonds: m.bonds!.filter((_, i) => i !== q.i)};
  const id = m.nodes[q.i].id,
    nodes = m.nodes.filter((n) => n.id !== id);
  if (!nodes.some((n) => latticeVisible(n, 0) || (m.layers?.count ?? 1) > 1)) return m;
  const bonds = m.bonds?.filter((e) => e.from !== id && e.to !== id);
  return {...m, nodes, ...(bonds && {bonds})};
}
export function canLink(m: LatticeNetworkMark, i: number, j: number) {
  const a = m.nodes[i],
    b = m.nodes[j];
  if (!a || !b || i === j || (a.parity && b.parity && a.parity !== b.parity)) return false;
  return !m.bonds?.some((e) => bondKey(e.from, e.to) === bondKey(a.id, b.id));
}
export function linkAtoms(m: LatticeNetworkMark, i: number, j: number) {
  if (!canLink(m, i, j)) return;
  const from = m.nodes[i].id,
    to = m.nodes[j].id;
  return {key: "bonds:" + (m.bonds?.length ?? 0), next: {...m, bonds: [...(m.bonds ?? []), {from, to}]}};
}
export function addAtom(m: LatticeNetworkMark, i?: number, layer = 0) {
  const a = i == null ? undefined : m.nodes[i],
    s = m.styles.find((q) => q.id === a?.style) ?? m.styles[0];
  const id = nextId(m.nodes, s.id);
  const r = s.radius * 5;
  // Find an open site before extending the network outside its current footprint.
  const q = m.nodes.filter((n) => latticeVisible(n, layer));
  const choices = Array.from({length: 16}, (_, k) => {
    const x = (a?.x ?? 0) + r * Math.cos((k * Math.PI) / 8),
      y = (a?.y ?? 0) + r * Math.sin((k * Math.PI) / 8);
    const gap = q.reduce((d, v) => Math.min(d, Math.hypot(v.x - x, v.y - y)), Infinity);
    return {x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, gap};
  });
  const {x, y} = choices.find((v) => v.gap >= s.radius * 3) ?? choices.sort((a, b) => b.gap - a.gap)[0];
  const n: LatticeNode = {id, x, y, style: s.id, ...(a?.parity && {parity: a.parity})};
  const next = {...m, nodes: [...m.nodes, n]};
  if (a) next.bonds = [...(m.bonds ?? []), {from: a.id, to: id}];
  return {key: "nodes:" + m.nodes.length + ":" + layer, next};
}
export function newLayers(m: LatticeNetworkMark): LatticeLayers {
  const {box, k} = latticeLayout(m);
  const d = latticeProject(m, {x: 0, y: box.height + 12 * k}, true);
  return {count: 2, x: +d.x.toFixed(2), y: +d.y.toFixed(2), guides: true};
}
export function latticeSheet(m: LatticeNetworkMark, path: Path): Sheet {
  return {
    headers: ["ID", "종류", "X", "Y"],
    rows: m.nodes.map((t) => [
      {value: t.id, locked: true},
      {value: t.style ?? m.styles[0].id},
      {value: t.x},
      {value: t.y},
    ]),
    write({row, col}, matrix) {
      const nodes = structuredClone(m.nodes);
      matrix.forEach((line, j) =>
        line.forEach((raw, i) => {
          const y = row + j,
            x = col + i,
            q = nodes[y],
            where = address(y, x);
          if (!q || x > 3) throw Error(tr('{0} 먼저 입자를 추가하세요.', where));
          if (x === 0) {
            if (raw !== q.id) throw Error(tr('{0} ID는 변경할 수 없습니다.', where));
          } else if (x === 1) {
            if (!m.styles.some((k) => k.id === raw.trim())) throw Error(tr('{0} 등록된 입자 종류를 입력하세요.', where));
            q.style = raw.trim();
          } else {
            if (!raw.trim() || !Number.isFinite(+raw)) throw Error(tr('{0} 숫자를 입력하세요.', where));
            q[x === 2 ? "x" : "y"] = +raw;
          }
        }),
      );
      return [[[...path, "nodes"], nodes]];
    },
    append: () => [[path, addAtom(m).next]],
    removeRow:
      m.nodes.length > 1
        ? (i) => [[path, removeLatticePart(m, "nodes:" + i + ":" + (m.nodes[i].parity === "even" ? 1 : 0))]]
        : undefined,
  };
}
