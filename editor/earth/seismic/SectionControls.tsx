import { t } from '../../../src/i18n/index'
import { FlipHorizontal2 } from 'lucide-react'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { OffsetFields } from '../../properties/OffsetFields'
import { Toggle } from '../../properties/DialFields'
import { Section, Numeric } from '../../properties/PropertyControls'
import type { SeismicSectionMark as Plate } from '../../../src/earth/seismic/types'
import { section } from '../../../src/earth/seismic/geometry'
import { moveSource, mirrorSection } from '../../../src/earth/seismic/edit'
import { sectionCaptions } from '../../../src/earth/seismic/layout'
import { captionKey } from '../../../src/earth/seismic/parts'

export function SectionControls(props: ScienceProps<Plate>) {
  const { mark: m, base, focusPart, selectPart, update, dataTab } = props
  const fields = controls(props)
  const { num, toggle, set, clear, choose, text } = fields
  const g = section(m),
    fs = m.fontSize ?? 21
  const root = ['stationLabel', 'groundLabel', 'sourceLabel', 'angleLabel', 'depthLabel'] as const
  const notes = sectionCaptions(m)
  const input = (axis: 'x' | 'y', title: string, value: number) => (
    <Numeric
      name={title}
      value={+value.toFixed(5)}
      bounds={[axis === 'y' ? 0 : -8000, 8000, 0.01]}
      change={(n, k) =>
        update(
          [[base, moveSource(m, { ...g.source, [axis]: axis === 'y' ? n * m.kmScale : n })]],
          k ?? JSON.stringify([...base, 'focus', axis]),
        )
      }
    />
  )
  const dims = (
    <Section name={t('진원과 관측소')}>
      <div className="science-row">
        <button aria-pressed={focusPart === 'quakeSource'} onClick={() => selectPart('quakeSource')}>
          {t('진원')}
        </button>
        <button aria-pressed={focusPart === 'quakeHouse'} onClick={() => selectPart('quakeHouse')}>
          {t('관측소')}
        </button>
        <button onClick={() => fields.change(mirrorSection(m))}>
          <FlipHorizontal2 />
          {t('좌우 반전')}
        </button>
      </div>
      {num(['distance'], t('진원 거리 (km)'), 60, 0.001, 10000, 0.01)}
      {num(['angle'], t('각도 (°)'), 20, 0, 90, 0.1)}
      {input('y', t('진원 깊이 (km)'), g.depth)}
      {input('x', t('진앙 X'), g.source.x)}
      {num(['stationX'], t('관측소 X'), 0, -8000, 8000)}
      {choose(['direction'], t('진원 방향'), { left: t('관측소 왼쪽'), right: t('관측소 오른쪽') })}
      <p className="science-help">
        {t('진원을 끌 때 Shift를 누르면 거리, Alt를 누르면 각도를 유지합니다. 진앙을 끌면 깊이가 유지됩니다.')}
      </p>
    </Section>
  )
  if (dataTab)
    return (
      <>
        {dims}
        <Section name={t('단면 축척')}>{num(['kmScale'], t('1 km당 길이'), 4, 0.001, 1000, 0.001)}</Section>
      </>
    )
  const labels = (
    <Section name={t('단면 표기')}>
      <p className="science-help">
        {t('라벨에 {거리}, {각도}, {깊이}를 넣으면 값이 자동으로 바뀝니다.')}
      </p>
      {[...root]
        .sort((a, b) => Number(captionKey([b]) === focusPart) - Number(captionKey([a]) === focusPart))
        .map((key) => {
          const note = notes.find((q) => q.path[0] === key)
          const title = {
            stationLabel: t('관측소 이름'),
            sourceLabel: t('진원 이름'),
            groundLabel: t('지표면 이름'),
            angleLabel: t('각도 표시'),
            depthLabel: t('깊이 표시'),
          }[key]
          return (
            <OffsetFields
              key={key}
              fields={fields}
              p={[key]}
              value={m[key]}
              dx={note?.dx}
              dy={note?.dy}
              label={title}
              fs={fs}
              leader
              circle
            />
          )
        })}
    </Section>
  )
  const measure = (
    <Section name={t('각도와 거리 호')}>
      {num(['angleRadius'], t('각도 호 크기'), g.angleRadius, 1, 2000)}
      <Toggle
        label={t('거리 호 표시')}
        checked={!!m.measure}
        onChange={(on) =>
          on ? set(['measure'], { label: { text: '{거리} km', knockout: true } }) : clear(['measure'])
        }
      />
      {m.measure && (
        <>
          {num(['measure', 'bend'], t('호 높이'), fs, -2000, 2000)}
          <OffsetFields
            fields={fields}
            p={['measure', 'label']}
            value={m.measure.label}
            label={t('거리 표시')}
            fs={fs}
          />
          {m.measure.label && toggle(['measure', 'label', 'knockout'], t('숫자 뒤 호 가리기'))}
        </>
      )}
      {m.depthLabel && num(['depthOffset'], t('깊이 화살표 간격'), fs * 0.8, 0.1, 800)}
    </Section>
  )
  const selected = focusPart?.startsWith('quakeText:') && !focusPart.includes('measure')
  const arc = focusPart === 'quakeMeasure' || focusPart?.includes('measure')
  return (
    <>
      {selected && labels}
      {arc && measure}
      {dims}
      {!arc && measure}
      {!selected && labels}
      <Section name={t('단면 모양')}>
        {num(['kmScale'], t('1 km당 길이'), 4, 0.001, 1000, 0.001)}
        <div className="q-twin">
          {num(['width'], t('너비'), 400, 10, 8000)}
          {num(['height'], t('높이'), 200, 10, 8000)}
        </div>
        {num(['sourceSize'], t('진원 크기'), fs * 0.79, 1, 200)}
        {num(['houseSize'], t('관측소 크기'), g.house, 2, 400)}
        {num(['fontSize'], t('기본 글자 크기'), fs, 2, 120)}
        {num(['strokeWidth'], t('기본 선 굵기'), 1.15, 0.1, 20, 0.01)}
        {text(['fill'], t('지하 색상'), '#e5e5e5')}
      </Section>
    </>
  )
}
