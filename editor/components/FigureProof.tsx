import { t } from '../../src/i18n/index'
import { useEffect, useRef, useState } from 'react'
import { draw, drawingElement } from '../render'
import type { FigureMark } from '../../src/types'
import './figure-proof.css'

export type ProofLayout = { width: number; height: number; group: { marks?: FigureMark[] } }

export function FigureProof<T extends ProofLayout>({
  layout,
  label,
  report,
}: {
  label: string
  layout: T
  report: (layout: T, error?: string) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const [done, set] = useState<T>()
  useEffect(() => {
    let live = true
    const id = window.setTimeout(async () => {
      try {
        const { width, height, group } = layout
        const drawing = await draw({
          figureVersion: 1,
          page: { width, height },
          typography: 'kice-print',
          marks: group.marks ?? [],
        })
        if (!live) return
        const scene = drawingElement(drawing.svg, new Set())
        scene.style.setProperty('--proof-aspect', String(drawing.width / drawing.height))
        host.current?.replaceChildren(scene)
        set(layout)
        report(layout)
      } catch (e) {
        if (live) report(layout, e instanceof Error ? e.message : t('도판을 미리 보지 못했습니다.'))
      }
    }, 95)
    return () => {
      live = false
      clearTimeout(id)
    }
  }, [layout, report])
  return (
    <div className="msw-proof" aria-busy={done !== layout}>
      <div className="msw-output" ref={host} role="img" aria-label={label} />
      {done !== layout && <span>{t('미리보기 갱신 중')}</span>}
    </div>
  )
}
