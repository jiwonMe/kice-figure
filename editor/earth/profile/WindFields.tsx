import { t as tr } from '../../../src/i18n/index'
import { ArrowLeft, ArrowRight, RefreshCw, Trash2, Wind } from 'lucide-react'
import type { TerrainProfileMark as Profile } from '../../../src/earth/profile/types'
import { automaticWind, clearWind } from '../../../src/earth/profile/wind-edit'
import { windSpans, type Flow } from '../../../src/earth/profile/flow'
import { profileGeometry, round } from '../../../src/earth/profile/geometry'
import { patchSite } from '../../../src/earth/profile/edit'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { Numeric, Section } from '../../properties/PropertyControls'
import { Toggle } from '../../properties/DialFields'

export function WindFields({ arrow, ...props }: ScienceProps<Profile> & { arrow?: Flow }) {
  const { mark: m, base, update, selectPart } = props
  const { num, toggle, set, clear, change } = controls(props)
  const wind = m.wind,
    fs = m.fontSize ?? 21
  const own = m.points.some((p) => p.arrows)
  const gap = wind?.gap ?? fs * 0.48
  const each = (a: Flow) => {
    const key = a.i
    const spans = windSpans(m, profileGeometry(m), key)
    const selected = spans[a.j]
    const field = (property: 'gap' | 'start' | 'end', label: string) => {
      const units = property === 'gap' ? 1 : 100
      const lo = a.i === a.last && property === 'end' ? Math.min(a.end * 100, a.start * 100 + 0.01) : 0
      const hi =
        property === 'gap'
          ? 300
          : a.i === a.last && property === 'start'
            ? Math.max(a.start * 100, a.end * 100 - 0.01)
            : 100
      return (
        <Numeric
          value={+(a[property] * units).toFixed(4)}
          name={label}
          bounds={[lo, hi, 0.1]}
          change={(v, t) => {
            const arrows = spans.map((s, i) => (i === a.j ? { ...s, [property]: round(v / units) } : s))
            const span = arrows[a.j]
            if (a.i + span.start >= a.last + span.end) return
            update([[[...base, 'points', key, 'arrows'], arrows]], t ?? 'wind-' + key + '-' + a.j + '-' + property)
          }}
        />
      )
    }
    return (
      <Section name={tr('{0}–{1} 구간의 바람', m.points[key].id, m.points[a.last + 1].id)}>
        {field('gap', tr('지표 간격'))}
        {field('start', tr('왼쪽 끝 %'))}
        {field('end', tr('오른쪽 끝 %'))}
        <div className="science-row">
          <button
            disabled={selected.gap === undefined}
            onClick={() =>
              change(
                patchSite(m, key, {
                  arrows: spans.map((a, j) => (j === arrow?.j ? { ...a, gap: undefined } : a)),
                }),
              )
            }
          >
            <RefreshCw />
            {tr('기본 간격')}
          </button>
          <button onClick={() => selectPart('', clearWind(m, key, a.j))}>
            <Trash2 />
            {tr('화살표 삭제')}
          </button>
        </div>
      </Section>
    )
  }
  return (
    <>
      {arrow && each(arrow)}
      <Section name={tr('공기 이동')}>
        <Toggle
          label={tr('바람 표시')}
          checked={!!wind}
          onChange={(v) => (v ? set(['wind'], { direction: 'right' }) : clear(['wind']))}
        />
        {wind && (
          <>
            <div className="science-row">
              <button aria-pressed={wind.direction === 'left'} onClick={() => set(['wind', 'direction'], 'left')}>
                <ArrowLeft />
                {tr('왼쪽으로')}
              </button>
              <button
                aria-pressed={wind.direction === 'right'}
                onClick={() => set(['wind', 'direction'], 'right')}
              >
                <ArrowRight />
                {tr('오른쪽으로')}
              </button>
            </div>
            {num(['wind', 'gap'], tr('기본 간격'), gap, 0, 300)}
            {num(['wind', 'headSize'], tr('화살촉 길이'), fs * 0.48, 0.1, 120)}
            {num(['wind', 'strokeWidth'], tr('화살표 굵기'), m.guideWidth ?? fs * 0.042, 0.1, 12)}
            {toggle(['wind', 'divide'], tr('고도선에서 자동 분할'))}
            {own && (
              <>
                <p className="science-help">{tr('직접 배치한 구간은 자동 분할에서 제외됩니다.')}</p>
                <div className="science-row">
                  <button
                    onClick={() =>
                      change({
                        ...m,
                        points: m.points.map((p) =>
                          p.arrows ? { ...p, arrows: p.arrows.map(({ gap, ...a }) => a) } : p,
                        ),
                      })
                    }
                  >
                    <Wind />
                    {tr('간격 통일')}
                  </button>
                  <button
                    data-ui-hint="" aria-description={tr('직접 정한 화살표를 지우고 자동으로 배치')}
                    onClick={() => selectPart('', automaticWind(m))}
                  >
                    <RefreshCw />
                    {tr('자동 배치')}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </Section>
    </>
  )
}
