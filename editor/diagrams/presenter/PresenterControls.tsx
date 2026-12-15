import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Crosshair, RotateCcw } from 'lucide-react'
import {
  poseInfo,
  poses,
  presenterLayout,
  reframePresenter,
  thumbnail,
} from '../../../src/diagrams/presenter/geometry'
import type { ExamPresenterMark as Presenter, PresenterPose } from '../../../src/diagrams/presenter/types'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { Numeric, Section } from '../../properties/PropertyControls'
import './presenter.css'

export function PresenterControls(props: ScienceProps<Presenter>) {
  const { mark: m, base, update } = props
  const { choose, change, num } = controls(props)
  const { source, tip, facing, scale, print } = presenterLayout(m)
  const [pin, setPin] = useState(false)
  const [focus, show] = useState<PresenterPose>()
  const resize = (patch: Parameters<typeof reframePresenter>[1], key?: string) =>
    update([[base, reframePresenter(m, patch, pin)]], key)
  function swap(pose: PresenterPose) {
    const q = poseInfo(pose)
    // Keep the scale of the scene when switching from a full figure to a bust.
    const height = Boolean(tip) === Boolean(q.hand) ? m.height : Math.round(q.height * scale * 100) / 100
    resize({ pose, height })
  }
  const target = focus ?? m.pose
  const selected = poseInfo(target)
  return (
    <>
      <Section name="인물 삽화">
        <div className="portrait-preview">
          <img src={thumbnail(target, m.facing)} alt={selected.title} draggable={false} />
        </div>
        <div className="portrait-caption" aria-live="polite">
          <strong>{selected.title}</strong>
          <span>
            {selected.width} × {selected.height}
          </span>
        </div>
        <div
          className="portrait-list"
          role="group"
          aria-label="인물 고르기"
          onPointerLeave={() => show(undefined)}
        >
          {poses.map((pose) => {
            const p = poseInfo(pose)
            return (
              <button
                type="button"
                key={pose}
                title={p.title}
                aria-label={p.title}
                aria-pressed={m.pose === pose}
                onPointerEnter={() => show(pose)}
                onFocus={() => show(pose)}
                onBlur={() => show(undefined)}
                onClick={() => {
                  if (m.pose !== pose) swap(pose)
                }}
              >
                <img src={thumbnail(pose, m.facing)} alt="" draggable={false} />
                {m.pose === pose && <Check size={13} strokeWidth={2.5} />}
              </button>
            )
          })}
        </div>
        <div className="science-row portrait-facing">
          {(
            [
              ['left', '왼쪽', ArrowLeft],
              ['right', '오른쪽', ArrowRight],
            ] as const
          ).map(([side, title, Icon]) => (
            <button key={side} aria-pressed={facing === side} onClick={() => resize({ facing: side })}>
              <Icon size={14} />
              {title}
            </button>
          ))}
          {tip && (
            <button
              title="크기·방향·인물을 바꿔도 가리키는 곳 유지"
              aria-label="손끝 고정"
              aria-pressed={pin}
              onClick={() => setPin(!pin)}
            >
              <Crosshair size={14} />
              손끝 고정
            </button>
          )}
        </div>
      </Section>
      <Section name="크기와 인쇄">
        <Numeric
          name="인물 높이"
          bounds={[1, 4000, 0.1]}
          value={m.height}
          change={(height, key) => resize({ height }, key)}
        />
        <div className="science-row portrait-original">
          <span>
            {Math.round(scale * 1000) / 10}% · {print ? '확대본' : '원본'}
          </span>
          <button
            disabled={m.height === source.height && m.detail !== 'print'}
            title="원래 비율과 픽셀 크기 복원"
            onClick={() => change({ ...reframePresenter(m, { height: source.height }, pin), detail: 'auto' })}
          >
            <RotateCcw size={13} />
            원본 크기
          </button>
        </div>
        {choose(['detail'], '인쇄 품질', { auto: '자동', native: '원본 픽셀', print: 'PDF 확대본' })}
        <p className="science-help">
          {tip ? '손끝을 가리킬 곳으로 끌어 보세요. ' : ''}
          {m.detail === 'native'
            ? '확대해도 원본 픽셀을 유지합니다.'
            : m.detail === 'print'
              ? 'PDF에서 3배로 추출한 삽화를 씁니다.'
              : '원본보다 커지면 PDF 확대본으로 전환합니다.'}
        </p>
      </Section>
      <Section name="위치" open={false}>
        {num(['x'], 'X')}
        {num(['y'], 'Y')}
      </Section>
    </>
  )
}
