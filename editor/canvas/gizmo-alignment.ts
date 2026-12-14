import type { Snap } from '../../src/graphics/snap/pick'
import { closestRuler, type RulerGuide } from '../../src/drawing/ruler-guides'
import type { Handle, LinkPreview } from './gizmo'
import type { GizmoShape } from './gizmo-shapes'

type Axis = 'x' | 'y'
export type GuideLine = { x: number; y: number; x2: number; y2: number }
export type DragReadout = { x: number; y: number; lines: GuideLine[]; link?: LinkPreview; snap?: Snap }

export function dragAngle(deg: number, shift = false) {
  return shift ? Math.round(deg / 15) * 15 : deg
}

// Work in board coordinates. The attraction distance stays four screen pixels
// at every zoom. Only parts with the same freedom of motion can align.
function axes(s?: GizmoShape): Axis[] {
  switch (s?.kind) {
    case 'sectionGrip':return s.part==='label'?['x','y']:[]
    case 'routeGrip':return s.part==='stop'?['x']:[]
    case 'profileGrip':return s.part==='site'?['y']:[]
    case 'seismicGrip':return ['station','epicentre','card'].includes(s.part)?['x','y']:[]
    case 'gridGrip':return ['dot','target','knot'].includes(s.part)?['x','y']:[]
    case 'kitGrip':
      return s.part==='cell'||s.part==='label'?['x','y']:[]
    case 'mapGrip':
      return ['label', 'legend', 'scale', 'inset'].includes(s.part) ? ['x', 'y'] : []
    case 'benchPart':
    case 'sliderBody':
    case 'trackTick':
    case 'motionInterval':
    case 'member':
    case 'spectralLine':
    case 'band':
      return ['x']
    case 'standHook':
      return ['x']
    case 'stripBand':
    case 'fiberLine':
    case 'clamp':
    case 'hanger':
    case 'liquidLevel':
    case 'spectrumBand':
      return ['y']
    case 'opticalPoint':
      return s.surface ? [] : ['x', 'y']
    case 'particle':
      return s.angle === undefined ? ['x', 'y'] : []
    case 'body':
      return s.tangent === undefined ? ['x', 'y'] : []
    case 'curveKnot':
      return s.data ? ['x', 'y'] : []
    case 'flowNode':
      return s.angle === undefined ? ['x', 'y'] : []
    case 'sampleBody':
    case 'sampleFrame':
    case 'cloudLayer':
    case 'vennSet':
    case 'latticeSite':
    case 'centromere':
    case 'spindlePole':
    case 'loopBody':
    case 'contourPath':
    case 'deviceBody':
    case 'stateNode':
    case 'waveSource':
    case 'fringeStrip':
    case 'noteStroke':
    case 'vessel':
    case 'region':
    case 'orbit':
    case 'annotation':
    case 'wire':
      return ['x', 'y']
    default:
      return []
  }
}
function edges(s: GizmoShape, axis: Axis) {
  if (
    s.kind === 'flowNode' ||
    s.kind === 'fringeStrip' ||
    s.kind === 'sliderBody' ||
    s.kind === 'motionInterval' ||
    s.kind === 'vessel' ||
    s.kind === 'band' ||
    s.kind === 'spectrumBand' ||
    s.kind === 'annotation' ||
    s.kind === 'mapGrip'
  ) {
    if (s.kind === 'annotation' && s.angle) return [0]
    const r = (axis === 'x' ? s.width : s.height) / 2
    return [0, -r, r]
  }
  return [0]
}
export function alignDrag(
  handles: Handle[],
  index: number,
  dx: number,
  dy: number,
  z: number,
  shift = false,
  free = false,
  focusPart?: string,
  exclude: Handle[] = [],
  rulers: RulerGuide[] = [],
) {
  const current = handles[index],
    shape = current?.visual
  const lines: GuideLine[] = []
  if (!shape) return { dx, dy, lines }
  const enabled = axes(shape)
  let locked: Axis | undefined
  if (shift && enabled.length === 2) {
    locked = Math.abs(dx) >= Math.abs(dy) ? 'y' : 'x'
    if (locked === 'x') dx = 0
    else dy = 0
    lines.push({ x: current.x, y: current.y, x2: current.x + dx, y2: current.y + dy })
  }
  const delta = { x: dx, y: dy }
  if (!free)
    for (const axis of enabled) {
      if (locked === axis) continue
      let best = 4 / z
      const other = axis === 'x' ? 'y' : 'x'
      let snap: { value: number; target: number; along: number } | undefined
      for (const peer of handles) {
        const s = peer.visual
        if (!s || peer === current || s.kind !== shape.kind || exclude.includes(peer)) continue
        if (peer.showFor && !peer.showFor.includes(focusPart ?? '')) continue
        if (s.kind === 'routeGrip' && shape.kind === 'routeGrip' && (s.part!==shape.part || shift)) continue
        if (s.kind === 'seismicGrip' && shape.kind === 'seismicGrip' && s.part!==shape.part) continue
        if (s.kind === 'gridGrip' && shape.kind === 'gridGrip' && s.part!==shape.part) continue
        if (s.kind === 'mapGrip' && shape.kind === 'mapGrip' && s.part !== shape.part) continue
        if (s.kind === 'flowNode' && shape.kind === 'flowNode' && s.parent !== shape.parent) continue
        if (s.kind === 'hanger' && shape.kind === 'hanger' && shape.peer) continue
        if (s.kind === 'liquidLevel' && shape.kind === 'liquidLevel' && shape.peer) {
          const pair =
            Math.abs(current.x + shape.peer.x - peer.x) < 0.001 &&
            Math.abs(current.y + shape.peer.y - peer.y) < 0.001
          if (pair) continue
        }
        if (s.kind === 'spectralLine' && current.y === peer.y) continue
        if (s.kind === 'sliderBody' && shape.kind === 'sliderBody' && s.group === shape.group) continue
        if (s.kind === 'member' && current.y === peer.y) continue
        const from = edges(shape, axis),
          to = edges(s, axis)
        for (const a of from)
          for (const b of to) {
            // Align centres to centres, and outer edges to other edges.
            if ((a === 0) !== (b === 0)) continue
            const target = peer[axis] + b,
              value = target - (current[axis] + a)
            const diff = Math.abs(value - delta[axis])
            if (diff >= best || Math.abs(value) < 0.001) continue
            best = diff
            snap = { value, target, along: peer[other] }
          }
      }
      if (snap) {
        const { target, along, value } = snap
        delta[axis] = value
        const start = current[other] + delta[other]
        lines.push(
          axis === 'x'
            ? { x: target, y: start, x2: target, y2: along }
            : { x: start, y: target, x2: along, y2: target },
        )
      }
    }
  if (!free && rulers.length) {
    const ends = ['timeEnd', 'lineEnd', 'noteEnd', 'curveKnot'].includes(shape.kind)
    const target: Axis[] =
      shape.kind === 'resizeSide' && !shift
        ? (['x', 'y'] as Axis[]).filter((axis) => (axis === 'x' ? shape.sx : shape.sy))
        : ends && !shift
          ? ['x', 'y']
          : enabled
    for (const axis of target) {
      if (locked === axis) continue
      const v = axis === 'x'
      const start = current[axis] + (v ? dx : dy)
      const m = closestRuler(
        rulers,
        axis,
        edges(shape, axis).map((n) => start + n),
        z,
      )
      if (!m) continue
      delta[axis] = (v ? dx : dy) + m.delta
      const k = v ? current.y + delta.y : current.x + delta.x
      const s = 17 / z
      lines.push(v ? { x: m.at, y: k - s, x2: m.at, y2: k + s } : { x: k - s, y: m.at, x2: k + s, y2: m.at })
    }
  }
  return { dx: delta.x, dy: delta.y, lines }
}
