import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import type {ElectronShellMark, MoleculeMark} from "../../src/chemistry/chemistry-types.js";
import {moleculePanels, ringPoint, ringSlots, shellLayout, structureLayout} from "../../src/chemistry/chemistry-geometry.js";
import {
  atomAt,
  bondedSide,
  editAtom,
  formula,
  insertAtom,
  moleculeKey,
  moleculePart,
  removeMoleculePart,
  setBranch,
  setOrder,
  togglePair,
} from "../../src/chemistry/molecule-edit.js";
import {
  appendShellAtom,
  fillRing,
  removeShellPart,
  resizeRing,
  setRing,
  shellPart,
  toggleSlot,
  turnRing,
} from "../../src/chemistry/shell-edit.js";

const doc = (mark: MoleculeMark | ElectronShellMark) => ({figureVersion: 1 as const, marks: [mark]});
const m: MoleculeMark = {type: "molecule", x: 100, y: 80, spacing: 50, chain: ["C", "C"], orders: [2]};
const s: ElectronShellMark = {
  type: "electronShell",
  x: 130,
  y: 100,
  radius: 24,
  pitch: 19,
  shells: [2, {slots: 8, occupied: [0, 3], phase: 45}],
  atoms: [{label: {text: "A"}}, {label: {text: "B"}, gapBefore: -10, sharedBefore: {order: 2}}],
};

test("branches keep local offsets and bond order when an atom is inserted or deleted", () => {
  const branch = {kind: "atom", panel: 0, i: 0, branch: "above"} as const;
  assert.equal(moleculePart(m, moleculeKey(branch)), undefined);
  const withH = setBranch(m, 0, 0, "above", "H");
  assert.deepEqual(moleculePart(withH, moleculeKey(branch)), branch);
  const angled = editAtom(withH, branch, {dx: -28, distance: 46, symbol: "O"});
  const next = setOrder(angled, branch, 2);
  const l = structureLayout(next, formula(next, 0));
  assert.deepEqual(
    l.bonds.map((b) => b.order),
    [2, 2],
  );
  assert.equal(l.atoms[1].x, -53);
  assert.equal(l.atoms[1].y, -46);
  assert.equal(bondedSide(formula(next, 0), 0, "above", "below"), true);
  const extended = insertAtom(next, 0, 2, "F");
  assert.deepEqual(formula(extended, 0).orders, [2, 1]);
  assert.deepEqual(removeMoleculePart(extended, "atom:0:2:main"), next);
  const single = removeMoleculePart(next, "bond:0:0:above");
  assert.equal(structureLayout(single, formula(single, 0)).bonds[0].order, 1);
  assert.equal(moleculePart(removeMoleculePart(single, "bond:0:0:above"), moleculeKey(branch)), undefined);
  assert.deepEqual(m.chain, ["C", "C"]);
  assertFigureSchema(doc(extended));
});
test("Lewis pairs, charged panels and captions remain independently addressable", async () => {
  const ion: MoleculeMark = {
    type: "molecule",
    x: 110,
    y: 60,
    spacing: 42,
    lewis: {},
    structures: [{chain: ["O"], ion: {charge: -2, label: {text: "O"}}, caption: {text: "(가)"}}, {chain: ["H", "H"]}],
  };
  const sel = moleculePart(ion, "atom:0:0:main")!;
  const a = togglePair(ion, sel, "left");
  assert.deepEqual(atomAt(a, sel).lonePairs, ["left"]);
  const panels = moleculePanels(a);
  assert.equal(panels.length, 2);
  assert.equal(structureLayout(a, panels[0].structure).dots.length, 2);
  assert.equal(structureLayout(a, panels[1].structure).dots.length, 2);
  assert.deepEqual(atomAt(togglePair(a, sel, "left"), sel).lonePairs, []);
  const svg = await renderSVG(compileFigure(doc(a)));
  assert.match(svg, /2−/);
  assert.match(svg, /\(가\)/);
  assert.doesNotMatch(svg, /<image|NaN|Infinity/);
});
test("editing one atom materialises only its inherited rings and retains vacant slots", () => {
  const ring = s.shells![1];
  const edited = setRing(s, 1, 1, toggleSlot(turnRing(ring, 90), 0));
  const {positions} = shellLayout(edited);
  assert.deepEqual(positions[0].shells, s.shells);
  assert.deepEqual(ringSlots(positions[1].shells[1]), {phase: 90, slots: 8, occupied: [3]});
  assert.equal(s.atoms[1].shells, undefined);
  assert.equal(shellPart(edited, "slot:1:1:8"), undefined);
  assert.equal(shellPart(edited, "slot:1:1:0")?.kind, "slot");
  assert.deepEqual(ringSlots(fillRing(ring, 4)).occupied, [0, 1, 2, 3]);
  assert.deepEqual(ringSlots(resizeRing(ring, 3)).occupied, [0]);
  assert.deepEqual(ringSlots(resizeRing(ring, 0)).occupied, []);
  assert.throws(() => resizeRing(ring, 257));
  assert.throws(() => toggleSlot(ring, 8));
  assert.throws(() => ringSlots({slots: 2, occupied: [2]}));
  assertFigureSchema(doc(edited));
  assertFigureSchema(doc(appendShellAtom(edited)));
});
test("shared dots track shell intersections, remain finite across gaps and detach with the left atom", async () => {
  const {positions, shared} = shellLayout(s);
  const pair = shared[0];
  assert.equal(pair.dots.length, 4);
  for (const p of positions) assert.ok(Math.abs(Math.hypot(pair.x - p.x, pair.height / 2) - p.outer) < 1e-6);
  const q = ringPoint(24, 4, 1, 0);
  assert.ok(Math.abs(q.x - 24) < 1e-6 && Math.abs(q.y) < 1e-6);
  const cut = removeShellPart(s, "nucleus:0");
  assert.equal(shellLayout(cut).shared.length, 0);
  assertFigureSchema(doc(cut));
  const apart = structuredClone(s);
  apart.atoms[1].gapBefore = 30;
  const svg = await renderSVG(compileFigure(doc(apart)));
  assert.doesNotMatch(svg, /NaN|Infinity/);
  assert.throws(() => shellLayout({...s, atoms: [{sharedBefore: {order: 1}}]}), /first atom/);
});
