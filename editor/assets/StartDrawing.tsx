import { t as tr } from '../../src/i18n/index'
import { CarFront, ImageUp, FlaskConical } from 'lucide-react'
import { useLab } from '../physics/suspension/LabProvider'
import { useIllustrations } from '../illustration/IllustrationProvider'
import { useMaps } from '../maps/MapProvider'
import { ArrowRight, Component, Map, Globe2, Route, Pentagon } from 'lucide-react'
import type { Tool } from '../model'
import { definitions } from '../drawing/drawing-tools'

const shortcuts: [Tool, string][] = [
  ['rule', tr('선')],
  ['arrow', tr('화살표')],
  ['rect', tr('사각형')],
  ['circle', tr('원')],
  ['pen', tr('펜')],
  ['pencil', tr('연필')],
  ['text', tr('텍스트')],
  ['formula', tr('수식')],
  ['dimension', tr('치수선')],
  ['angle', tr('각도')],
  ['plotAxes', tr('그래프')],
  ['plotColumns', tr('막대')],
  ['tableGrid', tr('표')],
  ['ruler', tr('수직선')],
  ['spring', tr('용수철')],
  ['flowBox', tr('순서도')],
  ['slope', tr('빗면')],
  ['wire', tr('회로')],
  ['motionArc', tr('포물선')],
  ['roundArc', tr('원호')],
  ['swing', tr('진자')],
  ['strataBox', tr('지층')],
  ['waveLine', tr('물결선')],
]

export function StartDrawing({
  tool,
  choose,
  assets,
}: {
  tool: Tool
  choose: (t: Tool) => void
  assets: () => void
}) {
  const images = useIllustrations()
  const lab = useLab()
  const resumeRoad = lab.pending.has('suspensionLab')
  const resumeScience = lab.pending.size > (resumeRoad ? 1 : 0)
  const maps = useMaps()
  return (
    <section className="start-drawing" aria-label={tr('그리기 시작')}>
      <h3>{tr('바로 그리기')}</h3>
      <div>
        <button onClick={() => maps.start('koreaMap')} data-ui-hint="" aria-description={tr('시도와 시군구를 선택해 기호와 음영 넣기')}>
          <Map />{tr('한국 지도')}
        </button>
        <button onClick={() => maps.start('worldMap')} data-ui-hint="" aria-description={tr('국가와 지점을 검색하고 경로 그리기')}>
          <Globe2 />{tr('세계 지도')}
        </button>
        <button onClick={() => maps.start('koreaMap','track')} data-ui-hint="" aria-description={tr('한국 지도에서 도로와 철도 노선 그리기')}>
          <Route />{tr('노선도')}
        </button>
        <button onClick={() => maps.start('worldMap','zone')} data-ui-hint="" aria-description={tr('세계 지도에서 해안선에 맞춰 음영이나 빗금 영역 그리기')}>
          <Pentagon />{tr('영역 지도')}
        </button>
        <button onClick={() => images.start()} data-ui-hint="" aria-description={tr('이미지를 생성하거나 불러와 보조선과 설명 넣기')}><ImageUp />{tr('삽화·주석')}</button>
        <button onClick={() => lab.science()} data-ui-hint="" aria-label={tr('통합과학 실험실')}
          data-resume={resumeScience || undefined}
          aria-description={resumeScience ? tr('통합과학 실험 이어서 하기') : tr('통합과학 1·2 실험과 측정 자료')}>
          <FlaskConical />{tr('통합과학')}
        </button>
        <button onClick={lab.start} data-ui-hint="" aria-label={tr('노면 응답 실험실')}
          data-resume={resumeRoad || undefined}
          aria-description={resumeRoad ? tr('노면 응답 실험 이어서 하기') : tr('노면 응답 실험실 열기')}>
          <CarFront />{tr('노면 실험실')}
        </button>
        {shortcuts.map(([key, label]) => {
          const [name, Icon, shortcut, tip] = definitions[key]
          return (
            <button
              key={key}
              data-ui-hint="" aria-description={name + ' (' + shortcut + ') · ' + tip}
              aria-label={tr('{0} 도구 선택', label)}
              aria-pressed={tool === key}
              onClick={() => choose(key)}
            >
              <Icon />
              {label}
              <kbd>{shortcut}</kbd>
            </button>
          )
        })}
      </div>
      <button className="start-assets" onClick={assets}>
        <Component />
        {tr('전체 요소 찾아보기')}
        <ArrowRight />
      </button>
      <p aria-live="polite">
        {tool === 'select'
          ? tr('도구를 고른 뒤 종이 위에 그리세요. 도구 옆 화살표를 누르면 더 많은 도구가 열립니다.')
          : definitions[tool][3]}
      </p>
    </section>
  )
}
