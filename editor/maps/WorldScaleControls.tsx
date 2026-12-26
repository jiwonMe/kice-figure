import { t, localeTag } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { Ruler, RotateCcw } from 'lucide-react'
import type { WorldMapMark, WorldScaleBar } from '../../src/maps/world-types'
import { defaultWorldBar, worldBarLayout } from '../../src/maps/world-distance'
import { Measure, Toggle } from './MapInputs'
import type { Studio } from './useMapStudio'

export function WorldScaleControls({
  s,
  view,
  detail = false,
  update,
}: {
  s: Studio
  view: WorldMapMark
  detail?: boolean
  update: (bar?: WorldScaleBar, key?: string) => void
}) {
  const bar = view.scaleBar
  const title = detail ? t('확대도') : t('전도')
  const info = bar && worldBarLayout(view)
  const change = (p: Partial<WorldScaleBar>, key?: string) => bar && update({ ...bar, ...p }, key)
  const fit = () => {
    const next = defaultWorldBar(view)
    if (!next) {
      s.notify(t('축척을 놓을 수 있는 지도가 보이지 않습니다. 지도 범위를 먼저 맞춰 주세요.'))
      return
    }
    update({ ...next, framed: bar?.framed, compact: bar?.compact })
  }
  const km = bar?.km ?? info?.bar.km
  const cramped =
    info &&
    (info.rect.width + info.rect.x > view.width ||
      info.rect.y < 0 ||
      info.width < (bar?.fontSize ?? 15) * (0.62 + String(km).length * 0.25))
  return (
    <>
      <Toggle checked={!!bar} change={(v) => (v ? fit() : update())}>
        {t('{0} 축척', title)}
      </Toggle>
      {bar && (
        <>
          <div className="ms-row">
            <Ruler />
            <SearchSelect
              value={bar.km == null ? 'auto' : 'fixed'}
              aria-label={t('{0} 축척 방식', title)}
              onValueChange={(next) => change({ km: next === 'fixed' ? (km ?? 50) : undefined })}
            >
              <option value="auto">{t('거리 자동')}</option>
              <option value="fixed">{t('거리 고정')}</option>
            </SearchSelect>
            <button data-ui-hint="" aria-label={t('{0} 축척 다시 맞추기', title)} onClick={fit}>
              <RotateCcw />
            </button>
          </div>
          {bar.km != null ? (
            <Measure
              name={t('{0} 거리', title)}
              value={bar.km}
              unit="km"
              min={0.001}
              max={20016}
              step={0.1}
              onChange={(km, k) => change({ km }, k)}
            />
          ) : (
            info && (
              <small>{t('현재 위치에서 {0} km', info.bar.km.toLocaleString(localeTag(), { maximumFractionDigits: 3 }))}</small>
            )
          )}
          {(!info || cramped) && (
            <p role="status">
              {t('{0} 거리를 조절하거나 다시 맞추세요.', info ? t('축척 글자가 겹치거나 도곽 밖으로 나갑니다.') : t('이 위치에서는 축척을 그릴 수 없습니다.'))}
            </p>
          )}
          <div className="ms-duo">
            <Measure
              name={t('{0} 축척 글자', title)}
              value={bar.fontSize ?? 15}
              min={1}
              max={140}
              step={0.5}
              onChange={(fontSize, k) => change({ fontSize }, k)}
            />
            <Measure
              name={t('{0} 축척 굵기', title)}
              value={bar.strokeWidth ?? 1.15}
              min={0.05}
              max={12}
              step={0.1}
              onChange={(strokeWidth, k) => change({ strokeWidth }, k)}
            />
          </div>
          <Toggle checked={!!bar.compact} change={(compact) => change({ compact })}>
            {t('{0} 축척 거리만 표시', title)}
          </Toggle>
          <Toggle checked={!!bar.framed} change={(framed) => change({ framed })}>
            {t('{0} 축척 흰 상자', title)}
          </Toggle>
          <small>{t('막대를 끌어 옮기세요. 끝점을 끌면 거리가 고정됩니다. 양 끝점 사이의 구면 거리 기준입니다.')}</small>
        </>
      )}
    </>
  )
}
