import { t } from '../../src/i18n/index'
import { useLayoutEffect, useRef } from 'react'
import { Check, ListOrdered, Trash2, ZoomIn, X } from 'lucide-react'
import { SearchSelect } from '@/components/ui/search-select'
import { possibleDistricts, districtMap } from '../../src/maps/district-view'
import { koreaRegions, type KoreaMapMark } from '../../src/maps/korea-map'
import { recomposeKorea } from '../../src/maps/map-compose'
import { changeDistrict, districtTitle, openDistrict, styleDistrict } from './district-actions'
import { LabelField, Measure, Toggle, Swatch, mapPalette } from './MapInputs'
import { type Studio, toggle } from './useMapStudio'

export function DistrictControls({ s, m }: { s: Studio; m: KoreaMapMark }) {
  const q = m.districtView
  const selected = s.districts
  const panel = useRef<HTMLElement>(null)
  const first = selected[0]
  useLayoutEffect(() => {
    if (first && panel.current?.parentElement) panel.current.parentElement.scrollTop = 0
  }, [first])
  const available = possibleDistricts(m)
  if (!q) {
    const pick = s.regions[0]?.slice(0, 2) ?? available[0]?.id
    const name = available.find((p) => p.id === pick)?.name
    if (!name || s.points.length || s.regions.some((id) => !id.startsWith(pick))) return null
    return (
      <section className="ms-section">
        <button className="ms-field" onClick={() => openDistrict(s, pick)}>
          <ZoomIn />
          {t('{0}시군구 확대도 만들기', s.regions.length ? name + ' ' : '')}
        </button>
      </section>
    )
  }
  const child = districtMap(m, q)
  const areas = koreaRegions(child)
  const row = q.regions?.find((r) => r.id === first)
  const color = selected.every((id) => q.regions?.find((r) => r.id === id)?.fill === row?.fill)
    ? row?.fill
    : undefined
  const name = available.find((p) => p.id === q.province)?.name
  return (
    <section className="ms-section" ref={panel}>
      <h3>
        <ZoomIn />
        {t('시군구 확대도')}
        <button
          aria-label={t('확대도 삭제')}
          data-ui-hint=""
          onClick={() => s.change(recomposeKorea(m, { ...m, districtView: undefined }), [])}
        >
          <Trash2 />
        </button>
      </h3>
      {!!selected.length && (
        <>
          <div className="ms-row">
            <b>{districtTitle(selected)}</b>
            <button aria-label={t('확대도 선택 해제')} onClick={() => s.select([])}>
              <X />
            </button>
          </div>
          <div className="ms-palette">
            {mapPalette.map((fill, i) => (
              <button
                key={fill}
                data-ui-hint=""
                aria-label={t('확대도 음영 {0}', i)}
                aria-pressed={color === fill}
                style={{ background: fill, color: i > 3 ? 'white' : '#292929' }}
                onClick={() => styleDistrict(s, { fill })}
              >
                {color === fill && <Check />}
              </button>
            ))}
            <Swatch
              label={t('확대도 지정 색')}
              color={color ?? '#b2b2b2'}
              change={(fill) => styleDistrict(s, { fill }, selected, 'district-color')}
            />
          </div>
          {selected.length === 1 ? (
            <LabelField
              label={t('확대도 기호')}
              value={row?.label ?? ''}
              placeholder={t('기호 입력')}
              multiline
              change={(label) => styleDistrict(s, { label: label || undefined })}
            />
          ) : null}
          <div className="ms-row">
            <button className="ms-field" onClick={() => styleDistrict(s, 'mark')}>
              <ListOrdered />
              {t('기호 넣기')}
            </button>
            <button className="ms-field" onClick={() => styleDistrict(s, 'clear')}>
              {t('표시 지우기')}
            </button>
          </div>
        </>
      )}
      <div className="ms-row">
        <span>{t('시도')}</span>
        <SearchSelect aria-label={t('확대할 시도')} value={q.province} onValueChange={(code) => openDistrict(s, code)}>
          {available.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </SearchSelect>
      </div>
      <SearchSelect
        aria-label={t('확대도 지역 선택')}
        value=""
        onValueChange={(id) => id && s.selectDistricts(toggle(selected, id))}
      >
        <option value="">{name}{t(' · 지역 추가 / 해제')}</option>
        {areas.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
            {selected.includes(r.id) ? ' ✓' : ''}
          </option>
        ))}
      </SearchSelect>
      {!selected.length && (
        <small>
          {t('확대도 안의 지역을 눌러 음영을 넣거나 두 번 눌러 기호를 바꾸세요. Shift로 여러 곳을 선택할 수 있어요.')}
        </small>
      )}
      {q.province === '11' && (
        <Toggle
          checked={!!q.rivers?.ids.includes('1000010')}
          change={(on) => {
            const ids = (q.rivers?.ids ?? []).filter((id) => id !== '1000010')
            if (on) ids.push('1000010')
            changeDistrict(s, {
              rivers: ids.length
                ? { strokeWidth: child.strokeWidth, fill: '#ffffff', ...q.rivers, ids }
                : undefined,
            })
          }}
        >
          {t('한강 표시')}
        </Toggle>
      )}
      <Toggle checked={!!q.sourceFrame} change={(sourceFrame) => changeDistrict(s, { sourceFrame })}>
        {t('본지도에 확대 범위 표시')}
      </Toggle>
      {m.level !== 'district' && (
        <Toggle
          checked={!!q.sourceBoundaries}
          change={(sourceBoundaries) => changeDistrict(s, { sourceBoundaries })}
        >
          {t('본지도에도 시군구 경계 표시')}
        </Toggle>
      )}
      {q.dock && (
        <button className="ms-field" onClick={() => changeDistrict(s, { dock: undefined })}>
          {t('화살촉 위치 자동 맞춤')}
        </button>
      )}
      <Measure
        name={t('화살표 폭')}
        value={q.arrowWidth ?? q.width * 0.09}
        min={0}
        onChange={(arrowWidth, k) => changeDistrict(s, { arrowWidth }, k)}
      />
      <Measure
        name={t('모서리')}
        value={q.cornerRadius ?? 0}
        min={0}
        max={Math.min(q.width, q.height) / 2}
        onChange={(cornerRadius, k) => changeDistrict(s, { cornerRadius }, k)}
      />
      <Measure
        name={t('확대도 글자')}
        value={child.fontSize!}
        min={1}
        max={120}
        onChange={(fontSize, k) => changeDistrict(s, { fontSize }, k)}
      />
    </section>
  )
}
