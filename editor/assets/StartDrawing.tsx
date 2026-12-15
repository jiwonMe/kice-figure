import { CarFront, ImageUp, FlaskConical } from 'lucide-react'
import { useLab } from '../physics/suspension/LabProvider'
import { useIllustrations } from '../illustration/IllustrationProvider'
import { useMaps } from '../maps/MapProvider'
import { ArrowRight, Component, Map, Globe2, Route, Pentagon } from 'lucide-react'
import type { Tool } from '../model'
import { definitions } from '../drawing/drawing-tools'

const shortcuts: [Tool, string][] = [
  ['rule', '선'],
  ['arrow', '화살표'],
  ['rect', '사각형'],
  ['circle', '원'],
  ['pen', '펜'],
  ['pencil', '연필'],
  ['text', '텍스트'],
  ['formula', '수식'],
  ['dimension', '치수선'],
  ['angle', '각도'],
  ['plotAxes', '그래프'],
  ['plotColumns', '막대'],
  ['tableGrid', '표'],
  ['ruler', '수직선'],
  ['spring', '용수철'],
  ['flowBox', '순서도'],
  ['slope', '빗면'],
  ['wire', '회로'],
  ['motionArc', '포물선'],
  ['roundArc', '원호'],
  ['swing', '진자'],
  ['strataBox', '지층'],
  ['waveLine', '물결선'],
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
  const resumeScience = lab.pending.some((key) => key !== 'suspensionLab')
  const resumeRoad = lab.pending.includes('suspensionLab')
  const maps = useMaps()
  return (
    <section className="start-drawing" aria-label="그리기 시작">
      <h3>바로 그리기</h3>
      <div>
        <button onClick={() => maps.start('koreaMap')} data-ui-hint="" aria-description="시도와 시군구를 선택해 기호와 음영 넣기">
          <Map />한국 지도
        </button>
        <button onClick={() => maps.start('worldMap')} data-ui-hint="" aria-description="국가와 지점을 검색하고 경로 그리기">
          <Globe2 />세계 지도
        </button>
        <button onClick={() => maps.start('koreaMap','track')} data-ui-hint="" aria-description="한국 지도에서 도로와 철도 노선 그리기">
          <Route />노선도
        </button>
        <button onClick={() => maps.start('worldMap','zone')} data-ui-hint="" aria-description="세계 지도에서 해안선에 맞춰 음영이나 빗금 영역 그리기">
          <Pentagon />영역 지도
        </button>
        <button onClick={() => images.start()} data-ui-hint="" aria-description="이미지를 생성하거나 불러와 보조선과 설명 넣기"><ImageUp />삽화·주석</button>
        <button onClick={() => lab.science()} data-ui-hint="" aria-label="통합과학 실험실"
          data-resume={resumeScience || undefined}
          aria-description={resumeScience ? '통합과학 실험 이어서 하기' : '통합과학 1·2 실험과 측정 자료'}>
          <FlaskConical />통합과학
        </button>
        <button onClick={lab.start} data-ui-hint="" aria-label="노면 응답 실험실"
          data-resume={resumeRoad || undefined}
          aria-description={resumeRoad ? '노면 응답 실험 이어서 하기' : '노면 응답 실험실 열기'}>
          <CarFront />노면 실험실
        </button>
        {shortcuts.map(([key, label]) => {
          const [name, Icon, shortcut, tip] = definitions[key]
          return (
            <button
              key={key}
              data-ui-hint="" aria-description={name + ' (' + shortcut + ') · ' + tip}
              aria-label={label + ' 도구 선택'}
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
        전체 요소 찾아보기
        <ArrowRight />
      </button>
      <p aria-live="polite">
        {tool === 'select'
          ? '도구를 고른 뒤 종이 위에 그리세요. 도구 옆 화살표를 누르면 더 많은 도구가 열립니다.'
          : definitions[tool][3]}
      </p>
    </section>
  )
}
