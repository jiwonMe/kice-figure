import { NumberInput } from '@/components/ui/number-input'
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, ClipboardPaste, Copy, Mountain, Waves, ChartSpline, X } from 'lucide-react'
import { describeProfile, readElevation, sampleElevation } from '../../../src/charts/elevation/data'
import { elevationValue, type ElevationInk } from '../../../src/charts/elevation/profile'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog'
import { FigureProof, type ProofLayout } from '../../components/FigureProof'
import './elevation.css'

export type ProfileInput = { points: Point[]; mode: ElevationInk; filledStart: boolean }
type Props<T extends ProofLayout> = {
  source?: Point[]
  distance: number
  initialMode: ElevationInk
  start?: boolean
  options?: ReactNode
  prepare: (data: ProfileInput) => T
  close: () => void
  apply: (result: T) => void
}

const lines = (points: Point[]) => points.map(({ x, y }) => x + '\t' + y).join('\n')
export const elevationModes = [
  ['land', '지표 아래', Mountain],
  ['ocean', '바닷물', Waves],
  ['outline', '윤곽선', ChartSpline],
] as const

export function ElevationDialog<T extends ProofLayout>({
  source,
  distance,
  initialMode,
  start,
  options,
  prepare,
  close,
  apply,
}: Props<T>) {
  const [mode, paint] = useState(initialMode)
  const [filledStart, fill] = useState(!!start)
  const [raw, write] = useState(() => (source ? lines(source) : ''))
  const [km, span] = useState(String(distance))
  const [done, finish] = useState<{ layout: T; error?: string }>()
  const input = useRef<HTMLTextAreaElement>(null)
  const report = useCallback((layout: T, error?: string) => finish({ layout, error }), [])
  const [message, notify] = useState('')
  const edit = (v: string) => {
    notify('')
    write(v)
  }
  const sample = !raw.trim() && !source
  const illustrative = sample || raw === lines(sampleElevation(+km > 0 ? +km : distance))
  const view = useMemo(() => {
    try {
      if (sample && !(Number(km) > 0 && Number.isFinite(Number(km)))) throw Error('전체 거리를 입력하세요.')
      const points = sample ? sampleElevation(+km) : readElevation(raw, +km)
      return { points, summary: describeProfile(points), layout: prepare({ points, mode, filledStart }) }
    } catch (e) {
      return { error: e instanceof Error ? e.message : '자료를 확인하세요.' }
    }
  }, [sample, km, raw, mode, filledStart, prepare])
  const { points, summary, layout } = view
  const error = view.error || (done && done.layout === layout ? done.error : undefined)
  const canApply = !!layout && !error && done?.layout === layout
  const single = sample || !/[\t,;]|\d * +[−+\d.-]/.test(raw.trim())
  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText()
      if (!t.trim()) throw Error()
      edit(t)
    } catch {
      input.current?.focus()
      input.current?.select()
      notify('입력 칸에 Ctrl 또는 ⌘ + V로 붙여 넣으세요.')
    }
  }
  const copy = async () => {
    if (!points) return
    try {
      await navigator.clipboard.writeText('거리(km)\t고도(m)\n' + lines(points))
      notify('거리와 고도를 두 열로 복사했습니다.')
    } catch {
      edit(lines(points))
      requestAnimationFrame(() => {
        input.current?.focus()
        input.current?.select()
      })
      notify('선택한 값을 Ctrl 또는 ⌘ + C로 복사하세요.')
    }
  }
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent
        className="elevation-dialog"
        onEscapeKeyDown={(e) => {
          if (e.target instanceof Element && e.target.matches('.number-entry:focus')) e.preventDefault()
        }}
        showCloseButton={false}
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        <DialogTitle>
          <Mountain />
          {source ? '단면 자료 편집' : '지도와 지형 단면도'}
          <button aria-label="닫기" onClick={close}>
            <X />
          </button>
        </DialogTitle>
        <DialogDescription>
          거리(km)와 고도(m)를 두 열로 붙여 넣으세요. 해수면 아래는 음수로 씁니다. 고도 한 열만 넣으면 등간격으로
          나눕니다.
        </DialogDescription>
        <div className="el-body">
          <div className="el-left">
            {layout ? (
              <FigureProof label="지형 단면 인쇄 미리보기" layout={layout} report={report} />
            ) : (
              <div className="msw-proof">자료를 확인해 주세요.</div>
            )}
            <div className="el-summary">
              {summary && (
                <>
                  <span>{points.length.toLocaleString()}개 지점</span>
                  <span>
                    거리 <b>{elevationValue(summary.distance)} km</b>
                  </span>
                  <span>
                    최저 <b>{elevationValue(summary.minimum)} m</b>
                  </span>
                  <span>
                    최고 <b>{elevationValue(summary.maximum)} m</b>
                  </span>
                </>
              )}
            </div>
            <div role="group" aria-label="단면 채우기" className="el-segment">
              {elevationModes.map(([value, title, Icon]) => (
                <button key={value} aria-pressed={mode === value} onClick={() => paint(value)}>
                  <Icon />
                  {title}
                </button>
              ))}
            </div>
            <div className="el-row">
              <span>시작점과 종점</span>
              <div role="group" aria-label="끝 지점 기호" className="el-segment">
                <button aria-pressed={!filledStart} onClick={() => fill(false)}>
                  ○ — ○
                </button>
                <button aria-pressed={filledStart} onClick={() => fill(true)}>
                  ● — ○
                </button>
              </div>
            </div>
            {options}
          </div>
          <div className="el-right">
            <div className="el-row">
              <strong>단면 자료</strong>
              <button onClick={paste}>
                <ClipboardPaste />
                붙여넣기
              </button>
              <button disabled={!points} onClick={copy}>
                <Copy />
                복사
              </button>
            </div>
            <div className="el-data">
              <div>
                <span>거리 (km)</span>
                <span>고도 (m)</span>
              </div>
              <textarea
                ref={input}
                aria-label="거리와 고도"
                placeholder={'0\t120\n500\t840\n1000\t−1200'}
                value={raw}
                spellCheck={false}
                onChange={(e) => edit(e.target.value)}
                onFocus={(e) => {
                  if (source) e.target.select()
                }}
              />
            </div>
            <div className="el-row">
              <label>
                전체 거리{' '}
                <NumberInput
                  name="전체 거리"
                  value={single ? km : (summary?.distance ?? '')}
                  min={0}
                  disabled={!single}
                  preview={span}
                />{' '}
                km
              </label>
              <button onClick={() => edit(source ? lines(source) : '')}>{source ? '원래 값' : '비우기'}</button>
              <button onClick={() => edit(lines(sampleElevation(+km > 0 ? +km : distance)))}>예시 입력</button>
            </div>
            <div className="el-note" role="status">
              {message ||
                (single
                  ? '고도 한 열을 입력하면 전체 거리에 맞춰 배치합니다.'
                  : '거리 열의 마지막 값을 전체 거리로 사용합니다.')}
            </div>
          </div>
        </div>
        <footer>
          <span data-error={!!error} role={error ? 'alert' : 'status'}>
            {error ||
              (illustrative
                ? '예시 고도입니다. 실제 지형은 직접 입력하세요.'
                : source
                  ? '적용하면 새 거리와 높이에 맞춰 두 축의 눈금을 다시 만듭니다.'
                  : '측선 지도와 단면도를 한 그룹으로 추가합니다.')}
          </span>
          <button onClick={close}>취소</button>
          <button className="el-apply" disabled={!canApply} onClick={() => layout && canApply && apply(layout)}>
            <Check />
            {source ? '적용' : illustrative ? '예시로 만들기' : '단면도 만들기'}
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
