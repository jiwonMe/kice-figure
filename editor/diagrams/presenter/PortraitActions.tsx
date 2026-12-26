import { t } from '../../../src/i18n/index'
import { memo, useState, useEffect, useRef } from 'react'
import { Check, Copy, Download, ImageOff } from 'lucide-react'
import { poseInfo } from '../../../src/diagrams/presenter/geometry'
import { portraitSVG } from '../../../src/diagrams/presenter/svg'
import type { ExamPresenterMark as Presenter } from '../../../src/diagrams/presenter/types'
import { download } from '../../model'
import { loadPortrait, portraitReady } from './portrait-library'

const waiting = new WeakMap<Element, () => void>()
let observer: IntersectionObserver | undefined

function whenVisible(el: Element, load: () => void) {
  if (typeof IntersectionObserver === 'undefined') return load()
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        observer?.unobserve(entry.target)
        waiting.get(entry.target)?.()
        waiting.delete(entry.target)
      }
    },
    { rootMargin: '90px' },
  )
  waiting.set(el, load)
  observer.observe(el)
  return () => {
    waiting.delete(el)
    observer?.unobserve(el)
  }
}

export const PortraitPreview = memo(function PortraitPreview({
  pose,
  facing,
  ink,
  shading,
  texture,
  alt,
}: Pick<Presenter, 'pose' | 'facing' | 'ink' | 'shading' | 'texture'> & { alt?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [state, status] = useState<{ pose: string; failed: boolean }>()
  const ready = portraitReady(pose)
  useEffect(() => {
    if (ready || !ref.current) return
    let active = true
    const stop = whenVisible(ref.current, () => {
      void loadPortrait(pose).then(
        () => {
          if (active) status({ pose, failed: false })
        },
        () => {
          if (active) status({ pose, failed: true })
        },
      )
    })
    return () => {
      active = false
      stop?.()
    }
  }, [ready, pose])
  if (!ready) {
    const failed = state?.pose === pose && state.failed
    return (
      <span ref={ref} className="portrait-wait" aria-busy={!failed}>
        {failed && <ImageOff aria-label={t('원화를 불러오지 못했습니다')} size={16} />}
      </span>
    )
  }
  const svg = portraitSVG({
    type: 'examPresenter',
    x: 0,
    y: 0,
    pose,
    facing,
    ink,
    shading,
    texture,
    height: poseInfo(pose).height,
  })
  return (
    <img alt={alt ?? ''} draggable={false} src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)} />
  )
})

export function PortraitActions({ mark }: { mark: Presenter }) {
  const [result, show] = useState<'copied' | 'failed'>()
  useEffect(() => {
    if (!result) return
    const id = setTimeout(() => show(undefined), 2500)
    return () => clearTimeout(id)
  }, [result])
  async function copy() {
    try {
      await navigator.clipboard.writeText(portraitSVG(mark))
      show('copied')
    } catch {
      show('failed')
    }
  }
  const save = () => download(t(poseInfo(mark.pose).title) + '.svg', portraitSVG(mark), 'image/svg+xml')
  return (
    <>
      <div className="science-row portrait-facing">
        <button
          data-property-name={t('SVG 복사')}
          data-property-kind="action"
          onClick={copy}
          data-ui-hint={t('선택한 인물만 벡터로 복사해 Figma에 붙여넣기')}
        >
          {result === 'copied' ? <Check size={14} /> : <Copy size={14} />}
          {result === 'copied' ? t('복사했어요') : t('SVG 복사')}
        </button>
        <button
          data-property-name={t('SVG 저장')}
          data-property-kind="action"
          onClick={save}
          data-ui-hint={t('선택한 인물만 투명 배경의 SVG로 저장')}
        >
          <Download size={14} />
          {t('SVG 저장')}
        </button>
      </div>
      {result === 'failed' && (
        <p role="status" className="science-help">
          {t('클립보드를 쓸 수 없습니다. SVG 저장을 사용하세요.')}
        </p>
      )}
    </>
  )
}
