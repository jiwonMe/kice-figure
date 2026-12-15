import { useEffect, useRef, useState } from 'react'
import { draw, drawingElement } from '../../render'
import type { SheetLayout } from '../../../src/maps/sheets/layout'

export function SheetPreview({
  layout,
  report,
}: {
  layout: SheetLayout
  report: (layout: SheetLayout, error?: string) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const [done, set] = useState<SheetLayout>()
  useEffect(() => {
    let live = true
    const id = window.setTimeout(async () => {
      try {
        const { width, height, group } = layout
        const drawing = await draw({
          figureVersion: 1,
          page: { width, height },
          typography: 'kice-print',
          marks: group.marks,
        })
        if (!live) return
        const scene = drawingElement(drawing.svg, new Set())
        scene.style.setProperty('--proof-aspect', String(drawing.width / drawing.height))
        host.current?.replaceChildren(scene)
        set(layout)
        report(layout)
      } catch (e) {
        if (live) report(layout, e instanceof Error ? e.message : '표를 미리 보지 못했습니다.')
      }
    }, 95)
    return () => {
      live = false
      clearTimeout(id)
    }
  }, [layout, report])
  return (
    <div className="msw-proof" aria-busy={done !== layout}>
      <div className="msw-output" ref={host} role="img" aria-label="학생용 지도와 자료표 미리보기" />
      {done !== layout && <span>미리보기 갱신 중</span>}
    </div>
  )
}
