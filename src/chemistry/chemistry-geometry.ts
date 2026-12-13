import type {
  BondOrder,
  ChainAtom,
  ElectronRing,
  ElectronShellMark,
  IonFrame,
  MoleculeMark,
  PairAtom,
  PairSide,
  StructuralFormula,
  Substituent,
} from "./chemistry-types.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";

export const pairSides: PairSide[] = ["left", "above", "right", "below"];
export type Branch = "above" | "below";
export function asAtom(a: ChainAtom) {
  return typeof a === "string" ? {symbol: a} : a;
}
export function asBranch(a: Substituent) {
  return typeof a === "string" ? {symbol: a, order: 1 as const} : a;
}
export function moleculePanels(m: MoleculeMark) {
  const structures = "structures" in m ? m.structures : [m];
  const widths = structures.map((s) => (s.chain.length - 1) * m.spacing);
  const gap = "structures" in m ? (m.panelGap ?? m.spacing * 2.5) : 0;
  let left = -(widths.reduce((a, b) => a + b, 0) + gap * (structures.length - 1)) / 2;
  return structures.map((structure, i) => {
    const x = left + widths[i] / 2;
    left += widths[i] + gap;
    return {structure, x, width: widths[i]};
  });
}

export type AtomPosition = DiagramPoint & PairAtom & {i: number; branch?: Branch};
export interface ChemicalBond {
  a: AtomPosition;
  b: AtomPosition;
  order: BondOrder;
  i: number;
  branch?: Branch;
}
export function structureLayout(m: MoleculeMark, s: StructuralFormula) {
  const {spacing, rowSpacing = spacing, fontSize = spacing * 0.66, bondSpacing = fontSize * 0.145} = m;
  if (s.orders && s.orders.length !== s.chain.length - 1)
    throw new TypeError("molecule.orders must contain one bond order per adjacent pair");
  const atoms: AtomPosition[] = [],
    bonds: ChemicalBond[] = [];
  const backbone = s.chain.map((entry, i): AtomPosition => {
    const {symbol, lonePairs} = asAtom(entry);
    return {i, x: (i - (s.chain.length - 1) / 2) * spacing, y: 0, symbol, lonePairs};
  });
  s.chain.forEach((entry, i) => {
    const a = backbone[i],
      part = asAtom(entry);
    atoms.push(a);
    if (i) bonds.push({a: backbone[i - 1], b: a, order: s.orders?.[i - 1] ?? 1, i: i - 1});
    for (const branch of ["above", "below"] as const) {
      const sub = part[branch];
      if (!sub) continue;
      const b = asBranch(sub);
      const tip = {
        i,
        x: a.x + (b.dx ?? 0),
        y: (branch === "above" ? -1 : 1) * (b.distance ?? rowSpacing),
        symbol: b.symbol,
        lonePairs: b.lonePairs,
        branch,
      };
      atoms.push(tip);
      bonds.push({a, b: tip, order: b.order, i, branch});
    }
  });
  const rules: {x: number; y: number; x2: number; y2: number}[] = [];
  const dots: DiagramPoint[] = [];
  const {dotRadius = fontSize * 0.075, pairGap = fontSize * 0.41, distance = spacing / 2} = m.lewis ?? {};
  const pair = (x: number, y: number, dx: number, dy: number) => {
    for (const sign of [1, -1]) dots.push({x: x + (sign * dx * pairGap) / 2, y: y + (sign * dy * pairGap) / 2});
  };
  for (const {a, b, order} of bonds) {
    const length = Math.hypot(a.x - b.x, a.y - b.y);
    const ux = (b.x - a.x) / length,
      uy = (b.y - a.y) / length;
    for (let n = 0; n < order; n++) {
      if (m.lewis) {
        const offset = (n - (order - 1) / 2) * bondSpacing;
        pair((a.x + b.x) / 2 + ux * offset, (a.y + b.y) / 2 + uy * offset, -uy, ux);
      } else {
        const offset = (n - (order - 1) / 2) * bondSpacing;
        const dx = (ux === 0 ? 1 : -uy) * offset,
          dy = ux * offset;
        rules.push({x: a.x + dx, y: a.y + dy, x2: b.x + dx, y2: b.y + dy});
      }
    }
  }
  if (m.lewis)
    for (const a of atoms)
      for (const side of a.lonePairs ?? []) {
        const n = pairSides.indexOf(side),
          dx = [-1, 0, 1, 0][n],
          dy = [0, -1, 0, 1][n];
        pair(a.x + dx * distance, a.y + dy * distance, dy, dx);
      }
  const edges = {
    left: Math.min(...atoms.map((a) => a.x)) - fontSize * 0.4,
    right: Math.max(...atoms.map((a) => a.x)) + fontSize * 0.4,
    top: Math.min(...atoms.map((a) => a.y)) - fontSize * 0.4,
    bottom: Math.max(...atoms.map((a) => a.y)) + fontSize * 0.4,
  };
  for (const {x, y} of dots) {
    edges.left = Math.min(edges.left, x - dotRadius);
    edges.right = Math.max(edges.right, x + dotRadius);
    edges.top = Math.min(edges.top, y - dotRadius);
    edges.bottom = Math.max(edges.bottom, y + dotRadius);
  }
  return {atoms, bonds, backbone, rules, dots, dotRadius, distance, edges, fontSize, rowSpacing};
}
export function ionBounds(
  bounds: {left: number; right: number; top: number; bottom: number},
  q: IonFrame,
  size: number,
) {
  const gap = q.gap ?? size * 0.42,
    h = gap + (q.inset ?? 0);
  return {left: bounds.left - h, right: bounds.right + h, top: bounds.top - gap, bottom: bounds.bottom + gap};
}

export function ringSlots(ring: ElectronRing) {
  const slots = typeof ring === "number" ? ring : "count" in ring ? ring.count : ring.slots;
  const phase = typeof ring === "number" ? 0 : (ring.phase ?? 0);
  const occupied =
    typeof ring === "object" && "occupied" in ring ? ring.occupied : Array.from({length: slots}, (_, j) => j);
  if (occupied.some((index) => index >= slots))
    throw new RangeError("electronShell occupied index is outside its shell");
  return {slots, phase, occupied};
}
export function ringPoint(r: number, slots: number, j: number, phase: number) {
  const angle = (2 * Math.PI * j) / slots + (phase * Math.PI) / 180;
  return {x: r * Math.sin(angle), y: -r * Math.cos(angle)};
}
export function shellLayout(m: ElectronShellMark) {
  const {radius, pitch = radius, bracketGap = radius * 0.45} = m;
  const multi = "atoms" in m;
  const atoms = multi ? m.atoms : [m];
  const gap = multi ? (m.atomGap ?? radius * 2.5) : 0;
  const rings = atoms.map((a) => {
    const shells = a.shells ?? m.shells;
    if (!shells) throw new TypeError("electronShell needs shells for each atom or a shared shell configuration");
    return shells;
  });
  const radii = rings.map((shells) => radius + (shells.length - 1) * pitch);
  const captionEdge = Math.max(...radii.map((r, i) => r + ((m.brackets ?? Boolean(atoms[i].charge)) ? bracketGap : 0)));
  const spans = radii.map((r, i) => (i ? (atoms[i].gapBefore ?? gap) : 0) + 2 * r);
  let left = -spans.reduce((a, b) => a + b, 0) / 2;
  const positions = atoms.map((atom, i) => {
    const x = left + spans[i] - radii[i];
    left += spans[i];
    return {atom, x, shells: rings[i], outer: radii[i], gap: spans[i] - 2 * radii[i]};
  });
  if (positions[0].atom.sharedBefore) throw new TypeError("The first atom cannot share with a preceding atom");
  const shared = positions.flatMap(({atom, x, outer: b}, i) => {
    const pair = atom.sharedBefore;
    if (!pair) return [];
    const {outer: a, x: previous} = positions[i - 1];
    const d = x - previous;
    // A shared pair lies at the two intersections of adjacent outer shells.
    // If the shells separate, keep the pair in the gap.
    const cross = Math.abs(a - b) < d && d < a + b;
    const u = cross ? (d * d + a * a - b * b) / (2 * d) : (d + a - b) / 2;
    const center = previous + u;
    const height = pair.separation ?? (cross ? 2 * Math.sqrt(Math.max(0, a * a - u * u)) : Math.min(a, b) * 0.65);
    const step = pair.gap ?? (m.electronRadius ?? radius * 0.15) * 2.65;
    const dots = Array.from({length: pair.order}, (_, k) =>
      [-1, 1].map((sign) => ({
        x: center + (k - (pair.order - 1) / 2) * step,
        y: (sign * height) / 2,
      })),
    ).flat();
    return [{i, x: center, height, dots, step, pair}];
  });
  const edges = {
    left: Math.min(...positions.map((p) => p.x - p.outer)),
    right: Math.max(...positions.map((p) => p.x + p.outer)),
    top: -Math.max(...radii),
    bottom: Math.max(...radii),
  };
  return {positions, captionEdge, edges, shared};
}
