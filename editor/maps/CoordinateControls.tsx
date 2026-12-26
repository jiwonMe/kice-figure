import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { useState, type CSSProperties } from 'react'
import { coordinateCards, coordinateLines } from '../../src/maps/coordinate-cards'
import { coordinateDigits, formatCoordinate } from '../../src/maps/coordinate-label'
import { parseCoordinate } from '../../src/maps/coordinate-input'
import type { CoordinateAxis, CoordinateLabel, MapPin } from '../../src/maps/world-types'
import type { Studio } from './useMapStudio'
import { Measure } from './MapInputs'
import { pinIndex, type MapItem } from '../../src/maps/map-labels'

const captions = { lat: t('위도'), lon: t('경도') }

function CoordinateField({
  axis,
  value,
  style,
  commit,
  inline,
  done,
}: {
  axis: CoordinateAxis
  value: number
  style: CoordinateLabel
  commit: (value: number) => void
  inline?: CSSProperties
  done?: () => void
}) {
  const [draft, type] = useState<string>()
  const label = captions[axis]
  const text = formatCoordinate(value, axis, style)
  const parsed = draft === undefined ? value : parseCoordinate(draft, axis)
  const invalid = parsed === undefined
  const cancel = () => {
    type(undefined)
    done?.()
  }
  return (
    <div style={inline} className={inline ? 'ms-edit-coordinate' : undefined}>
      <label className="ms-coordinate">
        {!inline && <span>{label}</span>}
        <input
          autoFocus={!!inline}
          className={inline ? 'ms-label-editor' : 'ms-input'}
          aria-label={label + (inline ? t(' 직접 편집') : t(' 도분초 입력'))}
          aria-invalid={invalid}
          data-ui-hint={axis === 'lon' ? t('예) 동경 124도 39분 36초 또는 124.66') : t('예) 43° 00′ 36″N 또는 43.01')}
          value={draft ?? text}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => type(e.currentTarget.value)}
          onBlur={(e) => {
            if (e.currentTarget.value === text) return cancel()
            if (invalid) return done?.()
            if (draft !== undefined && draft !== text && value !== parsed) commit(parsed)
            cancel()
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter' && !invalid) {
              e.preventDefault()
              e.currentTarget.blur()
            } else if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              e.currentTarget.value = text
              e.currentTarget.blur()
            }
          }}
        />
      </label>
      {invalid && (
        <small role="alert">
          {t('{0}는 {1}° 이내, 분·초는 60 미만으로 입력하세요. Esc로 되돌립니다.', label, axis === 'lat' ? t('남북 90') : t('동서 180'))}
        </small>
      )}
    </div>
  )
}

export function InlineCoordinate({
  item,
  axis,
  s,
  z,
}: {
  item: MapItem
  axis: CoordinateAxis
  s: Studio
  z: number
}) {
  const layout = coordinateLines(item)
  const row = layout?.rows.find((q) => q.axis === axis)
  const p = item.pin
  if (!layout || !row || !p) return null
  return (
    <CoordinateField
      style={layout.style}
      axis={axis}
      value={p[axis]}
      inline={{
        left: layout.x * z,
        top: row.y * z,
        width: Math.max(layout.width * z, 132),
        fontSize: Math.max(13, row.size * z),
      }}
      commit={(value) =>
        s.change(
          { ...s.m, pins: s.m.pins!.map((pin, i) => (pinIndex(item.id) === i ? { ...pin, [axis]: value } : pin)) },
          [item.id],
        )
      }
      done={() => s.edit('')}
    />
  )
}

export function CoordinateControls({
  s,
  point,
  update,
}: {
  s: Studio
  point: MapPin
  update: (patch: Partial<MapPin>) => void
}) {
  const { points, m, items } = s
  const style = point.card?.coordinates
  const mixed = points.some((id) => m.pins?.[pinIndex(id)]?.card?.coordinates?.axis !== style?.axis)
  const change = (patch?: Partial<CoordinateLabel>, key?: string) => {
    if (patch) s.feature('coordinates')
    s.change(coordinateCards(m, items, points, patch), s.ids, key)
  }
  return (
    <div className="ms-coordinates">
      <div className="ms-row">
        <span>{t('좌표 카드')}</span>
        <SearchSelect
          aria-label={t('좌표 카드')}
          value={mixed ? 'mixed' : (style?.axis ?? 'none')}
          onValueChange={(next) => change(next === 'none' ? undefined : { axis: next as CoordinateLabel['axis'] })}
        >
          {mixed && (
            <option disabled value="mixed">
              {t('여러 설정')}
            </option>
          )}
          <option value="none">{point.card ? t('좌표 숨김') : t('없음')}</option>
          <option value="lat">{t('위도')}</option>
          <option value="lon">{t('경도')}</option>
          <option value="both">{t('위도와 경도')}</option>
        </SearchSelect>
      </div>
      {style && !mixed && (
        <>
          <div className="ms-row">
            <SearchSelect
              aria-label={t('좌표 형식')}
              value={style.format ?? 'dms'}
              onValueChange={(next) => change({ format: next as CoordinateLabel['format'], digits: undefined })}
            >
              <option value="dms">{t('도·분·초')}</option>
              <option value="dm">{t('도·분')}</option>
              <option value="decimal">{t('십진수')}</option>
            </SearchSelect>
            <SearchSelect
              aria-label={t('좌표 소수 자릿수')}
              value={coordinateDigits(style)}
              onValueChange={(next) => change({ digits: Number(next) })}
            >
              {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                <option value={d} key={d}>
                  {d ? t('소수 {0}자리', d) : t('정수')}
                </option>
              ))}
            </SearchSelect>
          </div>
          {points.length === 1 &&
            (['lat', 'lon'] as const)
              .filter((axis) => style.axis === 'both' || axis === style.axis)
              .map((axis) => (
                <CoordinateField
                  key={s.points[0] + axis + point[axis] + style.format + style.digits}
                  value={point[axis]}
                  axis={axis}
                  style={style}
                  commit={(value) => update({ [axis]: value })}
                />
              ))}
          <Measure
            name={t('좌표 글자')}
            value={style.fontSize ?? (point.fontSize ?? s.byId.get(points[0])?.size ?? 18) * 0.84}
            min={1}
            max={180}
            onChange={(fontSize, k) => change({ fontSize }, k)}
          />
          <small>{t('점을 옮기면 좌표가 바뀝니다. 카드의 제목이나 좌표를 더블클릭해 수정하세요.')}</small>
        </>
      )}
    </div>
  )
}
