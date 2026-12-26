import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { ChevronDown, ScanLine } from 'lucide-react'
import { setBorders } from '../../src/maps/world-borders'
import { worldInk } from '../../src/maps/boundaries/lines'
import { StrokeEditor } from './boundaries/StrokeEditor'
import type { BorderScope, MapBoundaryStyle, WorldMapMark } from '../../src/maps/world-types'
import { Toggle } from './MapInputs'
import type { Studio } from './useMapStudio'

const names = {
  between: t('선택국 사이만'),
  each: t('선택국 경계만'),
  outline: t('선택국 외곽선만'),
  hideWithin: t('선택국 사이 숨기기'),
}
export function BorderControls({ s, m }: { s: Studio; m: WorldMapMark }) {
  const { regions } = s
  const scope = m.borderScope
  const active = scope && m.borders
  const use = (mode?: BorderScope['mode']) => s.change(setBorders(m, regions, mode))
  const style = m.borderStyle ?? {}
  const patch = (value: MapBoundaryStyle, k?: string) =>
    s.change({ ...m, fillOnly: m.fillOnly ?? true, borderStyle: { ...style, ...value } }, s.ids, k)
  return (
    <details className="ms-detail" open={active ? true : undefined}>
      <summary>
        <ChevronDown />
        {t('국경선 설정 ')}<small>{m.borders ? (scope ? t('{0}개국', scope.ids.length) : t('전체')) : t('꺼짐')}</small>
      </summary>
      <div className="ms-row">
        <Toggle checked={!!m.borders} change={(borders) => s.change({ ...m, borders })}>
          {t('국경선 표시')}
        </Toggle>
        <button className="ms-field" disabled={!scope && !!m.borders} onClick={() => use()}>
          {t('전체 국경선')}
        </button>
      </div>
      {!scope && (
        <Toggle checked={!!m.fillOnly} change={(fillOnly) => s.change({ ...m, fillOnly })}>
          {t('채색 국가에도 같은 국경선 적용')}
        </Toggle>
      )}
      {regions.length > 0 ? (
        <div className="ms-row">
          <SearchSelect
            aria-label={t('선택한 국가의 국경선')}
            value=""
            onValueChange={(next) => use(next as BorderScope['mode'])}
          >
            <option value="" disabled>
              {t('{0}개국에 적용…', regions.length)}
            </option>
            <option value="each">{t('선택국 경계만')}</option>
            <option value="between" disabled={regions.length < 2}>
              {t('선택국 사이만')}
            </option>
            <option value="outline" disabled={regions.length < 2}>
              {t('선택국 외곽선만')}
            </option>
            <option value="hideWithin" disabled={regions.length < 2}>
              {t('선택국 사이 숨기기')}
            </option>
          </SearchSelect>
        </div>
      ) : (
        <small>{t('국가를 여러 개 선택해 공통 경계선을 숨기거나 외곽선만 남길 수 있습니다.')}</small>
      )}
      {scope && (
        <button
          className="ms-field"
          data-ui-hint="" aria-description={scope.ids.map((k) => s.title(k)).join(', ')}
          onClick={() => s.select(scope.ids)}
        >
          <ScanLine />
          {t('{0} · {1}개국 다시 선택', names[scope.mode], scope.ids.length)}
        </button>
      )}
      {m.borders && <StrokeEditor name={t('국경선')} ink={worldInk(m, 'borders')} patch={patch} />}
      <button className="ms-field" onClick={() => s.border.open('borders', s.border.fromRegions(regions))}>
        <ScanLine />
        {t('지도에서 국경선 편집')}
      </button>
      <small>{t('현대 국경 기준입니다. 역사 지도에서는 시대와 맞지 않는 경계를 숨겨 주세요.')}</small>
    </details>
  )
}
