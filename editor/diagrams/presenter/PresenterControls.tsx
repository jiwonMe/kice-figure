import { t } from '../../../src/i18n/index'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Crosshair, RotateCcw } from 'lucide-react'
import { presenterHeight, presenterLayout, reframePresenter } from '../../../src/diagrams/presenter/geometry'
import type { ExamPresenterMark as Presenter, PresenterPose } from '../../../src/diagrams/presenter/types'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { Numeric, Section } from '../../properties/PropertyControls'
import { PaintField } from '../../properties/PaintField'
import { PortraitPicker } from './PortraitPicker'
import { PortraitActions } from './PortraitActions'
import './presenter.css'

const textureTitles: Partial<Record<PresenterPose, string>> = {
  discussion: t('직물 무늬'),
  relaxed: t('넥타이 격자'),
  wigRight: t('재킷 체크무늬'),
  deskRight: t('연단 나뭇결'),
}

export function PresenterControls(props: ScienceProps<Presenter>) {
  const { mark: m, base, update } = props
  const { set, num, toggle } = controls(props)
  const { source, tip, facing, scale } = presenterLayout(m)
  const texture = textureTitles[m.pose]
  const tone = Math.round(100 * (m.shading ?? 1))
  const [pin, setPin] = useState(false)
  const resize = (patch: Parameters<typeof reframePresenter>[1], key?: string) =>
    update([[base, reframePresenter(m, patch, pin)]], key)
  function swap(pose: PresenterPose) {
    const height = Math.round(((m.height * presenterHeight(pose)) / presenterHeight(m.pose)) * 1000) / 1000
    resize({ pose, height })
  }
  return (
    <>
      <Section name={t('인물 선택')} summary={t(source.title)} keepMounted>
        <PortraitPicker mark={m} choose={swap} />
      </Section>
      <Section
        name={t('크기와 방향')}
        summary={Math.round(scale * 1000) / 10 + '% · ' + (facing === 'left' ? t('왼쪽') : t('오른쪽'))}
      >
        <div className="science-row portrait-facing" data-property-name={t('인물 방향')} data-property-kind="choice">
          {(
            [
              ['left', t('왼쪽'), ArrowLeft],
              ['right', t('오른쪽'), ArrowRight],
            ] as const
          ).map(([side, title, Icon]) => (
            <button key={side} aria-pressed={facing === side} onClick={() => resize({ facing: side })}>
              <Icon size={14} />
              {title}
            </button>
          ))}
          {tip && (
            <button
              data-ui-hint={t('크기·방향·인물을 바꿔도 가리키는 곳 유지')}
              data-property-kind="flag"
              data-property-name={t('손끝 고정')}
              aria-label={t('손끝 고정')}
              aria-pressed={pin}
              onClick={() => setPin(!pin)}
            >
              <Crosshair size={14} />
              {t('손끝 고정')}
            </button>
          )}
        </div>

        <Numeric
          name={t('인물 높이')}
          bounds={[1, 4000, 0.1]}
          value={m.height}
          change={(height, key) => resize({ height }, key)}
        />
        <div className="science-row portrait-original">
          <span>{t('{0}% · 벡터', Math.round(scale * 1000) / 10)}</span>
          <button
            disabled={m.height === source.height}
            title={t('기출에 인쇄된 크기 복원')}
            onClick={() => resize({ height: source.height })}
          >
            <RotateCcw size={13} />
            {t('원본 크기')}
          </button>
        </div>
      </Section>
      <Section name={t('명암과 선')} summary={tone === 0 ? t('선화') : tone + '%'}>
        <div className="science-row portrait-facing portrait-tones">
          {(
            [
              [1, t('원본 명암')],
              [0.5, t('옅게')],
              [0, t('선화')],
            ] as const
          ).map(([v, label]) => (
            <button key={label} aria-pressed={(m.shading ?? 1) === v} onClick={() => set(['shading'], v)}>
              {label}
            </button>
          ))}
        </div>
        <Numeric
          name={t('명암 %')}
          bounds={[0, 100, 1]}
          value={tone}
          change={(v, key) => update([[[...base, 'shading'], v / 100]], key)}
        />
        <PaintField
          name={t('선 색상')}
          value={m.ink ?? '#050505'}
          change={(v, key) => update([[[...base, 'ink'], v]], key)}
        />
        {texture && m.shading !== 0 && toggle(['texture'], texture, true)}
      </Section>
      <Section name={t('위치')} open={false} summary={'X ' + Math.round(m.x) + '  Y ' + Math.round(m.y)}>
        {num(['x'], 'X')}
        {num(['y'], 'Y')}
        {tip && <p className="science-help">{t('캔버스에서 손끝을 끌어 가리킬 곳을 지정하세요.')}</p>}
      </Section>
      <Section name={t('인물 내보내기')} summary="SVG">
        <PortraitActions mark={m} key={m.pose} />
        <p className="science-help">{t('배경과 주석을 제외한 인물만 저장합니다.')}</p>
      </Section>
    </>
  )
}
