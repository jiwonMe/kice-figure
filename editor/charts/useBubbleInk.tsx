import { t } from '../../src/i18n/index'
import { useEffect, useState, type PointerEvent } from 'react'
import { Check, ClipboardPaste, Scaling, CirclePlus, Trash2 } from 'lucide-react'
import { node, type Document } from '../model'
import type { BubbleChartMark as Chart } from '../../src/charts/bubble-types'
import { bubbleLayout } from '../../src/charts/bubble-geometry'
import { bubbleXY, bubbleSize, fitBubble, addBubble, readBubbleTable } from '../../src/charts/bubble-edit'
import { areaRadius } from '../../src/charts/area-key'
import { useLayerOrigin } from '../canvas/useLayerOrigin'
import { usePlacement } from '../canvas/usePlacement'
import { Badge, formatSize } from '../canvas/GripPrimitives'
import { ChartPaste } from './ChartPaste'
type Props = {
  doc: Document
  id: string
  svg: SVGSVGElement
  z: number
  enabled: boolean
  editPart: (part: string, next: Chart) => void
}
type Press = PointerEvent<HTMLDivElement>
type Ghost = { x: number; y: number; r: number; point: { x: number; y: number }; value: number }
export function useBubbleInk({ doc, id, svg, z, enabled, editPart }: Props) {
  const current = id && enabled ? node(doc, id) : undefined
  const m = current?.type === 'bubbleChart' ? (current as Chart) : undefined
  const o = useLayerOrigin(m, id, svg, z)
  const { mode, choose, active, leave, finish, ghost, preview } = usePlacement<'draw' | 'paste', Ghost>(id, !!m)
  const [input, type] = useState('')
  const [error, report] = useState('')
  // The first point in a fresh plot replaces the examples in one undoable edit.
  const [restart, reset] = useState(false)
  useEffect(() => {
    type('')
    report('')
    reset(false)
  }, [id])
  function place(e: Press) {
    if (!m || !o || mode !== 'draw' || (!restart && m.points.length >= 512)) return
    const box = svg.getBoundingClientRect()
    const x = (e.clientX - box.left) / z - o.x,
      y = (e.clientY - box.top) / z - o.y
    if (x < 0 || x > m.width || y > 0 || y < -m.height) return
    const point = bubbleXY(m, x, y, e.shiftKey, e.ctrlKey || e.metaKey)
    const l = bubbleLayout(m),
      value = m.dotRadius ? m.referenceValue : m.referenceValue / 2
    return {
      point,
      x: l.x.position(point.x),
      y: l.y.position(point.y),
      r: m.dotRadius ?? areaRadius(m, value),
      value,
    }
  }
  const track = (e: Press) => preview(place(e))
  function start(e: Press) {
    const anchor = place(e)
    if (!anchor || !m) return
    preview(anchor)
    const proposed = (dx: number, dy: number, event: Press) => {
      const distance = Math.hypot(dx, dy)
      if (m.dotRadius || distance * z < 4) return anchor
      const value = bubbleSize(m, distance, event.shiftKey, event.ctrlKey || event.metaKey)
      return { ...anchor, value, r: areaRadius(m, value) }
    }
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: leave,
      move: (dx: number, dy: number, event: Press) => preview(proposed(dx, dy, event)),
      finish: (dx: number, dy: number, event: Press) => {
        const q = proposed(dx, dy, event)
        leave()
        const next = addBubble(restart ? { ...m, points: [] } : m, q.point, q.value)
        if (next !== m) editPart('points:' + (next.points.length - 1), next)
        reset(false)
      },
    }
  }
  if (!m || !o) return { active: false, track, start, finish, leave }
  function apply() {
    if (!m) return
    try {
      const next = readBubbleTable(m, input)
      editPart('chart', next)
      type('')
      report('')
      reset(false)
      finish()
    } catch (e) {
      report(e instanceof Error ? e.message : t('자료를 확인하세요.'))
    }
  }
  const guides = active && mode === 'draw' && ghost && (
    <g transform={'translate(' + [o.x * z, o.y * z] + ')'} pointerEvents="none">
      <g stroke="#0d99ff" strokeWidth="1.35" fill="#0d99ff23">
        <path d={'M0,' + ghost.y * z + 'H' + ghost.x * z + 'V0'} strokeDasharray="4 4" fill="none" />
        <circle cx={ghost.x * z} cy={ghost.y * z} r={ghost.r * z} />
        <circle cx={ghost.x * z} cy={ghost.y * z} r={3.5} fill="#fff" />
      </g>
      <Badge
        x={ghost.x * z}
        y={(ghost.y - ghost.r) * z - 20}
        text={
          formatSize(ghost.point.x) +
          ', ' +
          formatSize(ghost.point.y) +
          (m.dotRadius ? '' : t(' · 크기 {0}', formatSize(ghost.value)))
        }
      />
    </g>
  )
  const bar = (
    <div
      className="float plot-ink column-ink"
      data-slot="plot-ink"
      data-paste={mode === 'paste' || undefined}
      role="group"
      aria-label={m.dotRadius ? t('산점도 편집') : t('거품 그래프 편집')}
      onWheel={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {mode === 'paste' ? (
        <ChartPaste
          name={m.dotRadius ? t('산점도 표 붙여넣기') : t('거품 그래프 표 붙여넣기')}
          value={input}
          change={(v) => {
            type(v)
            report('')
          }}
          error={error}
          close={finish}
          apply={apply}
          hint={
            m.dotRadius
              ? t('가로 값 · 세로 값 두 열을 붙여넣으세요. 첫 열에 기호를 추가하거나 첫 행에 축 제목을 넣을 수 있어요.')
              : t('기호 · 가로 값 · 세로 값 · 크기 값 순서로 붙여넣으세요. 첫 행에 제목을 넣으면 축과 범례에 사용합니다.')
          }
          placeholder={
            m.dotRadius
              ? t('기호\t가로\t세로\nA\t12\t21\nB\t81\t25')
              : t('기호\t가로\t세로\t크기\nA\t10\t4\t800\nB\t14\t6\t1500')
          }
        />
      ) : (
        <>
          <div className="plot-ink-row column-hint">
            <button
              data-ui-hint="" aria-description={m.dotRadius ? t('클릭해 점 추가') : t('클릭해 원 추가 · 드래그로 크기 지정')}
              aria-label={m.dotRadius ? t('점 찍기') : t('원 그리기')}
              aria-pressed={active && !restart}
              onClick={() => {
                if (active && !restart) finish()
                else {
                  reset(false)
                  choose('draw')
                }
              }}
            >
              <CirclePlus />
              {m.dotRadius ? t('점 찍기') : t('원 그리기')}
            </button>
            <button
              data-ui-hint="" aria-description={m.dotRadius ? t('첫 점을 찍으면 예시 값을 비웁니다') : t('첫 원을 놓으면 예시 값을 비웁니다')}
              aria-label={m.dotRadius ? t('처음부터 점 찍기') : t('처음부터 원 그리기')}
              aria-pressed={active && restart}
              onClick={() => {
                if (active && restart) finish()
                else {
                  reset(true)
                  choose('draw')
                }
              }}
            >
              <Trash2 />
              {t('새로 그리기')}
            </button>
            <button
              data-ui-hint="" aria-description={t('입력한 값에 맞춰 축과 범례 조절')}
              aria-label={t('자료에 맞춤')}
              onClick={() => {
                finish()
                editPart('chart', fitBubble(m, true))
              }}
            >
              <Scaling />
            </button>
            <button
              data-ui-hint=""
              aria-label={t('표 붙여넣기')}
              onClick={() => {
                leave()
                choose('paste')
              }}
            >
              <ClipboardPaste />{t('표 붙여넣기')}
            </button>
            {active && (
              <button
                className="plot-submit"
                data-ui-hint="" aria-description={t('완료 · Esc')}
                aria-label={m.dotRadius ? t('점 찍기 완료') : t('원 그리기 완료')}
                onClick={finish}
              >
                <Check />
              </button>
            )}
          </div>
          {active && (
            <small>
              {t('{0}{1} · Shift 눈금 맞춤 · Ctrl/⌘ 정밀 조절', restart ? t('처음 놓을 때 기존 값이 지워집니다 · ') : '', m.dotRadius ? t('눌러서 점 추가') : t('중심에서 둘레까지 끌기'))}
            </small>
          )}
        </>
      )}
    </div>
  )
  return { active, bar, guides, start, track, leave, finish }
}
