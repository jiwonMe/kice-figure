import type { BondOrder, MoleculeMark } from '../../src/chemistry/chemistry-types'
import { moleculePanels, pairSides, structureLayout } from '../../src/chemistry/chemistry-geometry'
import {
  bondedSide,
  editAtom,
  moleculeKey,
  setBranch,
  setOrder,
  togglePair,
  type MoleculeSelection,
} from '../../src/chemistry/molecule-edit'
import { between, directionOf } from '../../src/graphics/diagram-vector'
import { rad } from '../../src/earth/orbit-geometry'
import type { Drag, Handle } from '../canvas/gizmo'
import { round, type Path } from '../model'

export function moleculeHandles(m: MoleculeMark, base: Path): Handle[] {
  const atoms: Handle[] = [],
    bonds: Handle[] = [],
    actions: Handle[] = []
  const move: Drag = (u, v) => [
    [[...base, 'x'], round(m.x + u)],
    [[...base, 'y'], round(m.y + v)],
  ]
  const panels = moleculePanels(m)
  for (const [panel, { x, structure }] of panels.entries()) {
    const layout = structureLayout(m, structure)
    const { fontSize: fs, rowSpacing, distance } = layout
    for (const { a, b, i, branch, order } of layout.bonds) {
      const mid = between(a, b),
        angle = -directionOf(a, b),
        length = Math.hypot(a.x - b.x, a.y - b.y)
      const sel: MoleculeSelection = { kind: 'bond', panel, i, branch }
      const focus = moleculeKey(sel)
      const change = (order: BondOrder) => [[base, setOrder(m, sel, order)]] satisfies ReturnType<Drag>
      const size: Drag = branch
        ? (_, v) => [
            [
              base,
              editAtom(m, sel, { distance: Math.max(1, round(Math.abs(b.y) + (branch === 'above' ? -v : v))) }),
            ],
          ]
        : (u) => [[[...base, 'spacing'], Math.max(1, round(m.spacing + u))]]
      bonds.push({
        x: x + mid.x,
        y: mid.y,
        focus,
        label:
          '결합 ' +
          (panel + 1) +
          ' · ' +
          (i + 1) +
          ' ' +
          a.symbol +
          '–' +
          b.symbol +
          (branch === 'above' ? ' 위' : branch ? ' 아래' : ''),
        visual: {
          kind: 'bond',
          angle,
          length,
          order,
          lewis: !!m.lewis,
          trim: fs * 0.38,
          spacing: m.bondSpacing ?? fs * 0.145,
          pairGap: m.lewis?.pairGap ?? fs * 0.41,
        },
        cursor: branch ? 'ns-resize' : 'ew-resize',
        drag: size,
        click: () => change(((order % 3) + 1) as BondOrder),
        nudge: (u, v) => change((((order - 1 + Math.sign(u - v) + 3) % 3) + 1) as BondOrder),
      })
    }
    for (const q of layout.atoms) {
      const { i, branch } = q,
        sel: MoleculeSelection = { kind: 'atom', panel, i, branch },
        focus = moleculeKey(sel)
      const factor = i - (structure.chain.length - 1) / 2
      const isStretch = !branch && factor !== 0 && panels.length === 1
      const drag: Drag = branch
        ? (u, v) => [
            [
              base,
              editAtom(m, sel, {
                dx: round(q.x - layout.backbone[i].x + u),
                distance: Math.max(1, round(Math.abs(q.y) + (branch === 'above' ? -v : v))),
              }),
            ],
          ]
        : isStretch
          ? (u) => [[[...base, 'spacing'], Math.max(1, round(m.spacing + u / factor))]]
          : move
      atoms.push({
        x: x + q.x,
        y: q.y,
        focus,
        label:
          '원자 ' +
          (panel + 1) +
          ' · ' +
          (i + 1) +
          ' ' +
          q.symbol +
          (branch === 'above' ? ' 위' : branch ? ' 아래' : ''),
        visual: {
          kind: 'chemicalSite',
          size: fs,
          width: fs * Math.max(0.74, 0.61 * q.symbol.length),
          action: branch ? 'branch' : isStretch ? 'stretch' : 'move',
        },
        cursor: isStretch ? 'ew-resize' : 'move',
        drag,
      })
      for (const [index, side] of pairSides.entries()) {
        const theta = (index + 2) * 90
        const u = Math.round(Math.cos(theta * rad)),
          v = Math.round(Math.sin(theta * rad))
        // Only vacant directions get a branch or pair affordance.
        if (bondedSide(structure, i, branch, side)) continue
        if (m.lewis) {
          const present = !!q.lonePairs?.includes(side)
          const label = { left: '왼쪽', right: '오른쪽', above: '위', below: '아래' }[side]
          actions.push({
            x: x + q.x + u * distance,
            y: q.y + v * distance,
            focus,
            showFor: [focus],
            cursor: 'pointer',
            label: q.symbol + ' ' + label + ' 비공유 전자쌍',
            visual: { kind: 'lonePair', angle: theta, present, gap: m.lewis.pairGap ?? fs * 0.41 },
            click: () => [[base, togglePair(m, sel, side)]],
            drag: (a, b) => [[[...base, 'lewis', 'distance'], Math.max(1, round(distance + a * u + b * v))]],
          })
        } else if (!branch && (side === 'above' || side === 'below')) {
          const next = () => setBranch(m, panel, i, side, 'H')
          actions.push({
            x: x + q.x,
            y: v * rowSpacing,
            focus,
            showFor: [focus],
            cursor: 'copy',
            label: q.symbol + (side === 'above' ? ' 위쪽' : ' 아래쪽') + ' 가지 추가',
            visual: { kind: 'addBranch', span: rowSpacing, up: side === 'above' },
            click: () => [[base, next()]],
            drag: (a, b) => [
              [
                base,
                editAtom(
                  next(),
                  { ...sel, branch: side },
                  { dx: round(a), distance: Math.max(1, round(rowSpacing + v * b)) },
                ),
              ],
            ],
          })
        }
      }
    }
    if (panel > 0) {
      const left = panels[panel - 1],
        start = left.x + left.width / 2,
        end = x - panels[panel].width / 2
      bonds.push({
        x: (start + end) / 2,
        y: 0,
        label: '분자 간격 ' + panel,
        cursor: 'ew-resize',
        visual: { kind: 'gap', width: end - start },
        drag: (u) => [[[...base, 'panelGap'], round(end - start + u)]],
      })
    }
  }
  return [...bonds, ...atoms, ...actions]
}
