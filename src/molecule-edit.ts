import type {
  BondOrder,
  ChainAtom,
  MoleculeMark,
  PairAtom,
  PairSide,
  StructuralFormula,
  Substituent,
} from "./chemistry-types.js";
import {asAtom, asBranch, moleculePanels, type Branch} from "./chemistry-geometry.js";

export type MoleculeSelection = {kind: "atom" | "bond"; panel: number; i: number; branch?: Branch};
export const moleculeKey = ({kind, panel, i, branch}: MoleculeSelection) =>
  [kind, panel, i, branch ?? "main"].join(":");
export function moleculePart(m: MoleculeMark, key: string): MoleculeSelection | undefined {
  const parts = /^(atom|bond):(\d+):(\d+):(main|above|below)$/.exec(key);
  if (!parts) return;
  const kind = parts[1] as MoleculeSelection["kind"],
    panel = +parts[2],
    i = +parts[3];
  const structure = moleculePanels(m)[panel]?.structure;
  if (!structure?.chain[i]) return;
  const atom = asAtom(structure.chain[i]);
  const branch = parts[4] === "main" ? undefined : (parts[4] as Branch);
  if (branch && !atom[branch]) return;
  if (kind === "bond" && !branch && i === structure.chain.length - 1) return;
  return {kind, panel, i, branch};
}
export function formula(m: MoleculeMark, i: number): StructuralFormula {
  return "structures" in m ? m.structures[i] : m;
}
export function atomAt(m: MoleculeMark, sel: MoleculeSelection) {
  const a = asAtom(formula(m, sel.panel).chain[sel.i]);
  return sel.branch ? asBranch(a[sel.branch]!) : a;
}
export function editAtom(
  m: MoleculeMark,
  sel: MoleculeSelection,
  changes: Partial<PairAtom> & {dx?: number; distance?: number; order?: BondOrder},
): MoleculeMark {
  const next = structuredClone(m),
    s = formula(next, sel.panel);
  const a = asAtom(s.chain[sel.i]);
  if (sel.branch) {
    a[sel.branch] = {...asBranch(a[sel.branch]!), ...changes};
    s.chain[sel.i] = a;
  } else s.chain[sel.i] = {...a, ...changes};
  return next;
}
export function setBranch(m: MoleculeMark, panel: number, i: number, side: Branch, value?: Substituent) {
  const next = structuredClone(m),
    s = formula(next, panel),
    a = asAtom(s.chain[i]);
  if (value) a[side] = value;
  else delete a[side];
  s.chain[i] = a;
  return next;
}
export function bondedSide(s: StructuralFormula, i: number, branch: Branch | undefined, side: PairSide) {
  if (branch) return side === (branch === "above" ? "below" : "above");
  return side === "left" ? i > 0 : side === "right" ? i < s.chain.length - 1 : !!asAtom(s.chain[i])[side];
}
export function togglePair(m: MoleculeMark, sel: MoleculeSelection, side: PairSide) {
  const pairs = atomAt(m, sel).lonePairs ?? [];
  return editAtom(m, sel, {lonePairs: pairs.includes(side) ? pairs.filter((s) => s !== side) : [...pairs, side]});
}
export function bondOrder(s: StructuralFormula, i: number, branch?: Branch) {
  return branch ? asBranch(asAtom(s.chain[i])[branch]!).order : (s.orders?.[i] ?? 1);
}
export function setOrder(m: MoleculeMark, sel: MoleculeSelection, order: BondOrder) {
  if (sel.branch) return editAtom(m, sel, {order});
  const next = structuredClone(m),
    s = formula(next, sel.panel);
  s.orders ??= Array(s.chain.length - 1).fill(1) as BondOrder[];
  s.orders[sel.i] = order;
  return next;
}
export function insertAtom(m: MoleculeMark, panel: number, i: number, atom: ChainAtom = "C") {
  const next = structuredClone(m),
    s = formula(next, panel);
  s.chain.splice(i, 0, atom);
  s.orders?.splice(Math.max(0, i - 1), 0, 1);
  return next;
}
export function removeMoleculePart(m: MoleculeMark, key: string) {
  const sel = moleculePart(m, key);
  if (!sel) return m;
  const {panel, i, branch, kind} = sel;
  if (kind === "bond") {
    const order = bondOrder(formula(m, panel), i, branch);
    if (order > 1) return setOrder(m, sel, (order - 1) as BondOrder);
    if (!branch) return m;
  }
  if (branch) return setBranch(m, panel, i, branch);
  const next = structuredClone(m),
    s = formula(next, panel);
  if (s.chain.length <= 1) return m;
  s.chain.splice(i, 1);
  s.orders?.splice(Math.max(0, i - 1), 1);
  return next;
}
