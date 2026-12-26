import { t } from "../i18n/index.js";
import type {ElectronRing, ElectronShellMark} from "./chemistry-types.js";
import {ringSlots, shellLayout} from "./chemistry-geometry.js";

export function shellPart(m: ElectronShellMark, key: string) {
  const {positions} = shellLayout(m);
  const parts = /^(nucleus|ring|slot|pair):(\d+)(?::(\d+))?(?::(\d+))?$/.exec(key);
  if (!parts) return;
  const i = +parts[2],
    row = positions[i];
  if (!row) return;
  if (parts[1] === "nucleus") return {kind: "nucleus", i} as const;
  if (parts[1] === "pair") return row.atom.sharedBefore ? ({kind: "pair", i} as const) : undefined;
  const j = +parts[3],
    shell = row.shells[j];
  if (shell === undefined) return;
  if (parts[1] === "ring") return {kind: "ring", i, j} as const;
  const slot = +parts[4];
  if (slot < ringSlots(shell).slots) return {kind: "slot", i, j, slot} as const;
}
/** Edit only this atom. Inherited shells stay shared until its first local edit. */
export function setShells(m: ElectronShellMark, i: number, rings: ElectronRing[]) {
  const next = structuredClone(m);
  if ("atoms" in next) next.atoms[i].shells = rings;
  else next.shells = rings;
  return next;
}
export function setRing(m: ElectronShellMark, i: number, j: number, shell: ElectronRing) {
  const rings = shellLayout(m).positions[i].shells.slice();
  rings[j] = shell;
  return setShells(m, i, rings);
}
export function turnRing(ring: ElectronRing, phase: number): ElectronRing {
  return typeof ring === "number" ? {count: ring, phase} : {...ring, phase};
}
export function toggleSlot(ring: ElectronRing, slot: number): ElectronRing {
  const {slots, phase, occupied} = ringSlots(ring);
  if (slot < 0 || slot >= slots) throw new RangeError("Unknown electron slot");
  const next = occupied.includes(slot) ? occupied.filter((k) => k !== slot) : [...occupied, slot].sort((a, b) => a - b);
  return {slots, phase, occupied: next};
}
export function appendShellAtom(m: ElectronShellMark) {
  if ("atoms" in m) return {...m, atoms: [...m.atoms, {shells: [2]}]};
  const {shells, charge, label, ...layout} = m;
  return {...layout, atoms: [{shells, charge, label}, {shells: [2]}]};
}
export function removeShellPart(m: ElectronShellMark, key: string) {
  const sel = shellPart(m, key);
  if (!sel) return m;
  const {i} = sel;
  if (sel.kind === "nucleus" || sel.kind === "pair") {
    const next = structuredClone(m);
    if (!("atoms" in next)) return m;
    if (sel.kind === "pair") delete next.atoms[i].sharedBefore;
    else {
      if (next.atoms.length <= 1) return m;
      next.atoms.splice(i, 1);
      if (next.atoms[i]) delete next.atoms[i].sharedBefore;
      delete next.atoms[0].gapBefore;
    }
    return next;
  }
  const rings = shellLayout(m).positions[i].shells.slice();
  if (sel.kind === "slot") {
    const ring = rings[sel.j];
    if (!ringSlots(ring).occupied.includes(sel.slot)) return m;
    return setRing(m, i, sel.j, toggleSlot(ring, sel.slot));
  }
  if (rings.length === 1) return m;
  rings.splice(sel.j, 1);
  return setShells(m, i, rings);
}

export function resizeRing(ring: ElectronRing, slots: number): ElectronRing {
  if (!Number.isInteger(slots) || slots < 0 || slots > 256)
    throw new RangeError(t('자리 수는 0에서 256 사이의 정수입니다.'));
  const {phase, occupied} = ringSlots(ring);
  if (!slots) return phase ? {count: 0, phase} : 0;
  return {slots, phase, occupied: occupied.filter((k) => k < slots)};
}
export function fillRing(ring: ElectronRing, count: number): ElectronRing {
  if (!Number.isInteger(count) || count < 0 || count > 256)
    throw new RangeError(t('전자 수는 0에서 256 사이의 정수입니다.'));
  const {slots, phase, occupied} = ringSlots(ring);
  if (count >= slots) return phase ? {count, phase} : count;
  const next = occupied.slice(0, count);
  for (let k = 0; next.length < count; k++) if (!next.includes(k)) next.push(k);
  return {slots, phase, occupied: next.sort((a, b) => a - b)};
}
