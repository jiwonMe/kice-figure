import { t } from '../../src/i18n/index'
import { MapPin, MessageSquarePlus, PenLine, RotateCcw, Trash2 } from 'lucide-react'
import { SearchSelect } from '@/components/ui/search-select'
import { placeItem, updatePlaces } from '../../src/maps/place-label'
import { linkNamedCards } from '../../src/maps/card-edit'
import { arrangeLabels, mapItems } from '../../src/maps/map-labels'
import type { MapPlaceLabel } from '../../src/maps/world-types'
import { captionFonts } from '../../src/maps/caption-style'
import type { Studio } from './useMapStudio'
import { detailLabel } from './detail-items'
import { MapTextInput } from './MapTextInput'
import { Measure, Swatch } from './MapInputs'

export function canExplain(s: Studio) {
  return (
    !!s.points.length &&
    s.points.length === s.ids.length &&
    s.points.every((id) => {
      const pin = s.byId.get(id)?.pin
      return !!pin?.label.trim() && !pin.card && !pin.placeLabel
    })
  )
}
export function explainPlaces(s: Studio) {
  s.change(linkNamedCards(s.m, s.items, s.points), s.points)
  if (s.points.length === 1) s.edit(s.points[0])
  else s.notify(t('순서대로 설명 카드를 연결했습니다. 카드를 두 번 눌러 내용을 입력하세요.'))
}

export function PlaceLabel({ s }: { s: Studio }) {
  const { m, points, byId, ids } = s
  if (!points.length || points.length !== ids.length) return null
  if (canExplain(s))
    return (
      <button
        className="ms-field"
        data-ui-hint="" aria-description={t('점 옆의 지명을 남기고, 별도 설명 카드를 연결합니다')}
        onClick={() => explainPlaces(s)}
      >
        <MessageSquarePlus />
        {t('지명 두고 설명 추가')}
      </button>
    )
  const list = points.flatMap((id) => byId.get(id) ?? [])
  if (!list.length) return null
  const names = list.flatMap((q) => placeItem(q) ?? [])
  if (names.length < list.length) {
    if (!list.some((q) => q.pin?.card || q.pin?.placeLabel)) return null
    function add() {
      const missing = list.filter((q) => !q.pin?.placeLabel).map((q) => q.id)
      const next = updatePlaces(m, missing, (_, id) => ({ text: s.title(id), labelFont: 'gothic' }))
      s.change(arrangeLabels(next, mapItems(next, s.paths), missing, { places: true }), ids)
      if (missing.length === 1) s.edit('place:' + missing[0])
    }
    return (
      <button className="ms-field" onClick={add}>
        <MapPin />
        {t('지점 옆에 지명 추가')}
      </button>
    )
  }
  const q = names[0]
  function patch(parts: Partial<MapPlaceLabel>, key?: string) {
    s.change(
      updatePlaces(m, points, (p) => p.placeLabel && { ...p.placeLabel, ...parts }),
      ids,
      key && 'site-' + key,
    )
  }
  return (
    <details className="ms-detail" open>
      <summary>
        <MapPin />
        {t('지점 옆 지명 ')}<small>{t('{0}개', names.length)}</small>
      </summary>
      <div className="ms-row">
        {names.length === 1 && (
          <button
            className="ms-field ms-site-name"
            aria-label={t('지점 옆 지명 수정')}
            onClick={() => s.edit('place:' + q.id)}
          >
            <PenLine />
            <span>{q.row.label}</span>
          </button>
        )}
        <button
          className="ms-field"
          onClick={() => s.change(arrangeLabels(m, s.items, points, { places: true }), ids)}
          data-ui-hint="" aria-description={t('표시와 설명 카드를 피해 지명을 정렬')}
          aria-label={t('지명 자동 배치')}
        >
          <RotateCcw />
          {names.length > 1 ? t('지명 자동 배치') : null}
        </button>
        <button
          className="ms-field"
          data-ui-hint="" aria-description={t('지명만 삭제')}
          aria-label={t('지점 옆 지명 삭제')}
          onClick={() =>
            s.change(
              updatePlaces(m, points, () => undefined),
              ids,
            )
          }
        >
          <Trash2 />
        </button>
      </div>
      <div className="ms-duo">
        <SearchSelect
          aria-label={t('지명 글꼴')}
          value={q.row.labelFont ?? 'math'}
          onValueChange={(v) => patch({ labelFont: captionFonts.find((f) => f === v) })}
        >
          <option value="gothic">{t('고딕')}</option>
          <option value="gothic-native">{t('고딕 · 원래 폭')}</option>
          <option value="serif">{t('명조')}</option>
          <option value="math">{t('수학 기호')}</option>
        </SearchSelect>
        <Measure
          name={t('지명 크기')}
          min={1}
          max={350}
          step={0.5}
          value={q.size}
          onChange={(fontSize, k) => patch({ fontSize }, k)}
        />
      </div>
      <div className="ms-row">
        <Swatch
          label={t('지명 색')}
          color={q.row.labelFill ?? m.stroke ?? '#111111'}
          change={(labelFill) => patch({ labelFill }, 'ink')}
        />
        <Measure
          name={t('지명 여백')}
          min={0}
          max={80}
          step={0.2}
          value={+(q.row.haloWidth ?? q.size * 0.15).toFixed(2)}
          onChange={(haloWidth, k) => patch({ haloWidth }, k)}
        />
        <Measure
          name={t('지명 각도')}
          min={-360}
          max={360}
          value={q.pin?.labelAngle ?? 0}
          unit="°"
          onChange={(labelAngle, k) => patch({ labelAngle }, k)}
        />
      </div>
    </details>
  )
}

export function InlinePlace({ s, z }: { s: Studio; z: number }) {
  const key = s.editId.slice(6)
  const item = key.startsWith('detail:') ? detailLabel(s.m, key) : s.byId.get(key)
  const q = item && placeItem(item)
  if (!q || !q.row.label) return null
  return (
    <MapTextInput
      title={t('지도 지명 편집')}
      original={q.row.label}
      size={q.size}
      z={z}
      leading={q.row.labelLeading}
      font={q.row.labelFont}
      limit={s.m.width}
      x={q.x + q.dx}
      y={q.y + q.dy}
      finishEdit={(text, ok) => {
        if (ok && text !== q.row.label)
          s.change(
            updatePlaces(s.m, [q.id], (p) => p.placeLabel && { ...p.placeLabel, text }),
            s.ids,
          )
        s.edit('')
      }}
    />
  )
}
