import { t, localeTag } from '../../src/i18n/index'
import { useState } from 'react'
import { Copy, TableProperties, Expand } from 'lucide-react'
import type { SignalPlotMark } from '../../src/charts/signal-types'
import {
  rainfallSheet,
  rainSeries,
  duplicateRainSite,
  expandRainAxes,
  monthlyRain,
} from '../../src/charts/rainfall'
import type { ScienceProps } from '../properties/ScienceFields'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { Grid } from './Spreadsheet'
import './rainfall.css'

export function RainfallFields({ mark: m, base, update }: ScienceProps<SignalPlotMark>) {
  const [open, show] = useState(false),
    [cumulative, set] = useState(false)
  const sites = rainSeries(m)
  const fit = expandRainAxes(m)
  const invalid = sites.find((s) => monthlyRain(s).some((n) => n < 0))
  function apply(next: SignalPlotMark) {
    update([[base, next]])
  }
  if (!sites.length)
    return <p className="science-help">{t('기본 축에 연결된 12개 점의 꺾은선으로 월별 자료를 입력할 수 있습니다.')}</p>
  return (
    <>
      <div className="science-row">
        <button onClick={() => show(true)}>
          <TableProperties />{t(' 월별 자료 편집')}
        </button>
        {fit !== m && (
          <button
            onClick={() => apply(fit)}
            data-ui-hint="" aria-description={t('도판의 인쇄 크기를 유지하고 범위 밖의 자료까지 축을 확장합니다')}
          >
            <Expand />{t('축 맞춤')}
          </button>
        )}
      </div>
      {invalid && (
        <p className="science-help" role="alert">
          {t('{0} 계열의 누적 강수량이 감소합니다. 월별 자료를 확인하세요.', invalid.id)}
        </p>
      )}
      {open && (
        <Dialog open onOpenChange={show}>
          <DialogContent className="sheet-dialog rainfall-dialog sm:max-w-4xl">
            <DialogTitle>{t('월별 강수량과 평균 기온')}</DialogTitle>
            <DialogDescription>
              {t('1월부터 한 달에 한 행씩, 각 지점의 강수량과 기온 두 열을 붙여넣으세요. 각 셀을 고치면 그래프와 확대도에 바로 반영됩니다.')}
            </DialogDescription>
            <div className="rain-controls">
              <div role="group" aria-label={t('강수량 입력 방식')}>
                <button aria-pressed={!cumulative} onClick={() => set(false)}>
                  {t('그달 강수량')}
                </button>
                <button aria-pressed={cumulative} onClick={() => set(true)}>
                  {t('누적 강수량')}
                </button>
              </div>
              <button
                onClick={() => apply(duplicateRainSite(m))}
                data-ui-hint="" aria-description={t('마지막 지점의 값과 모양을 복사해 새 지점을 만듭니다')}
              >
                <Copy />{t(' 마지막 지점 복제')}
              </button>
            </div>
            <Grid
              key={String(cumulative)}
              title={cumulative ? t('누적 강수량과 기온') : t('월 강수량과 기온')}
              update={update}
              sheet={rainfallSheet(m, base, cumulative)}
            />
            <div className="rain-summary">
              <small>{invalid ? t('{0} 지점의 월별 강수량을 확인하세요.', invalid.id) : t('연강수량')}</small>
              {sites.map((s) => (
                <span key={s.id}>
                  {s.id} {(+s.knots[11].x.toFixed(2)).toLocaleString(localeTag())} mm
                </span>
              ))}
            </div>
            <div className="rain-finish">
              <small>
                {fit !== m
                  ? t('축 범위 밖에 점이 있습니다.')
                  : cumulative
                    ? t('1월부터 해당 월까지의 합을 입력합니다.')
                    : t('그달의 값만 입력하면 누적값을 계산합니다.')}
              </small>
              {fit !== m && (
                <button onClick={() => apply(fit)}>
                  <Expand />{t(' 축 범위 늘리기')}
                </button>
              )}
              <button className="rain-close" onClick={() => show(false)}>
                {t('완료')}
              </button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
