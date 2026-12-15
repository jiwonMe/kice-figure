import { useMemo, useRef, useState } from 'react'
import { findSnap, type Boundary, type Snap } from '../../src/graphics/snap/pick'
import { mathBoundaries } from '../../src/math/snapping/boundaries'
import { dragSnaps, type Catch } from '../../src/math/snapping/drag'
import { length } from '../../src/math/coordinates'
import type { Motions } from '../../src/math/motion/inputs'
import type { MotionRequest } from '../../src/math/motion/solve'
import type { Source } from '../../src/math/source'
import type { Vec } from '../../src/math/types'
import { usePointSnapping } from '../canvas/snapping/PointSnapSwitch'
import { newLabelCollision } from '../../src/math/snapping/labels'
import { loadMath, type Output } from './math-runtime'

export type Keys = { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; pointerType?: string }
export type Intent = string | MotionRequest
export type Alignment = { hit: Catch; raw: Intent }

export function useMathSnapping(
  s: Source,
  output: Output,
  z: number,
  motions: Motions,
  drivers: ReadonlyMap<string, string>,
  external?: () => Boundary[],
) {
  const active = usePointSnapping()
  const [snap, show] = useState<Snap>()
  const prior = useRef<Snap | undefined>(undefined)
  const targets = useMemo(() => {
    let stored: Boundary[] | undefined
    return () => (stored ??= mathBoundaries(s, output, z))
  }, [s, output, z])
  const moving = useRef<
    { from: Vec; motions: Motions; inspect: ReturnType<typeof dragSnaps>; extra: Boundary[] } | undefined
  >(undefined)
  function preview(value?: Snap) {
    prior.current = value
    show(value)
  }
  function clear() {
    moving.current = undefined
    preview()
  }
  function drag(id: string, ids: string[], from: Vec, p: Vec, e: Keys) {
    if (!active || e.ctrlKey || e.metaKey) {
      preview()
      return
    }
    if (moving.current?.from !== from || moving.current.motions !== motions) {
      const extra =
        moving.current?.from === from
          ? moving.current.extra
          : (external?.() ?? []).filter((q) => {
              if (q.id !== '@board' || !q.vertices) return true
              const [a, , b] = q.vertices
              return Math.hypot(a.x, a.y, b.x - output.scene.width, b.y - output.scene.height) * z > 0.1
            })
      const inspect = dragSnaps(s, output, z, [...targets(), ...extra], motions, ids, drivers, id)
      moving.current = { from, motions, extra, inspect }
    }
    const hit = moving.current.inspect?.(from, p, {
      previous: prior.current,
      touch: e.pointerType === 'touch',
      shift: e.shiftKey,
    })
    preview(hit?.snap)
    return hit
  }
  function place(p: Vec, e: Keys) {
    const hit =
      active && !e.ctrlKey && !e.metaKey && !e.shiftKey
        ? findSnap(targets(), p, z, { previous: prior.current, touch: e.pointerType === 'touch' })
        : undefined
    preview(hit)
    return hit
  }
  function crossing(p: Vec, e: Keys, first?: string) {
    const hit =
      active && !e.ctrlKey && !e.metaKey
        ? findSnap(
            targets().filter((t) => t.kind === 'axis' || t.kind === 'line' || t.kind === 'shape'),
            p,
            z,
            {
              previous: prior.current,
              touch: e.pointerType === 'touch',
              acceptCrossing: (a, b) => a !== b && (!first || first === a.id || first === b.id),
            },
          )
        : undefined
    const result = hit?.kind === 'intersection' ? hit : undefined
    preview(result)
    return result
  }
  async function avoidLabelOverlap(out: Output, id: string) {
    const note = s.notes.get(id)
    const labels = out.inspection.labels
    if (
      !note?.fields.label ||
      note.fields.labelOffset ||
      !out.scene.warnings.some((w) => w.code === 'SNG-W01') ||
      !newLabelCollision(output.inspection.labels, labels, id)
    )
      return out
    // Solve only the moved label, using the worker's existing local formula
    // metrics. A failed arrangement must not discard a valid point gesture.
    try {
      const fit = await loadMath(
        { type: 'mathDiagram', x: 0, y: 0, width: out.scene.width, dsl: out.dsl },
        false,
        [id],
        undefined,
        true,
      )
      if (fit.dsl !== out.dsl && !newLabelCollision(output.inspection.labels, fit.inspection.labels, id))
        return { ...fit, motion: out.motion }
    } catch {
      // Preserve the original position and its print warning.
    }
    return out
  }
  // A slider may have discrete steps, or moving the point onto this
  // corner may degenerate a triangle. Keep the underlying plain gesture.
  async function resolve(run: (v: Intent) => Promise<Output>, value: Intent, alignment?: Alignment) {
    if (!alignment) return run(value)
    const { hit, raw } = alignment
    try {
      const out = await run(value)
      const p = out.inspection.points[hit.id]
      if (out.motion?.choose) return out
      if (p && length(p, hit.snap.at) * z <= 0.08)
        return prior.current === hit.snap ? avoidLabelOverlap(out, hit.id) : out
    } catch (error) {
      if (hit.snap.kind === 'border') throw error
    }
    if (prior.current === hit.snap) preview()
    return run(raw)
  }
  return { snap, active, drag, place, crossing, clear, resolve, targets }
}
