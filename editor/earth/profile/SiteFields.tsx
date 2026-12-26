import { t as tr } from '../../../src/i18n/index'
import { ArrowDownToLine, ArrowUpDown, ListPlus, Link2, Trash2 } from 'lucide-react'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { Numeric, Section } from '../../properties/PropertyControls'
import { OffsetFields } from '../../properties/OffsetFields'
import { Toggle } from '../../properties/DialFields'
import type { TerrainProfileMark as Profile } from '../../../src/earth/profile/types'
import { maxSites, maxLevels } from '../../../src/earth/profile/types'
import { smooth, round } from '../../../src/earth/profile/geometry'
import { profileLabels, hasDot } from '../../../src/earth/profile/layout'
import { addLevel, patchSite } from '../../../src/earth/profile/edit'
import { removeSites, splitSlope } from '../../../src/earth/profile/topology'
import { siteKey, toggleMeasure } from '../../../src/earth/profile/parts'

export function SiteFields({ i, ...props }: ScienceProps<Profile> & { i: number }) {
  const fields = controls(props),
    { num, toggle, change } = fields
  const { mark: m, selectPart, base, update } = props,
    p = m.points[i]
  const fs = m.fontSize ?? 21
  const neighbors = m.points,
    datum = m.datum ?? 0
  const lo = i ? neighbors[i - 1].at : 0,
    hi = i < neighbors.length - 1 ? neighbors[i + 1].at : 1
  const path = ['points', i]
  const attached = m.levels?.findIndex((l) => l.site === p.id) ?? -1
  const labels = profileLabels(m)
  const caption = (key: 'label' | 'note' | 'measure', title: string) => {
    const label = labels.find((n) => n.path[0] === 'points' && n.path[1] === i && n.path[2] === key)
    const value = key === 'measure' ? p.measure?.label : p[key]
    const full = key === 'measure' ? [...path, key, 'label'] : [...path, key]
    return (
      <OffsetFields
        fields={fields}
        p={full}
        fs={fs}
        label={title}
        value={value}
        dx={label?.dx}
        dy={label?.dy}
        leader
      />
    )
  }
  const tip = (side: 'incoming' | 'outgoing', label: string) => {
    const h = p[side] ?? smooth
    return (['run', 'rise'] as const).map((k) => (
      <Numeric
        key={side + k}
        name={label + (k === 'run' ? tr(' 폭 %') : tr(' 높이 %'))}
        bounds={[0, 100, 0.5]}
        value={+((h[k] ?? 0) * 100).toFixed(4)}
        change={(v, t) =>
          update(
            [[[...base, ...path, side], { ...h, [k]: round(v / 100) }]],
            t ?? JSON.stringify([...base, ...path, side, k]),
          )
        }
      />
    ))
  }
  return (
    <Section name={tr('{0} 지점', p.id)}>
      <Numeric
        name={tr('가로 위치 %')}
        value={+(p.at * 100).toFixed(6)}
        bounds={[
          i ? Math.min(p.at, lo + 0.0001) * 100 : 0,
          i + 1 < neighbors.length ? Math.max(p.at, hi - 0.0001) * 100 : 100,
          0.1,
        ]}
        change={(v, t) =>
          update([[[...base, ...path, 'at'], round(v / 100)]], t ?? JSON.stringify([...base, ...path, 'at']))
        }
      />
      {num([...path, 'elevation'], tr('고도'), 0, datum, m.ceiling, m.ceiling - datum > 100 ? 1 : 0.01)}
      {caption('label', tr('지점 이름'))}
      {caption('note', tr('관측값'))}
      {toggle([...path, 'dot'], tr('점 표시'), hasDot(m, i))}
      <div className="science-row">
        <button
          disabled={attached < 0 && (m.levels?.length ?? 0) >= maxLevels}
          aria-pressed={attached >= 0}
          data-ui-hint="" aria-description={attached >= 0 ? tr('연결된 고도선 지우기') : tr('지점까지 가로 고도선 긋기')}
          onClick={() =>
            change(
              attached >= 0 ? { ...m, levels: m.levels!.filter((_, j) => j !== attached) } : addLevel(m, p.id),
            )
          }
        >
          <Link2 />
          {tr('고도선')}
        </button>
        <button
          disabled={p.elevation <= datum}
          aria-pressed={p.measure?.kind === 'drop'}
          data-ui-hint="" aria-description={tr('지점에서 지면까지 수선')}
          onClick={() => change(toggleMeasure(m, [i], 'drop'))}
        >
          <ArrowDownToLine />
          {tr('수선')}
        </button>
        <button
          disabled={p.elevation <= datum}
          aria-pressed={p.measure?.kind === 'dimension'}
          data-ui-hint="" aria-description={tr('높이 치수선')}
          onClick={() => change(toggleMeasure(m, [i], 'dimension'))}
        >
          <ArrowUpDown />
          {tr('치수')}
        </button>
      </div>
      {p.measure && (
        <>
          {caption('measure', tr('높이 표기'))}
          {toggle([...path, 'measure', 'square'], tr('직각 표시'))}
          {num([...path, 'measure', 'strokeWidth'], tr('높이선 굵기'), m.guideWidth ?? fs * 0.042, 0.1, 16)}
          <p className="science-help">
            {tr('{고도}는 지점의 고도, {높이}는 기준면과의 차이를 표시합니다.')}
          </p>
        </>
      )}
      <details className="science-detail">
        <summary>{tr('곡선 손잡이')}</summary>
        {i > 0 && tip('incoming', tr('왼쪽'))}
        {i + 1 < neighbors.length && tip('outgoing', tr('오른쪽'))}
        <Toggle
          label={tr('수평 접선')}
          checked={(p.incoming?.rise ?? 0) === 0 && (p.outgoing?.rise ?? 0) === 0}
          onChange={(v) =>
            change(
              patchSite(m, i, {
                ...(i > 0 && { incoming: { ...(p.incoming ?? smooth), rise: v ? 0 : 1 / 3 } }),
                ...(i + 1 < neighbors.length && { outgoing: { ...(p.outgoing ?? smooth), rise: v ? 0 : 1 / 3 } }),
              }),
            )
          }
        />
      </details>
      <div className="science-row">
        <button
          disabled={neighbors.length >= maxSites}
          onClick={() => {
            const j = Math.min(i, neighbors.length - 2)
            selectPart(siteKey(j + 1), splitSlope(m, j))
          }}
        >
          <ListPlus />
          {tr('옆에 점 추가')}
        </button>
        <button disabled={neighbors.length <= 2} onClick={() => selectPart('', removeSites(m, [p.id]))}>
          <Trash2 />
          {tr('삭제')}
        </button>
      </div>
    </Section>
  )
}
