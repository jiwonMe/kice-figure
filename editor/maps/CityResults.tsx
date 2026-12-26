import { t } from '../../src/i18n/index'
import { MapPinPlus, Check } from 'lucide-react'
import type { City } from '../../src/maps/world-cities'
import type { Studio } from './useMapStudio'

export function CityResults({ s, cities, asName }: { s: Studio; cities: City[]; asName: boolean }) {
  const m = s.m
  if (m.type !== 'worldMap') return null
  if (!cities.length)
    return (
      <div className="ms-empty">
        <p>{t('일치하는 도시가 없습니다.')}</p>
        <small>{t('한글 또는 영문 이름을 입력하거나 지점 도구로 지도에 찍어 보세요.')}</small>
      </div>
    )
  return (
    <>
      {cities.map((city) => {
        const { name, english, lon, lat, country } = city
        const pin = (m.pins ?? []).findIndex((p) => p.lon === lon && p.lat === lat)
        const id = 'pin:' + pin
        const text = pin >= 0 ? t('선택') : t('{0} 추가', (asName ? t('지명으로') : t('기호로')))
        return (
          <div
            className="ms-place ms-city"
            key={lon + '/' + lat}
            data-selected={s.ids.includes(id) || undefined}
            onPointerEnter={() => s.highlight(pin >= 0 ? id : '')}
          >
            <button
              aria-label={name + ' ' + text}
              data-ui-hint="" aria-description={name + ' · ' + country + ' · ' + english + ' (' + lon + '°, ' + lat + '°)'}
              onClick={(e) => {
                s.addCity(city, asName, e.shiftKey || e.metaKey || e.ctrlKey)
                s.search.current?.select()
              }}
            >
              {pin >= 0 ? <Check /> : <MapPinPlus />}
              <span className="ms-name">
                {name}
                <small>{country}</small>
                <span>{english}</span>
              </span>
              {pin >= 0 ? <strong>{s.label(id) || t('표시됨')}</strong> : !asName ? <strong>{s.next}</strong> : null}
            </button>
          </div>
        )
      })}
    </>
  )
}
