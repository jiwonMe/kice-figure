import { t } from '../../src/i18n/index'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { Check, Lasso, Scan, X } from 'lucide-react'
import { maxEdge, readInk } from '../../src/charts/digitize/ink'
import type { Paper } from '../../src/charts/digitize/chart'
import { traceOutline, referenceBox } from '../../src/drawing/trace-outline'
import type { ContourDrawingMark } from '../../src/drawing/contour-types'
import { curvePath } from '../../src/graphics/cubic'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'

function sample(image: HTMLImageElement, page: Paper, area: Point[], shaded: boolean) {
  if (!image.naturalWidth || !image.naturalHeight) throw Error(t('원본을 불러온 뒤 다시 시도해 주세요.'))
  const { x, y, scale } = referenceBox(page, { width: image.naturalWidth, height: image.naturalHeight })
  const xs = area.map((p) => (p.x - x) / scale),
    ys = area.map((p) => (p.y - y) / scale)
  const left = Math.max(0, Math.floor(Math.min(...xs))),
    top = Math.max(0, Math.floor(Math.min(...ys)))
  const w = Math.min(image.naturalWidth, Math.ceil(Math.max(...xs))) - left
  const h = Math.min(image.naturalHeight, Math.ceil(Math.max(...ys))) - top
  if (w < 3 || h < 3) throw Error(t('원본 위에 조금 더 크게 그려 주세요.'))
  const k = Math.min(1, maxEdge / Math.max(w, h))
  const canvas = document.createElement('canvas')
  const width = (canvas.width = Math.max(8, Math.round(w * k)))
  const height = (canvas.height = Math.max(8, Math.round(h * k)))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error(t('원본을 읽을 수 없습니다.'))
  area.forEach((_, i) => ctx.lineTo(((xs[i] - left) * width) / w, ((ys[i] - top) * height) / h))
  ctx.clip()
  ctx.drawImage(image, left, top, w, h, 0, 0, width, height)
  return traceOutline(
    readInk(ctx.getImageData(0, 0, width, height)),
    {
      x: x + left * scale,
      y: y + top * scale,
      width: w * scale,
      height: h * scale,
    },
    shaded,
  )
}

export function OutlineTools({
  image,
  page,
  insert,
  close,
}: {
  image: HTMLImageElement
  page: Paper
  insert: (m: ContourDrawingMark) => Promise<boolean> | undefined
  close: () => void
}) {
  const [lasso, free] = useState(false)
  const [shaded, shade] = useState(false)
  const [area, select] = useState<Point[]>([])
  const [draft, preview] = useState<ContourDrawingMark>()
  const [message, tell] = useState('')
  const [saving, save] = useState(false)
  const drag = useRef<{ id: number; start: Point; points: Point[] } | null>(null)
  function reset() {
    drag.current = null
    select([])
    preview(undefined)
    tell('')
  }
  function trace(points: Point[], useShades: boolean) {
    try {
      preview(sample(image, page, points, useShades))
      tell('')
    } catch (e) {
      preview(undefined)
      tell(e instanceof Error && e.name === 'Error' ? e.message : t('원본을 읽을 수 없습니다.'))
    }
  }
  async function add() {
    if (!draft || saving) return
    save(true)
    try {
      if (await insert(draft)) reset()
      else tell(t('윤곽을 추가할 수 없습니다.'))
    } catch {
      tell(t('윤곽을 추가할 수 없습니다. 더 작은 영역을 선택해 보세요.'))
    } finally {
      save(false)
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.target as HTMLElement)?.closest('input, textarea, [contenteditable=true], [role=dialog]')) return
      if (e.key === 'Escape') {
        if (area.length) reset()
        else close()
      } else if (e.key === 'Enter' && draft && !(e.target as HTMLElement)?.closest('button')) void add()
      else return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })
  function at(e: PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
    const y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))
    return { x: x * page.width, y: y * page.height }
  }
  function sweep(e: PointerEvent<SVGSVGElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId || saving) return
    const a = d.start,
      b = at(e)
    const points = lasso ? [...d.points, b] : [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }]
    d.points = points
    select(points)
    return points
  }
  return (
    <>
      <div className="reference-modes">
        <button aria-label={t('사각 영역')} aria-pressed={!lasso} data-ui-hint="" onClick={() => free(false)}>
          <Scan />
          <span>{t('사각형')}</span>
        </button>
        <button aria-label={t('자유 영역')} aria-pressed={lasso} data-ui-hint="" onClick={() => free(true)}>
          <Lasso />
          <span>{t('올가미')}</span>
        </button>
      </div>
      <div className="reference-modes">
        {[t('선화'), t('명암')].map((name, i) => (
          <button
            key={name}
            aria-pressed={shaded === !!i}
            onClick={() => {
              shade(!!i)
              if (area.length) trace(area, !!i)
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <span className="outline-status" role="status">
        {message || (draft ? t('경로 {0}개', draft.shapes.length) : t('따라 그릴 부분을 드래그하세요'))}
      </span>
      <button
        className="trace-launch"
        aria-label={t('윤곽 추가')}
        data-ui-hint=""
        aria-description={t('편집할 수 있는 펜 경로로 추가 (Enter)')}
        disabled={!draft || saving}
        onClick={add}
      >
        <Check />
        <span>{t('윤곽 추가')}</span>
      </button>
      <button aria-label={t('윤곽 따기 종료')} data-ui-hint="" aria-description={t('윤곽 따기 종료 (Esc)')} onClick={close}>
        <X />
      </button>
      {image.parentElement &&
        createPortal(
          <svg
            className="outline-area"
            viewBox={'0 0 ' + page.width + ' ' + page.height}
            aria-label={t('윤곽 선택 영역')}
            onPointerDown={(e) => {
              if (saving || e.button !== 0 || !e.isPrimary) return
              e.preventDefault()
              e.currentTarget.setPointerCapture(e.pointerId)
              e.currentTarget.focus()
              const start = at(e)
              reset()
              drag.current = { id: e.pointerId, start, points: [start] }
              select([start])
            }}
            tabIndex={-1}
            onPointerMove={sweep}
            onPointerUp={(e) => {
              const points = sweep(e)
              if (!points) return
              drag.current = null
              trace(points, shaded)
            }}
            onLostPointerCapture={() => {
              if (drag.current) reset()
            }}
          >
            {area.length > 1 && (
              <polygon
                points={area.map((p) => p.x + ',' + p.y).join(' ')}
                fill={draft ? 'none' : '#0d99ff22'}
                stroke="#0d99ff"
                strokeDasharray="4 3"
                vectorEffect="non-scaling-stroke"
              />
            )}
            {draft && (
              <g transform={'translate(' + draft.x + ' ' + draft.y + ')'}>
                {draft.shapes.map((s) => (
                  <path key={s.id} d={curvePath([...s.knots, s.knots[0]]) + 'Z'} fill={s.fill} />
                ))}
              </g>
            )}
          </svg>,
          image.parentElement,
        )}
    </>
  )
}
