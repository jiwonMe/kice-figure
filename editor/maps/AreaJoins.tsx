import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { ChevronDown, Unlink } from 'lucide-react'
import { atlasAreas, borderingAreas, type AtlasArea, type WorldMapMark } from '../../src/maps/world-map'
import type { Studio } from './useMapStudio'

const areas = (Object.keys(atlasAreas) as AtlasArea[]).sort((a, b) =>
  atlasAreas[a].localeCompare(atlasAreas[b], 'ko'),
)

export function AreaJoins({ s, m }: { s: Studio; m: WorldMapMark }) {
  const id = s.ids.length === 1 && s.regions.length === 1 ? s.regions[0] : undefined
  const current = m.joins ?? []
  if (!id && !current.length) return null
  const near = id ? borderingAreas(id) : []
  const available = areas.filter((area) => !current.some((j) => j.area === area))
  const related = available.filter((area) => near.includes(area))
  const others = available.filter((area) => !near.includes(area))
  const option = (area: AtlasArea) => (
    <option key={area} value={area}>
      {atlasAreas[area]}
    </option>
  )
  const remove = (area: AtlasArea) => {
    const joins = current.filter((j) => j.area !== area)
    s.change({ ...m, joins: joins.length ? joins : undefined })
  }
  const add = (area: AtlasArea) => {
    if (!id || !available.includes(area)) return
    s.change({ ...m, joins: [...current, { id, area }] })
    s.feature('background')
  }
  return (
    <details className="ms-detail ms-joins">
      <summary>
        <ChevronDown />
        {t('별도 구역 함께 칠하기')}
        <small>
          {current.length ? t('{0}개 연결', current.length) : related.length ? t('인접 {0}곳', related.length) : ''}
        </small>
      </summary>
      <small>{t('이 지도에서만 같은 음영을 쓰고 맞닿은 경계선을 지웁니다. 자료의 기준에 맞춰 선택하세요.')}</small>
      {id && available.length > 0 ? (
        <div className="ms-row">
          <SearchSelect aria-label={t('같이 칠할 별도 구역')} value="" onValueChange={(next) => add(next as AtlasArea)}>
            <option value="" disabled>
              {t('{0}와 함께 칠할 구역…', s.title(id))}
            </option>
            {!!related.length && <optgroup label={t('경계를 맞댄 구역')}>{related.map(option)}</optgroup>}
            {!!others.length && <optgroup label={t('그 밖의 구역')}>{others.map(option)}</optgroup>}
          </SearchSelect>
        </div>
      ) : (
        !id && <small>{t('구역을 더하려면 국가 한 곳을 선택하세요.')}</small>
      )}
      {current.map(({ id: target, area }) => (
        <div className="ms-row" key={area}>
          <button className="ms-field" onClick={() => s.select([target])}>
            {s.title(target)} + {atlasAreas[area]}
          </button>
          <button aria-label={t('{0} 연결 해제', atlasAreas[area])} data-ui-hint="" aria-description={t('따로 칠하기')} onClick={() => remove(area)}>
            <Unlink />
          </button>
        </div>
      ))}
    </details>
  )
}
