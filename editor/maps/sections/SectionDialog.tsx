import { t } from '../../../src/i18n/index'
import { CheckBox } from '@/components/ui/check'
import { frameKoreaPins, framePins } from '../../../src/maps/map-edit'
import { koreaPaths } from '../../../src/maps/korea-map'
import { worldPaths } from '../../../src/maps/world-map'
import { useMemo, useState } from 'react'
import { ArrowLeftRight, ArrowRight } from 'lucide-react'
import type { FigureGroupMark } from '../../../src/types'
import { sectionSheet, type SectionOptions, type SectionSelection } from '../../../src/maps/sections/layout'
import { ElevationDialog, type ProfileInput } from '../../charts/elevation/ElevationDialog'
import { elevationValue } from '../../../src/charts/elevation/profile'
import type { Studio } from '../useMapStudio'
import './section.css'

type Props = {
  s: Studio
  selection: SectionSelection
  creating?: boolean
  apply: (group: FigureGroupMark) => void
}
const sides = [
  ['top', t('위')],
  ['bottom', t('아래')],
  ['right', t('오른쪽')],
] as const

export function SectionDialog({ s, selection: q, creating, apply }: Props) {
  const { m, page } = s
  const box = creating
    ? { x: 0.015 * page.width, y: 0.015 * page.height, width: 0.97 * page.width, height: 0.97 * page.height }
    : { x: m.x, y: m.y, width: m.width, height: m.height }
  const [place, choose] = useState<SectionOptions['place']>(
    m.height > m.width && box.width > 1.14 * box.height ? 'right' : 'top',
  )
  const [guides, connect] = useState(true)
  const [zoom, frame] = useState(false)
  const printed = useMemo(() => {
    if (!zoom) return { map: m, paths: s.paths }
    const ids = [q.from, q.to]
    if (m.type === 'koreaMap') {
      const map = frameKoreaPins(m, ids)
      return { map, paths: koreaPaths(map) }
    }
    const map = framePins(m, ids)
    return { map, paths: worldPaths(map) }
  }, [zoom, m, q.from, q.to, s.paths])
  const [reverse, flip] = useState(false)
  const title = (i: number) => m.pins?.[i]?.label || t('지점 {0}', (i + 1))
  const prepare = (inputs: ProfileInput) =>
    sectionSheet(printed.map, q, { ...inputs, place, reverse, guides }, box, printed.paths)
  const options = (
    <div className="el-section-options">
      <div className="el-row">
        <span>{t('단면도 위치')}</span>
        <div role="group" className="el-segment" aria-label={t('단면도 위치')}>
          {sides.map(([v, name]) => (
            <button key={v} aria-pressed={place === v} onClick={() => choose(v)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="el-section-route">
        <div className="el-row">
          <strong>{title(reverse ? q.to : q.from)}</strong>
          <ArrowRight />
          <strong>{title(reverse ? q.from : q.to)}</strong>
          <button onClick={() => flip(!reverse)}>
            <ArrowLeftRight />
            {t('방향 바꾸기')}
          </button>
        </div>
        <div className="el-row">
          <span>{t('지점 간 거리 약 {0} km', elevationValue(q.distance))}</span>
          <label>
            <CheckBox checked={zoom} onCheckedChange={frame} />
            {t('측선에 맞춤')}
          </label>
          <label>
            <CheckBox checked={guides} onCheckedChange={connect} />{t('양 끝 연결선')}
          </label>
        </div>
      </div>
    </div>
  )
  return (
    <ElevationDialog
      distance={q.distance}
      initialMode="land"
      start
      options={options}
      prepare={prepare}
      close={() => s.openSection(false)}
      apply={(next) => {
        s.feature('transect')
        apply(next.group)
      }}
    />
  )
}
