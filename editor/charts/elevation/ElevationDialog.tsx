import { t as tr, localeTag } from '../../../src/i18n/index'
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
  ['land', tr('지표 아래'), Mountain],
  ['ocean', tr('바닷물'), Waves],
  ['outline', tr('윤곽선'), ChartSpline],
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
      if (sample && !(Number(km) > 0 && Number.isFinite(Number(km)))) throw Error(tr('전체 거리를 입력하세요.'))
      const points = sample ? sampleElevation(+km) : readElevation(raw, +km)
      return { points, summary: describeProfile(points), layout: prepare({ points, mode, filledStart }) }
    } catch (e) {
      return { error: e instanceof Error ? e.message : tr('자료를 확인하세요.') }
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
      notify(tr('입력 칸에 Ctrl 또는 ⌘ + V로 붙여 넣으세요.'))
    }
  }
  const copy = async () => {
    if (!points) return
    try {
      await navigator.clipboard.writeText(tr('거리(km)\t고도(m)\n{0}', lines(points)))
      notify(tr('거리와 고도를 두 열로 복사했습니다.'))
    } catch {
      edit(lines(points))
      requestAnimationFrame(() => {
        input.current?.focus()
        input.current?.select()
      })
      notify(tr('선택한 값을 Ctrl 또는 ⌘ + C로 복사하세요.'))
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
          {source ? tr('단면 자료 편집') : tr('지도와 지형 단면도')}
          <button aria-label={tr('닫기')} onClick={close}>
            <X />
          </button>
        </DialogTitle>
        <DialogDescription>
          {tr('거리(km)와 고도(m)를 두 열로 붙여 넣으세요. 해수면 아래는 음수로 씁니다. 고도 한 열만 넣으면 등간격으로 나눕니다.')}
        </DialogDescription>
        <div className="el-body">
          <div className="el-left">
            {layout ? (
              <FigureProof label={tr('지형 단면 인쇄 미리보기')} layout={layout} report={report} />
            ) : (
              <div className="msw-proof">{tr('자료를 확인해 주세요.')}</div>
            )}
            <div className="el-summary">
              {summary && (
                <>
                  <span>{tr('{0}개 지점', points.length.toLocaleString(localeTag()))}</span>
                  <span>
                    {tr('거리 ')}<b>{elevationValue(summary.distance)} km</b>
                  </span>
                  <span>
                    {tr('최저 ')}<b>{elevationValue(summary.minimum)} m</b>
                  </span>
                  <span>
                    {tr('최고 ')}<b>{elevationValue(summary.maximum)} m</b>
                  </span>
                </>
              )}
            </div>
            <div role="group" aria-label={tr('단면 채우기')} className="el-segment">
              {elevationModes.map(([value, title, Icon]) => (
                <button key={value} aria-pressed={mode === value} onClick={() => paint(value)}>
                  <Icon />
                  {title}
                </button>
              ))}
            </div>
            <div className="el-row">
              <span>{tr('시작점과 종점')}</span>
              <div role="group" aria-label={tr('끝 지점 기호')} className="el-segment">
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
              <strong>{tr('단면 자료')}</strong>
              <button onClick={paste}>
                <ClipboardPaste />
                {tr('붙여넣기')}
              </button>
              <button disabled={!points} onClick={copy}>
                <Copy />
                {tr('복사')}
              </button>
            </div>
            <div className="el-data">
              <div>
                <span>{tr('거리 (km)')}</span>
                <span>{tr('고도 (m)')}</span>
              </div>
              <textarea
                ref={input}
                aria-label={tr('거리와 고도')}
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
                {tr('전체 거리 ')}
                <NumberInput
                  name={tr('전체 거리')}
                  value={single ? km : (summary?.distance ?? '')}
                  min={0}
                  disabled={!single}
                  preview={span}
                />{' '}
                km
              </label>
              <button onClick={() => edit(source ? lines(source) : '')}>{source ? tr('원래 값') : tr('비우기')}</button>
              <button onClick={() => edit(lines(sampleElevation(+km > 0 ? +km : distance)))}>{tr('예시 입력')}</button>
            </div>
            <div className="el-note" role="status">
              {message ||
                (single
                  ? tr('고도 한 열을 입력하면 전체 거리에 맞춰 배치합니다.')
                  : tr('거리 열의 마지막 값을 전체 거리로 사용합니다.'))}
            </div>
          </div>
        </div>
        <footer>
          <span data-error={!!error} role={error ? 'alert' : 'status'}>
            {error ||
              (illustrative
                ? tr('예시 고도입니다. 실제 지형은 직접 입력하세요.')
                : source
                  ? tr('적용하면 새 거리와 높이에 맞춰 두 축의 눈금을 다시 만듭니다.')
                  : tr('측선 지도와 단면도를 한 그룹으로 추가합니다.'))}
          </span>
          <button onClick={close}>{tr('취소')}</button>
          <button className="el-apply" disabled={!canApply} onClick={() => layout && canApply && apply(layout)}>
            <Check />
            {source ? tr('적용') : illustrative ? tr('예시로 만들기') : tr('단면도 만들기')}
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
