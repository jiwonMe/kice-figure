import { memo, useState, useEffect } from 'react'
import { Check, Copy, Download } from 'lucide-react'
import { poseInfo } from '../../../src/diagrams/presenter/geometry'
import { portraitSVG } from '../../../src/diagrams/presenter/svg'
import type { ExamPresenterMark as Presenter } from '../../../src/diagrams/presenter/types'
import { download } from '../../model'

export const PortraitPreview = memo(function PortraitPreview({
  pose,
  facing,
  ink,
  shading,
  texture,
  alt,
}: Pick<Presenter, 'pose' | 'facing' | 'ink' | 'shading' | 'texture'> & { alt?: string }) {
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
  const save = () => download(poseInfo(mark.pose).title + '.svg', portraitSVG(mark), 'image/svg+xml')
  return (
    <>
      <div className="science-row portrait-facing">
        <button onClick={copy} title="선택한 인물만 벡터로 복사해 Figma에 붙여넣기">
          {result === 'copied' ? <Check size={14} /> : <Copy size={14} />}
          {result === 'copied' ? '복사했어요' : 'SVG 복사'}
        </button>
        <button onClick={save} title="선택한 인물만 투명 배경의 SVG로 저장">
          <Download size={14} />
          SVG 저장
        </button>
      </div>
      {result === 'failed' && (
        <p role="status" className="science-help">
          클립보드를 쓸 수 없습니다. SVG 저장을 사용하세요.
        </p>
      )}
    </>
  )
}
