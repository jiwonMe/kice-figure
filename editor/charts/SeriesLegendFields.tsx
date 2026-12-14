import type { SeriesLegend, seriesKey } from '../../src/charts/series-key'
import type { CommonFields } from '../properties/OffsetFields'
export function SeriesLegendFields({
  fields,
  fs,
  legend,
  auto = false,
  keys,
  bar = false,
}: {
  fields: CommonFields
  fs: number
  legend?: SeriesLegend
  auto?: boolean
  keys: ReturnType<typeof seriesKey>
  bar?: boolean
}) {
  const { num, toggle } = fields
  return (
    <>
      {!auto && num(['legend', 'x'], '왼쪽 X')}
      {!auto && num(['legend', 'y'], '위쪽 Y')}
      {num(['legend', 'columns'], '열 수', 1, 1, 64, 1)}
      {num(['legend', 'width'], '범례 너비', keys?.width ?? 100, 1, 3000)}
      {num(['legend', 'fontSize'], '글자 크기', fs * 0.88, 1, 90)}
      {num(['legend', 'rowHeight'], '행 높이', (legend?.fontSize ?? fs * 0.88) * 1.4, 1, 200)}
      {num(['legend', 'swatchWidth'], '견본 너비', keys?.w ?? fs, 1, 200)}
      {bar && num(['legend', 'swatchHeight'], '견본 높이', keys?.h ?? fs * 0.6, 1, 200)}
      {num(['legend', 'padding'], '안쪽 여백', fs * 0.35, 0, 200)}
      {num(['legend', 'gap'], '기호 간격', fs * 0.3, 0, 200)}
      {toggle(['legend', 'frame'], '범례 테두리', true)}
    </>
  )
}
