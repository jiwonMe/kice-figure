import { t } from '../../src/i18n/index'
import { useEffect, useMemo, useRef, useState, type PointerEvent as Pointer } from 'react'
import { useGripHint } from '../canvas/GripHint'
import { MoveHorizontal } from 'lucide-react'
import type { MathDiagramMark } from '../../src/math/types'
import { readSource, type Source } from '../../src/math/source'
import { keyOf } from '../../src/math/motion/inputs'
import {
  displayedControl,
  offsetControl,
  writeControlValues,
  type ControlValue,
} from '../../src/math/motion/control-values'
import type { Output } from './math-runtime'
import { useMathProposal } from './useMathProposal'
import './point-scrub.css'

type Props = {
  inspector?: { highlight: (id?: string) => void }
  id: string
  mark: MathDiagramMark
  source: Source
  fields: ControlValue[]
  preview: (draft?: Output) => void
  proposal?: Output
  apply: (dsl: string) => void
  edit: (index: number) => void
}
type Gesture = { pointer: number; start: number; index: number; moved: boolean }
type Trial = { index: number; value: number; dsl?: string; problem?: string }
export const scrubWidth = (count: number) => (count === 1 ? 70 : count === 3 ? 156 : count * 60)
function shortName(fields: ControlValue[], index: number) {
  const { input } = fields[index]
  const same = fields.some((f, i) => i !== index && f.input.field === input.field)
  if (input.owner === '@') return input.field.length <= 3 ? input.field : input.field.slice(0, 2)
  if (['x', 'y', 'z'].includes(input.field))
    return (input.peer ? 'Δ' : same ? input.owner : '') + input.field.toUpperCase()
  if (input.field === 'angle') return 'θ'
  return input.field[0]
}

/** The motion bar stays at the original location during the gesture. Only
 * the preview moves. Commit the release value once, even for a slow frame. */
export function PointScrub({ inspector, id, mark, source, fields, preview, proposal, apply, edit }: Props) {
  const gripHint = useGripHint()
  const highlight = inspector?.highlight
  useEffect(() => () => highlight?.(), [highlight])
  const gesture = useRef<Gesture | undefined>(undefined)
  const [trial, setTrial] = useState<Trial>()
  const next = useMemo(() => (trial?.dsl ? { dsl: trial.dsl, ids: [id] } : undefined), [trial, id])
  const { error, clipped } = useMathProposal(mark, next, preview, t('이 값으로는 작도할 수 없습니다.'))
  const shown = useMemo(() => !trial && proposal && readSource(proposal.dsl), [trial, proposal])
  function cancel() {
    gesture.current = undefined
    setTrial(undefined)
  }
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (!gesture.current || e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      cancel()
    }
    window.addEventListener('keydown', escape, true)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('keydown', escape, true)
      window.removeEventListener('blur', cancel)
    }
  }, [])
  function sample(e: Pointer, g: Gesture): Trial {
    const dx = Math.trunc((e.clientX - g.start) / 2)
    if (dx) g.moved = true
    const { index } = g,
      field = fields[index]
    const value = offsetControl(field, field.value, dx, e)
    if (value === trial?.value && trial.index === index) return trial
    try {
      const raw = fields.map((_, i) => (i === index ? String(value) : undefined))
      return { index, value, dsl: writeControlValues(source, fields, raw) }
    } catch (e) {
      return { index, value, problem: (e as Error).message }
    }
  }
  return (
    <div
      {...gripHint.events}
      className={inspector ? 'mc-linked-values' : 'mc-point-values'}
      style={inspector ? undefined : { width: scrubWidth(fields.length) }}
    >
      {fields.map((field, index) => {
        const active = trial?.index === index
        const n = active ? trial.value : shown ? displayedControl(shown, field) : field.value
        const text = Number(n.toPrecision(field.unit === '°' ? 4 : 5)) + (field.unit ?? '')
        const problem = active && (trial.problem || (clipped ? t('놓으면 여백을 확인합니다.') : error))
        return (
          <button
            key={keyOf(field.input)}
            type="button"
            className={inspector ? 'mc-linked-value' : 'mc-point-value'}
            data-ui-hint={
              inspector ? t('{0} · 좌우로 끌기 · 클릭해서 입력 · Shift 10배 · Alt 미세 조정', field.name) : undefined
            }
            onPointerEnter={() => {
              if (highlight && field.input.owner !== '@' && field.input.owner !== id) highlight(field.input.owner)
            }}
            onPointerLeave={() => highlight?.()}
            data-property-name={inspector ? field.name : undefined}
            data-property-value={inspector ? text : undefined}
            data-property-kind={inspector ? 'number' : undefined}
            data-active={active || undefined}
            data-invalid={!!problem || undefined}
            aria-label={t('{0}{1}{2} 조절', id, (inspector ? t(' 연결값 · ') : ' '), field.name)}
            aria-description={t('{0} · 좌우로 끌기 · 클릭해서 입력 · Shift 10배 · Alt 미세 조정', text)}
            data-value={Number(n.toPrecision(9)) + (field.unit ?? '')}
            onPointerDown={(e) => {
              if (e.button !== 0 || !e.isPrimary) return
              e.preventDefault()
              gesture.current = { pointer: e.pointerId, start: e.clientX, index, moved: false }
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              const g = gesture.current
              if (!g || e.pointerId !== g.pointer) return
              const pending = sample(e, g)
              if (g.moved) setTrial(pending)
            }}
            onPointerUp={(e) => {
              const g = gesture.current
              if (!g || e.pointerId !== g.pointer) return
              const end = sample(e, g)
              cancel()
              if (!g.moved) edit(index)
              else if (end.dsl) apply(end.dsl)
            }}
            onLostPointerCapture={cancel}
            onPointerCancel={cancel}
            onClick={(e) => {
              if (e.detail === 0) edit(index)
            }}
          >
            {inspector ? (
              <b data-wide={field.name.length > 5 || undefined}>{field.name}</b>
            ) : fields.length === 1 && !field.input.peer && !['x', 'y', 'z'].includes(field.input.field) ? (
              <MoveHorizontal aria-hidden />
            ) : (
              <b>{shortName(fields, index)}</b>
            )}
            <span>{text}</span>
            {problem && <small role="status">{problem}</small>}
          </button>
        )
      })}
      {!trial && gripHint.hint}
    </div>
  )
}
