import { SearchSelect } from '@/components/ui/search-select'
import { ChevronDown, ScanLine } from 'lucide-react'
import { setBorders } from '../../src/maps/world-borders'
import type { BorderScope, MapLineStyle, WorldMapMark } from '../../src/maps/world-types'
import { Measure, Swatch, Toggle } from './MapInputs'
import type { Studio } from './useMapStudio'

const names = {
  between: '선택국 사이만',
  each: '선택국 경계만',
  outline: '선택국 외곽선만',
  hideWithin: '선택국 사이 숨기기',
}
export function BorderControls({ s, m }: { s: Studio; m: WorldMapMark }) {
  const { regions } = s
  const scope = m.borderScope
  const active = scope && m.borders
  const use = (mode?: BorderScope['mode']) => s.change(setBorders(m, regions, mode))
  const style = m.borderStyle ?? {}
  const dash = style.dash ?? [2, 1.5]
  const patch = (value: MapLineStyle, k?: string) =>
    s.change({ ...m, borderStyle: { ...style, ...value } }, s.ids, k)
  return (
    <details className="ms-detail" open={active ? true : undefined}>
      <summary>
        <ChevronDown />
        국경선 설정 <small>{m.borders ? (scope ? scope.ids.length + '개국' : '전체') : '꺼짐'}</small>
      </summary>
      <div className="ms-row">
        <Toggle checked={!!m.borders} change={(borders) => s.change({ ...m, borders })}>
          국경선 표시
        </Toggle>
        <button className="ms-field" disabled={!scope && !!m.borders} onClick={() => use()}>
          전체 국경선
        </button>
      </div>
      {!scope && (
        <Toggle checked={!!m.fillOnly} change={(fillOnly) => s.change({ ...m, fillOnly })}>
          채색 국가에도 같은 국경선 적용
        </Toggle>
      )}
      {regions.length > 0 ? (
        <div className="ms-row">
          <SearchSelect
            aria-label="선택한 국가의 국경선"
            value=""
            onValueChange={(next) => use(next as BorderScope['mode'])}
          >
            <option value="" disabled>
              {regions.length}개국에 적용…
            </option>
            <option value="each">선택국 경계만</option>
            <option value="between" disabled={regions.length < 2}>
              선택국 사이만
            </option>
            <option value="outline" disabled={regions.length < 2}>
              선택국 외곽선만
            </option>
            <option value="hideWithin" disabled={regions.length < 2}>
              선택국 사이 숨기기
            </option>
          </SearchSelect>
        </div>
      ) : (
        <small>국가를 여러 개 선택해 공통 경계선을 숨기거나 외곽선만 남길 수 있습니다.</small>
      )}
      {scope && (
        <button
          className="ms-field"
          title={scope.ids.map((k) => s.title(k)).join(', ')}
          onClick={() => s.select(scope.ids)}
        >
          <ScanLine />
          {names[scope.mode]} · {scope.ids.length}개국 다시 선택
        </button>
      )}
      {m.borders && (
        <>
          <div className="ms-row">
            <Swatch
              label="국경선 색"
              color={style.stroke ?? m.stroke ?? '#111111'}
              change={(stroke) => patch({ stroke }, 'border-stroke')}
            />
            <Measure
              name="국경선 굵기"
              value={style.strokeWidth ?? m.strokeWidth ?? 0.65}
              min={0.05}
              max={8}
              step={0.05}
              onChange={(strokeWidth, k) => patch({ strokeWidth }, k)}
            />
            <Toggle checked={!!dash.length} change={(v) => patch({ dash: v ? [2, 1.5] : [] })}>
              점선
            </Toggle>
          </div>
          {!!dash.length && (
            <div className="ms-row">
              <Measure
                name="선 길이"
                value={dash[0]}
                min={0.1}
                max={60}
                onChange={(v, k) => patch({ dash: [v, dash[1] ?? dash[0]] }, k)}
              />
              <Measure
                name="선 간격"
                value={dash[1] ?? dash[0]}
                min={0.1}
                max={60}
                onChange={(v, k) => patch({ dash: [dash[0], v] }, k)}
              />
            </div>
          )}
        </>
      )}
      <small>현대 국경 기준입니다. 역사 지도에서는 시대와 맞지 않는 경계를 숨겨 주세요.</small>
    </details>
  )
}
