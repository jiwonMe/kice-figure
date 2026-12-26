import { t } from '../../../src/i18n/index'
import { useState } from 'react'
import { ChevronDown, Mountain } from 'lucide-react'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import type { IsolineMapMark as Field, ObservationGrid } from '../../../src/earth/isoline/types'
import { readObservation, surveyProjection } from '../../../src/earth/isoline/survey'
import { Numeric } from '../../properties/PropertyControls'
import { round } from '../../model'
import './survey.css'

const fix = (v: number) => +v.toFixed(6)
export function positionDescription(m: Field, point: Point) {
  if (!m.grid?.geo) return
  const { lon, lat } = surveyProjection(m, m.grid.geo).at(point)
  const value = readObservation(m, m.grid, point)
  return (
    fix(lon) +
    '°, ' +
    fix(lat) +
    '°' +
    (value == null
      ? ''
      : ' · ' + round(value) + (m.grid.geo.source?.includes('GLO-30') ? ' m' : (m.grid.unit ?? '')))
  )
}
export function SurveyPosition({ m, point, move }: { m: Field; point: Point; move?: (p: Point) => void }) {
  const grid = m.grid
  if (!grid?.geo) return null
  const b = grid.geo
  const p = surveyProjection(m, b)
  const v = p.at(point)
  const value = readObservation(m, grid, point)
  const dem = b.source?.includes('GLO-30')
  return (
    <>
      {move ? (
        <>
          <Numeric
            name={t('경도')}
            bounds={[b.west, b.east, 0.00001]}
            value={fix(v.lon)}
            change={(lon) => move({ ...point, x: round(p.point({ ...v, lon }).x) })}
          />
          <Numeric
            name={t('위도')}
            bounds={[b.south, b.north, 0.00001]}
            value={fix(v.lat)}
            change={(lat) => move({ ...point, y: round(p.point({ ...v, lat }).y) })}
          />
        </>
      ) : (
        <p className="science-help">
          {t('경도 {0}° · 위도 {1}°', fix(v.lon), fix(v.lat))}
        </p>
      )}
      <p
        className="survey-alt"
        data-ui-hint={t('관측표의 인접한 네 값을 보간합니다. 선만 움직이면 표에 기록된 값은 그대로입니다.')}
      >
        <Mountain />
        {value == null
          ? t('관측표 범위 밖')
          : (dem ? t('표고 약 ') : t('보간값 약 ')) +
            Number(value.toFixed(dem ? 1 : 3)) +
            (dem ? ' m' : (grid.unit ?? ''))}
      </p>
    </>
  )
}
export function SurveySource({ grid }: { grid: Pick<ObservationGrid, 'geo'> }) {
  const [open, show] = useState(false)
  const g = grid.geo
  if (!g) return null
  return (
    <div className="survey-source">
      <button aria-expanded={open} onClick={() => show(!open)} data-ui-hint="" aria-description={t('표고 자료와 좌표 범위 확인')}>
        <Mountain />
        {g.source || t('경위도 범위')}
        <ChevronDown />
      </button>
      {open && (
        <div>
          <p>
            {t('경도 {0}° – {1}°', fix(g.west), fix(g.east))}<br />
            {t('위도 {0}° – {1}°', fix(g.south), fix(g.north))}
          </p>
          <p>{t('WGS84 기준입니다. 지표·수목·건물 높이가 함께 반영될 수 있어 측량 기준으로 쓸 수 없습니다.')}</p>
          {g.credit && <p lang="en">{g.credit}</p>}
          {g.notice && <p lang="en">{g.notice}</p>}
        </div>
      )}
    </div>
  )
}
