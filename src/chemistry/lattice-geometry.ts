import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import type {LatticeNetworkMark, LatticeNode} from "./lattice-types.js";
import {rad} from "../earth/orbit-geometry.js";
import {between} from "../graphics/diagram-vector.js";
import {distance} from "../graphics/routed-path.js";

export function latticeProject(m: LatticeNetworkMark, {x, y}: Point, inverse = false) {
  const k = inverse ? 1 / (m.scale ?? 1) : (m.scale ?? 1),
    a = (m.rotation ?? 0) * rad * (inverse ? -1 : 1);
  return {x: k * (x * Math.cos(a) - y * Math.sin(a)), y: k * (y * Math.cos(a) + x * Math.sin(a))};
}
export function latticeVisible(n: LatticeNode, i: number) {
  return !n.parity || (i % 2 === 0) === (n.parity === "odd");
}
export function layerOffset(m: LatticeNetworkMark, i: number) {
  const l = m.layers;
  if (!l) return {x: 0, y: 0};
  return latticeProject(m, {x: l.x * i + (i % 2) * (l.stagger?.x ?? 0), y: l.y * i + (i % 2) * (l.stagger?.y ?? 0)});
}
export function bondKey(a: string, b: string) {
  return JSON.stringify([a, b].sort());
}
export function latticeLayout(m: LatticeNetworkMark) {
  const fs = m.fontSize ?? 23,
    k = m.scale ?? 1,
    sw = m.strokeWidth ?? 1.55;
  const styles = new Map(m.styles.map((s) => [s.id, s]));
  const atoms = new Map(m.nodes.map((n) => [n.id, n]));
  if (styles.size !== m.styles.length || atoms.size !== m.nodes.length)
    throw Error("Lattice node and style IDs must be unique");
  const pairs = new Set<string>();
  for (const e of m.bonds ?? []) {
    if (!atoms.has(e.from) || !atoms.has(e.to)) throw Error("Unknown endpoint on lattice bond");
    const key = bondKey(e.from, e.to);
    if (e.from === e.to || pairs.has(key)) throw Error("Lattice bonds require a distinct pair of sites");
    if (atoms.get(e.from)?.parity && atoms.get(e.to)?.parity && atoms.get(e.from)?.parity !== atoms.get(e.to)?.parity)
      throw Error("Bond endpoints must share a layer");
    pairs.add(key);
  }
  const base = m.nodes.map((node, i) => {
    const style = node.style === undefined ? m.styles[0] : styles.get(node.style);
    if (!style) throw Error("Unknown atom style " + node.style);
    const p = latticeProject(m, node);
    return {...p, node, style, i, r: style.radius * k};
  });
  const l = m.layers;
  const layers = Array.from({length: l?.count ?? 1}, (_, index) => {
    const offset = layerOffset(m, index);
    const sites = base
      .filter((t) => latticeVisible(t.node, index))
      .map((a) => ({...a, x: a.x + offset.x, y: a.y + offset.y, layer: index}));
    const byId = new Map(sites.map((s) => [s.node.id, s]));
    const bonds = (m.bonds ?? []).flatMap((e, i) => {
      const a = byId.get(e.from),
        b = byId.get(e.to);
      if (!a || !b) return [];
      return [{a, b, e, i, length: distance(a, b), mid: between(a, b), angle: Math.atan2(b.y - a.y, b.x - a.x) / rad}];
    });
    return {offset, index, sites, bonds, byId};
  });
  const sites = layers.flatMap((t) => t.sites);
  if (!sites.length) throw Error("No visible atoms in the lattice");
  // Use a spatial grid so nearest-neighbour search stays local even on large sheets.
  const guides: {a: Point; b: Point}[] = [];
  if (l?.guides && l.count > 1) {
    const d = latticeProject(m, l);
    const tolerance = k * (l.tolerance ?? 2),
      pitch = Math.max(0.01, tolerance);
    const cell = (v: number) => Math.floor(v / pitch);
    for (let i = 1; i < layers.length; i++) {
      const bins = new Map<string, Point[]>();
      for (const b of layers[i].sites) {
        const key = cell(b.x) + "," + cell(b.y);
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key)!.push(b);
      }
      for (const a of layers[i - 1].sites) {
        const q = {x: a.x + d.x, y: a.y + d.y};
        let nearest: Point | undefined,
          dist = tolerance + 1e-8;
        for (let j = -1; j <= 1; j++)
          for (let k = -1; k <= 1; k++) {
            const key = cell(q.x) + j + "," + (cell(q.y) + k);
            for (const b of bins.get(key) ?? []) {
              const n = distance(q, b);
              if (n < dist) {
                nearest = b;
                dist = n;
              }
            }
          }
        if (nearest) guides.push({a, b: nearest});
      }
    }
  }
  function bounds(entries: typeof sites) {
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity;
    for (const s of entries) {
      left = Math.min(left, s.x - s.r);
      right = Math.max(right, s.x + s.r);
      top = Math.min(top, s.y - s.r);
      bottom = Math.max(bottom, s.y + s.r);
    }
    return {
      left,
      top,
      right,
      bottom,
      width: right - left,
      height: bottom - top,
      mid: {x: (left + right) / 2, y: (top + bottom) / 2},
    };
  }
  const box = bounds(sites);
  const first = layers.find((t) => t.sites.length)!;
  const sheet = bounds(first.sites);
  const caption = {x: box.mid.x, y: box.bottom};
  return {layers, sites, box, sheet, caption, guides, fs, sw, k, pairs};
}
