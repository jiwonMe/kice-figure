import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Crosshair, RotateCcw } from 'lucide-react'
import { poseInfo, poses, presenterLayout, reframePresenter } from '../../../src/diagrams/presenter/geometry'
import type { ExamPresenterMark as Presenter, PresenterPose } from '../../../src/diagrams/presenter/types'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { Numeric, Section } from '../../properties/PropertyControls'
import { PaintField } from '../../properties/PaintField'
import { PortraitPreview, PortraitActions } from './PortraitActions'
import './presenter.css'

export function PresenterControls(props: ScienceProps<Presenter>) {
  const { mark: m, base, update } = props
  const { set, num, toggle } = controls(props)
  const { source, tip, facing, scale } = presenterLayout(m)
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
          <PortraitPreview
            pose={target}
            facing={m.facing}
            ink={m.ink}
            shading={m.shading}
            texture={m.texture}
            alt={selected.title}
          />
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
                <PortraitPreview pose={pose} facing={m.facing} texture={false} />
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
          <span>{Math.round(scale * 1000) / 10}% · 벡터</span>
          <button
            disabled={m.height === source.height}
            title="기출에 인쇄된 크기 복원"
            onClick={() => resize({ height: source.height })}
          >
            <RotateCcw size={13} />
            원본 크기
          </button>
        </div>
        <div className="science-row portrait-facing">
          {(
            [
              [1, '원본 명암'],
              [0.5, '옅게'],
              [0, '선화'],
            ] as const
          ).map(([v, label]) => (
            <button key={label} aria-pressed={(m.shading ?? 1) === v} onClick={() => set(['shading'], v)}>
              {label}
            </button>
          ))}
        </div>
        <Numeric
          name="명암 %"
          bounds={[0, 100, 1]}
          value={Math.round(100 * (m.shading ?? 1))}
          change={(v, key) => update([[[...base, 'shading'], v / 100]], key)}
        />
        <PaintField
          name="선 색상"
          value={m.ink ?? (tip && m.pose !== 'talk' ? '#050505' : '#0c0c0c')}
          change={(v, key) => update([[[...base, 'ink'], v]], key)}
        />
        {m.pose === 'discussion' && m.shading !== 0 && toggle(['texture'], '직물 무늬', true)}
        <PortraitActions mark={m} key={m.pose} />
        <p className="science-help">{tip ? '손끝을 끌어 가리킬 곳을 지정하세요. ' : ''}SVG에는 인물만 담깁니다.</p>
      </Section>
      <Section name="위치" open={false}>
        {num(['x'], 'X')}
        {num(['y'], 'Y')}
      </Section>
    </>
  )
}
