import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, LocateFixed, LockKeyhole, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import { coordinates } from '../../src/math/coordinates'
import { kindTitle } from '../../src/math/edit'
import { reachedTarget, targetForPoint, type Target } from '../../src/math/motion/target'
import type { Drive } from '../../src/math/motion/inputs'
import type { MathDiagramMark, Vec } from '../../src/math/types'
import type { Declaration } from '../../src/math/source'
import { loadMath, type Output } from './math-runtime'
import './point-coordinates.css'

type Props = {
  id: string
  row: Declaration
  drive: Drive
  output: Output
  mark: MathDiagramMark
  open: boolean
  set: (value: boolean) => void
  side: 'top' | 'bottom'
  align: 'start' | 'center' | 'end'
  preview: (draft?: Output) => void
  apply: (dsl: string) => void
}

export function PointCoordinates(props: Props) {
  const { open, set, id, side } = props
  return (
    <Popover.Root open={open} onOpenChange={set}>
      <Popover.Trigger asChild>
        <button type="button" className="mc-position-button" aria-label={id + ' 좌표로 이동'} title="좌표로 이동">
          <LocateFixed aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="mc-position-panel"
          aria-label={id + ' 위치 입력'}
          side={side}
          align={props.align}
          sideOffset={7}
          collisionPadding={10}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            const form = e.target as HTMLElement
            form.querySelector<HTMLInputElement>('input:enabled')?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => {
            e.preventDefault()
            set(false)
          }}
        >
          <CoordinateEntry {...props} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

type Trial = { target: Target; error: string } | { target: Target; output: Output; point: Vec; exact: boolean }
function CoordinateEntry({ id, row, drive, output, mark, set, preview, apply }: Props) {
  const [raw, change] = useState({ x: '', y: '' })
  const [trial, record] = useState<Trial>()
  const enter = useRef<Target | undefined>(undefined)
  const frame = output.inspection.frame!
  const from = output.inspection.points[id]
  const current = coordinates(frame, output.scene).world(from)
  const caption =
    drive.name === id
      ? kindTitle(row)
      : (drive.caption ?? drive.name) + (drive.inputs[0].peer ? ' 평행이동' : ' 연동')
  const { target, problem } = useMemo(() => {
    try {
      return { target: targetForPoint(id, from, frame, output.scene, raw, drive.name) }
    } catch (e) {
      return { problem: (e as Error).message }
    }
  }, [id, from, frame, output.scene, raw, drive.name])
  const status = trial?.target === target ? trial : undefined
  const result = status && 'output' in status ? status : undefined
  const changed = result && result.output.dsl !== mark.dsl
  const busy = !!target && !status
  const failure = problem || (status && 'error' in status && status.error)
  // A local tangent is not a global constraint (e.g. the top of a circle).
  // Only lock a coordinate when the construction explicitly fixes its axis.
  const axis = row.kind === 'Projection' && row.positional[0]?.match(/onto\s+Axis\(\s*([xy])\s*\)/)?.[1]
  function accept(dsl: string) {
    enter.current = undefined
    set(false)
    apply(dsl)
  }
  useEffect(() => {
    if (!target) return
    let cancelled = false
    const timer = setTimeout(() => {
      loadMath(mark, false, false, target.request)
        .then((next) => {
          if (cancelled) return
          const at = next.inspection.points[id]
          if (!at || !next.inspection.frame) throw Error()
          const point = coordinates(next.inspection.frame, next.scene).world(at)
          const exact = reachedTarget(target.goal, point)
          record({ target, output: next, point, exact })
          if (next.dsl === mark.dsl) return
          if (enter.current === target && exact) accept(next.dsl)
          else preview(next)
        })
        .catch(() => {
          if (!cancelled) record({ target, error: '이 위치에서는 작도할 수 없습니다. 다른 좌표를 입력하세요.' })
        })
    }, 160)
    return () => {
      cancelled = true
      clearTimeout(timer)
      preview(undefined)
    }
  }, [target, id, mark.width, mark.dsl, preview])
  return (
    <form
      aria-busy={busy}
      onSubmit={(e) => {
        e.preventDefault()
        // Enter can arrive during the debounce. Never commit a projection
        // implicitly if the requested coordinates cannot both be met.
        if (busy) enter.current = target
        if (changed && result.exact) accept(result.output.dsl)
      }}
    >
      <header>
        <strong>{id} 좌표로 이동</strong>
        <small title={caption}>{caption}</small>
        <button type="button" title="닫기 (Esc)" aria-label="좌표 입력 닫기" onClick={() => set(false)}>
          <X />
        </button>
      </header>
      <div className="mc-position-pair">
        {(['x', 'y'] as const).map((key) => {
          const fixed = !!axis && axis !== key
          const name = key.toUpperCase()
          return (
            <label
              key={key}
              title={fixed ? name + ' 좌표는 고정되어 있습니다' : '숫자나 계산식 입력 · 비워 두면 자동 계산'}
            >
              <span>{name}</span>
              <input
                type="text"
                aria-label={id + ' 목표 ' + name}
                autoComplete="off"
                spellCheck={false}
                disabled={fixed}
                value={raw[key]}
                maxLength={128}
                placeholder={String(result?.point[key] ?? current[key])}
                onChange={(e) => {
                  enter.current = undefined
                  change({ ...raw, [key]: e.currentTarget.value })
                }}
              />
              {fixed && <LockKeyhole aria-hidden />}
            </label>
          )
        })}
      </div>
      <div
        className="mc-position-info"
        aria-live="polite"
        data-alert={!!failure || (result && !result.exact) || undefined}
      >
        {failure ||
          (busy ? (
            '위치 확인 중…'
          ) : result ? (
            <>
              {result.exact ? (changed ? '이동할 위치' : '현재 위치') : changed ? '가까운 위치' : '이동 불가'}{' '}
              <b>
                ({result.point.x}, {result.point.y})
              </b>
            </>
          ) : axis ? (
            '잠긴 좌표는 축 위에 고정됩니다.'
          ) : (
            '빈 좌표는 작도 조건에 맞춰 계산합니다.'
          ))}
      </div>
      <footer>
        <button type="button" onClick={() => set(false)}>
          취소
        </button>
        {result && !result.exact && changed ? (
          <button type="button" className="mc-position-apply" onClick={() => accept(result.output.dsl)}>
            가까운 위치 적용
          </button>
        ) : (
          <button type="submit" className="mc-position-apply" disabled={!changed && !busy}>
            <Check />
            적용
          </button>
        )}
      </footer>
    </form>
  )
}
