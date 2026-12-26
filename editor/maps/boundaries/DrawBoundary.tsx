import { t } from '../../../src/i18n/index'
import { Map, PenLine } from 'lucide-react'
import { SearchSelect } from '@/components/ui/search-select'
import { drawnInk } from '../../../src/maps/boundaries/drawn'
import { coordinateGrid } from '../../../src/maps/coordinate-grid'
import { Toggle } from '../MapInputs'
import type { Studio } from '../useMapStudio'
import { StrokeEditor } from './StrokeEditor'

export function StartBoundary({ s }: { s: Studio }) {
  const list = s.m.routes?.flatMap((r, i) => (r.boundary ? [i] : [])) ?? []
  return (
    <div className="mb-draw">
      <button className="ms-field" aria-label={t('직접 경계 그리기')} onClick={() => s.drawBoundary()} data-ui-hint="" aria-description={t('자유롭게 경계선 그리기 · Shift B')}>
        <PenLine />
        {t('직접 경계 그리기 ')}<kbd>⇧ B</kbd>
      </button>
      {list.length > 0 && (
        <SearchSelect
          aria-label={t('직접 그린 경계')}
          value=""
          onValueChange={(n) => {
            if (n === '') return
            s.setTool('select')
            s.road.focus(Number(n))
          }}
        >
          <option value="">{t('직접 그린 경계 {0}개', list.length)}</option>
          {list.map((i) => (
            <option key={i} value={i}>
              {t('경계선 {0} · {1}점', i + 1, (s.m.routes![i].via?.length ?? 0) + 2)}
            </option>
          ))}
        </SearchSelect>
      )}
    </div>
  )
}

export function BoundaryFields({ s }: { s: Studio }) {
  const { m, pen, road } = s
  const drawing = s.tool === 'track'
  const style = drawing ? pen.style : road.row!
  const patch = drawing ? pen.patch : road.patch
  const onLand = style.boundary === 'land'
  const grid = m.type === 'worldMap' && !!coordinateGrid(m)
  return (
    <>
      <div className="ms-segments" role="group" aria-label={t('직접 경계 연결')}>
        {(['straight', 'curve', 'greatCircle'] as const).map((mode, i) => (
          <button
            key={mode}
            aria-pressed={(style.mode ?? (m.type === 'worldMap' ? 'greatCircle' : 'straight')) === mode}
            onClick={() => patch({ mode, bend: undefined })}
          >
            {[t('꺾은선'), t('곡선'), t('대권')][i]}
          </button>
        ))}
      </div>
      {!grid && (
        <Toggle checked={onLand} change={(on) => patch({ boundary: on ? 'land' : 'free' })}>
          <Map />{t(' 육지 안에서만')}
        </Toggle>
      )}
      {drawing && (
        <p>
          {t('선을 따라 끌거나 점을 차례로 찍으세요. {0}', onLand && !grid ? t('해안 밖으로 그어도 육지만 인쇄됩니다.') : t('바다 위의 선도 인쇄됩니다.'))}
        </p>
      )}
      <StrokeEditor name={t('직접 경계')} ink={drawnInk(m, style)} patch={patch} />
    </>
  )
}
