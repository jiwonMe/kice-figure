import { t, localeTag } from '../../../src/i18n/index'
import { scaleChart } from '../../../src/workspace/layer-resize'
import type { IsolineMapMark as Field } from '../../../src/earth/isoline/types'
import { mapDistance, surveyProjection } from '../../../src/earth/isoline/survey'
import { Numeric } from '../../properties/PropertyControls'

type Props = { m: Field; change: (next: Field) => void }
export function SurveyScaleBar({ m, change }: Props) {
  const scale = m.scaleBar!
  const rate = surveyProjection(m, m.grid!.geo!).metresPerUnit
  function apply(v: number) {
    change({ ...m, scaleBar: { ...scale, ...mapDistance(m, v / rate) } })
  }
  return (
    <>
      <Numeric
        name={t('실제 거리 (m)')}
        value={Math.round(rate * scale.width)}
        bounds={[1, Math.ceil(m.width * rate), 1]}
        change={apply}
      />
      <p className="science-help">
        {t('막대 길이와 거리 표기가 함께 바뀝니다. 끝을 Shift로 끌면 100, 200, 250, 500 m처럼 맞춥니다.')}
      </p>
    </>
  )
}

export function SurveySize({ m, change }: Props) {
  const { width, height } = surveyProjection(m, m.grid!.geo!)
  const adjust = (s: number) =>
    change({ ...scaleChart(m, Math.max(1 / Math.min(m.width, m.height), s)), x: m.x, y: m.y })
  return (
    <>
      <Numeric name={t('지도 너비')} value={m.width} bounds={[1, 5000, 0.1]} change={(v) => adjust(v / m.width)} />
      <Numeric name={t('지도 높이')} value={m.height} bounds={[1, 5000, 0.1]} change={(v) => adjust(v / m.height)} />
      <p className="science-help">
        {t('실제 약 {0} × {1} m입니다. 지형과 축척을 같은 비율로 조절합니다.', Math.round(width).toLocaleString(localeTag()), Math.round(height).toLocaleString(localeTag()))}
      </p>
    </>
  )
}
