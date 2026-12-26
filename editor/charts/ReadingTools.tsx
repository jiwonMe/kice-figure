import { t } from '../../src/i18n/index'
import { ScanLine, Minus, MoveVertical } from 'lucide-react'
import { plotLabels, pointNames, pointName, type PointNames } from '../../src/charts/plot-points'
import { signalLayout } from '../../src/charts/signal-geometry'
import { addReading } from '../../src/charts/readings'
import type { SignalPlotMark, SignalTick } from '../../src/charts/signal-types'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu'
import { Pick, Toggle } from '../properties/DialFields'
import { controls, type ScienceProps } from '../properties/ScienceFields'
import type { Path } from '../model'

export function ReadingMenu({
  mark,
  edit,
}: {
  mark: SignalPlotMark
  edit: (key: string, next: SignalPlotMark) => void
}) {
  if (!mark.series.some((s) => s.kind !== 'curve' || !s.markersOnly) || (mark.xAxis.hidden && mark.yAxis.hidden))
    return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button data-ui-hint="" aria-description={t('눈금을 끌어 그래프와 만나는 지점 찾기')} aria-label={t('교점 읽기')}>
          <ScanLine />
          <span>{t('교점 읽기')}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="selection-menu">
        {(['xAxis', 'yAxis'] as const).map(
          (axis) =>
            !mark[axis].hidden && (
              <DropdownMenuItem
                key={axis}
                onSelect={() => {
                  const { key, next } = addReading(mark, axis)
                  edit(key, next)
                }}
              >
                {axis === 'xAxis' ? (
                  <>
                    <MoveVertical />
                    {t('X값 고정 · 세로 점선')}
                  </>
                ) : (
                  <>
                    <Minus />
                    {t('Y값 고정 · 가로 점선')}
                  </>
                )}
              </DropdownMenuItem>
            ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ReadingFields({
  props,
  path,
  tick,
}: {
  props: ScienceProps<SignalPlotMark>
  path: Path
  tick: SignalTick
}) {
  const { mark: m } = props
  const { set, clear, toggle, num } = controls(props)
  const r = tick.reading,
    p = [...path, 'reading']
  const fs = m.fontSize ?? 26
  const list = m.series.filter((s) => s.kind !== 'curve' || !s.markersOnly)
  if (!list.length && !r) return null
  const hits = r ? signalLayout(m).readings.get(tick)?.hits : undefined
  const marks = hits?.slice(0, 12) ?? []
  const names = Object.keys(pointNames) as PointNames[]
  const caption = (mode: PointNames, i: number) =>
    mode === 'coords' ? '({x}, {y})' : pointName(mode, i, { x: 0, y: 0 })
  const selected = !r?.markers
    ? 'none'
    : (names.find((mode) => r.markers!.every((q, i) => q.text === caption(mode, i))) ?? 'manual')
  return (
    <>
      <Toggle
        label={t('교점 읽기')}
        checked={!!r}
        onChange={(v) =>
          v ? set(p, { dot: fs * 0.145, dash: [fs * 0.18, fs * 0.115], strokeWidth: fs * 0.04 }) : clear(p)
        }
      />
      {r && (
        <>
          <div className="plot-reading-values">
            {hits?.length ? (
              hits.slice(0, 12).map(({ value, series }, i) => (
                <div key={i}>
                  <span>{series.id}</span>
                  <span>X {+value.x.toPrecision(5)}</span>
                  <span>Y {+value.y.toPrecision(5)}</span>
                </div>
              ))
            ) : (
              <p>{t('선과 만나는 곳이 없습니다. 축 위의 손잡이를 끌어 보세요.')}</p>
            )}
            {hits && hits.length > 12 && <p>{t('외 {0}개', hits.length - 12)}</p>}
          </div>
          <Pick
            label={t('읽을 계열')}
            value={r.series ?? ''}
            options={[['', t('모든 계열')], ...list.map((s) => [s.id, s.id] as [string, string])]}
            change={(v) => (v ? set([...p, 'series'], v) : clear([...p, 'series']))}
          />
          {(!!marks.length || !!r.markers) && (
            <Pick
              label={t('교점 이름')}
              value={selected}
              options={[...(selected === 'manual' ? ['manual'] : []), ...names]
                .filter((v) => marks.length || v === 'none' || v === selected)
                .map((k) => [k, k === 'manual' ? t('직접 편집') : t(pointNames[k as PointNames])])}
              change={(key) => {
                if (key === 'manual') return
                if (key === 'none') return clear([...p, 'markers'])
                if (!marks.length) return
                const coords = marks.map((q) => q.value)
                const labels = plotLabels(coords, (_, i) => marks[i].point, fs, key as PointNames)
                set(
                  [...p, 'markers'],
                  labels.map((label, i) => ({ ...label, ...r.markers?.[i], text: caption(key as PointNames, i) })),
                )
              }}
            />
          )}
          {toggle([...p, 'nearest'], t('가장 가까운 교점만'))}
          {toggle([...p, 'project'], t('반대쪽 축까지 투영'))}
          {r.project && (!!r.labels || !!hits?.length) && (
            <Toggle
              label={t('교점 값 표시')}
              checked={!!r.labels}
              onChange={(v) =>
                v
                  ? set(
                      [...p, 'labels'],
                      hits!.slice(0, 12).map((hit) => ({ text: hit.dx ? '{y}' : '{x}' })),
                    )
                  : clear([...p, 'labels'])
              }
            />
          )}
          {num([...p, 'dot'], t('교점 반지름'), 0, 0, 30)}
          {num([...p, 'strokeWidth'], t('점선 굵기'), 0.91, 0.05, 20)}
          {tick.label?.text !== '{value}' && (
            <div className="science-row">
              <button onClick={() => set([...path, 'label'], { ...tick.label, text: '{value}' })}>
                {t('눈금 값 자동 표시')}
              </button>
            </div>
          )}
        </>
      )}
    </>
  )
}
