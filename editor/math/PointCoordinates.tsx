import { t } from '../../src/i18n/index'
import { usePreviewQueue } from './usePreviewQueue'
import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { Check, LocateFixed, LockKeyhole, SlidersHorizontal, X } from 'lucide-react'
import { PointPanelHeader } from './PointPanelHeader'
import { Popover } from 'radix-ui'
import { coordinates } from '../../src/math/coordinates'
import { kindTitle } from '../../src/math/edit'
import { reachedTarget, targetForPoint, type Target } from '../../src/math/motion/target'
import { keyOf, type Drive } from '../../src/math/motion/inputs'
import { controlValues, writeControlValues } from '../../src/math/motion/control-values'
import type { MathDiagramMark, Vec } from '../../src/math/types'
import type { Declaration, Source } from '../../src/math/source'
import { ControlField } from './ControlField'
import { previewMath, type Output } from './math-runtime'
import { possiblyClipped } from './frame-recovery'
import './point-coordinates.css'

export type InputMode = 'coordinates' | 'values' | 'drag'
type Props = {
  id: string
  row: Declaration
  source: Source
  drive: Drive
  output: Output
  mark: MathDiagramMark
  mode?: InputMode
  fieldIndex?: number
  settings?: ReactNode
  canPosition: boolean
  canAdjust: boolean
  set: (value?: InputMode) => void
  side: 'top' | 'bottom' | 'left' | 'right'
  offset: number
  align: 'start' | 'center' | 'end'
  preview: (draft?: Output) => void
  apply: (dsl: string) => void
}

export function PointCoordinates(props: Props) {
  const { mode, canPosition, set, id, side } = props
  const label = canPosition ? t('좌표로 이동') : t('연결값 조절')
  return (
    <Popover.Root
      open={!!mode}
      onOpenChange={(on) => set(on ? (canPosition ? 'coordinates' : 'values') : undefined)}
    >
      <Popover.Trigger asChild>
        <button type="button" className="mc-position-button" aria-label={id + ' ' + label} data-ui-hint="" aria-description={label}>
          {canPosition ? <LocateFixed aria-hidden /> : <SlidersHorizontal aria-hidden />}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="mc-position-panel"
          aria-label={id + (mode === 'drag' ? t(' 드래그 설정') : t(' 위치 입력'))}
          side={side}
          align={props.align}
          sideOffset={props.offset}
          collisionPadding={10}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            const form = e.target as HTMLElement
            const target =
              mode === 'values'
                ? form.querySelectorAll<HTMLInputElement>('input[type="text"]')[props.fieldIndex ?? 0]
                : form.querySelector<HTMLElement>(mode === 'drag' ? '.mc-drag-toggle' : 'input:enabled')
            target?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => {
            e.preventDefault()
            set()
          }}
        >
          {mode === 'drag' ? props.settings : <CoordinateEntry key={props.drive.name} {...props} />}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

type Goal = Target | { dsl: string }
type Trial =
  | { target: Goal; error: string; clipped?: boolean }
  | { target: Goal; output: Output; point: Vec; exact: boolean }
function CoordinateEntry({
  id,
  row,
  drive,
  output,
  mark,
  source,
  mode,
  canAdjust,
  canPosition,
  set,
  preview,
  apply,
}: Props) {
  const [raw, change] = useState({ x: '', y: '' })
  const [values, edit] = useState<Record<string, string | undefined>>({})
  const controls = useMemo(() => controlValues(source, id, drive), [source, id, drive])
  const [trial, record] = useState<Trial>()
  const [requested, request] = useState<Goal>()
  const frame = output.inspection.frame!
  const from = output.inspection.points[id]
  const current = coordinates(frame, output.scene).world(from)
  const adjusting = mode === 'values'
  const caption =
    drive.name === id
      ? kindTitle(row)
      : drive.held
        ? drive.caption
        : (drive.caption ?? drive.name) + (drive.inputs[0].peer ? t(' 평행이동') : t(' 연동'))
  const { target, problem } = useMemo((): { target?: Goal; problem?: string } => {
    try {
      if (adjusting) {
        const dsl = writeControlValues(
          source,
          controls,
          controls.map((c) => values[keyOf(c.input)]),
        )
        return dsl ? { target: { dsl } } : {}
      }
      return { target: targetForPoint(id, from, frame, output.scene, raw, drive.name) }
    } catch (e) {
      return { problem: (e as Error).message }
    }
  }, [id, from, frame, output.scene, raw, drive.name, adjusting, source, controls, values])
  const status = trial?.target === target ? trial : undefined
  const result = status && 'output' in status ? status : undefined
  const changed = result && result.output.dsl !== mark.dsl
  const busy = !!target && !status
  const failure = problem || (status && 'error' in status && status.error)
  // A local tangent is not a global constraint (e.g. the top of a circle).
  // Only lock a coordinate when the construction explicitly fixes its axis.
  const axis = row.kind === 'Projection' && row.positional[0]?.match(/onto\s+Axis\(\s*([xy])\s*\)/)?.[1]
  function accept(dsl: string) {
    request(undefined)
    set()
    apply(dsl)
  }
  // A worker reply and Enter can arrive in either order before React
  // paints. Resolve them together, and only for this exact input.
  useLayoutEffect(() => {
    if (requested && requested === target && changed && result.exact) accept(result.output.dsl)
  }, [requested, target, changed, result])
  usePreviewQueue(
    target,
    preview,
    (target) => ({
      start: () => previewMath(mark, 'dsl' in target ? target.dsl : target.request),
      finish: (next) => {
        const at = next.inspection.points[id]
        if (!at || !next.inspection.frame) throw Error()
        const point = coordinates(next.inspection.frame, next.scene).world(at)
        const exact = 'dsl' in target || reachedTarget(target.goal, point)
        record({ target, output: next, point, exact })
        if (next.dsl === mark.dsl) {
          preview()
          return
        }
        preview(next)
      },
      fail: (e) => {
        const clipped = 'dsl' in target && possiblyClipped(e)
        record({
          target,
          clipped,
          error: clipped
            ? t('영역이 닫히는지 확인하거나 여백을 늘려 보세요.')
            : adjusting
              ? t('이 값으로는 작도할 수 없습니다. 값을 다시 확인하세요.')
              : t('이 위치에서는 작도할 수 없습니다. 다른 좌표를 입력하세요.'),
        })
      },
    }),
    adjusting ? 0 : 140,
  )
  return (
    <form
      aria-busy={busy}
      onSubmit={(e) => {
        e.preventDefault()
        // Enter can arrive during the debounce. Never commit a projection
        // implicitly if the requested coordinates cannot both be met.
        if (busy || (changed && result.exact)) request(target)
      }}
    >
      <PointPanelHeader>
        <strong>
          {id} {adjusting ? t('연결값 조절') : t('좌표로 이동')}
        </strong>
        <small data-ui-hint={caption}>{caption}</small>
        <button type="button" data-ui-hint="" aria-description={t('닫기 (Esc)')} aria-label={t('좌표 입력 닫기')} onClick={() => set()}>
          <X />
        </button>
      </PointPanelHeader>
      {canPosition && canAdjust && (
        <div role="group" className="mc-entry-mode" aria-label={t('점 조절 방법')}>
          <button type="button" aria-pressed={!adjusting} onClick={() => set('coordinates')}>
            <LocateFixed />
            {t('좌표')}
          </button>
          <button type="button" aria-pressed={adjusting} onClick={() => set('values')}>
            <SlidersHorizontal />
            {t('연결값')}
          </button>
        </div>
      )}
      {adjusting ? (
        <div className="mc-parameter-fields">
          {controls.map((field) => {
            const key = keyOf(field.input)
            return (
              <ControlField
                key={key}
                field={field}
                raw={values[key]}
                change={(v) => {
                  request(undefined)
                  edit((prev) => (prev[key] === v ? prev : { ...prev, [key]: v }))
                }}
              />
            )
          })}
        </div>
      ) : (
        <div className="mc-position-pair">
          {(['x', 'y'] as const).map((key) => {
            const fixed = !!axis && axis !== key
            const name = key.toUpperCase()
            return (
              <label
                key={key}
                data-ui-hint={fixed ? t('{0} 좌표는 고정되어 있습니다', name) : t('숫자나 계산식 입력 · 비워 두면 자동 계산')}
              >
                <span>{name}</span>
                <input
                  type="text"
                  aria-label={t('{0} 목표 {1}', id, name)}
                  autoComplete="off"
                  spellCheck={false}
                  disabled={fixed}
                  value={raw[key]}
                  maxLength={128}
                  placeholder={String(result?.point[key] ?? current[key])}
                  onChange={(e) => {
                    request(undefined)
                    change({ ...raw, [key]: e.currentTarget.value })
                  }}
                />
                {fixed && <LockKeyhole aria-hidden />}
              </label>
            )
          })}
        </div>
      )}
      <div
        className="mc-position-info"
        aria-live="polite"
        data-alert={!!failure || (result && !result.exact) || undefined}
      >
        {failure ||
          (busy ? (
            t('위치 확인 중…')
          ) : result ? (
            <>
              {result.exact ? (changed ? t('이동할 위치') : t('현재 위치')) : changed ? t('가까운 위치') : t('이동 불가')}{' '}
              <b>
                ({result.point.x}, {result.point.y})
              </b>
            </>
          ) : adjusting ? (
            t('이름을 좌우로 끌거나 값을 직접 입력하세요.')
          ) : axis ? (
            t('잠긴 좌표는 축 위에 고정됩니다.')
          ) : (
            t('빈 좌표는 작도 조건에 맞춰 계산합니다.')
          ))}
      </div>
      <footer>
        <button type="button" onClick={() => set()}>
          {t('취소')}
        </button>
        {status && 'clipped' in status && status.clipped && 'dsl' in status.target ? (
          <button
            type="button"
            className="mc-position-apply"
            onClick={() => {
              if ('dsl' in status.target) accept(status.target.dsl)
            }}
          >
            {t('여백 확인')}
          </button>
        ) : result && !result.exact && changed ? (
          <button type="button" className="mc-position-apply" onClick={() => accept(result.output.dsl)}>
            {t('가까운 위치 적용')}
          </button>
        ) : (
          <button type="submit" className="mc-position-apply" disabled={!changed && !busy}>
            <Check />
            {t('적용')}
          </button>
        )}
      </footer>
    </form>
  )
}
