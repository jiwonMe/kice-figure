import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { useEffect, useState, type PointerEvent } from 'react'
import {
  Circle,
  CircleDot,
  Check,
  BetweenHorizontalStart,
  ArrowLeftRight,
  RectangleHorizontal,
  Brackets,
  Minus,
  SeparatorVertical,
} from 'lucide-react'
import { addNumberItem, isLinePoint, snapNumber, type RulerItem } from '../../src/charts/number-line-edit'
import { numberLineLayout, pointSize, valueText } from '../../src/charts/number-line-geometry'
import { pointName, pointNames, type PointNames } from '../../src/charts/plot-points'
import type { NumberLineMark as Scale } from '../../src/charts/number-line-types'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'
import { node, type Document } from '../model'
import { Badge } from '../canvas/GripPrimitives'
import { useLayerOrigin } from '../canvas/useLayerOrigin'

type Name = Exclude<PointNames, 'coords'>
type Press = PointerEvent<HTMLDivElement>
const modes = [
  ['dot', t('점'), CircleDot],
  ['open', t('빈 점'), Circle],
  ['tick', t('눈금'), SeparatorVertical],
  ['interval', t('구간'), Minus],
  ['bars', t('평행선'), BetweenHorizontalStart],
  ['bracket', t('괄호'), Brackets],
  ['box', t('상자'), RectangleHorizontal],
  ['arrows', t('길이'), ArrowLeftRight],
] as const
type Sample = { from: number; to: number; offset: number }
function RulerPreview({
  m,
  z,
  origin,
  mode,
  hover,
  names,
}: {
  m: Scale
  z: number
  origin: Point
  mode: RulerItem
  hover: Sample
  names: Name
}) {
  const { at, fs, points, unit } = numberLineLayout(m)
  const { from, to, offset } = hover,
    point = isLinePoint(mode)
  const a = at(from, point ? 0 : offset),
    b = at(to, point ? 0 : offset)
  const num = points.filter((q) => q.mark).length
  const name = point && mode !== 'tick' ? pointName(names, num, { x: to, y: 0 }) : ''
  const raw = valueText(to, m.powers)
  const print = m.powers && to !== 0 ? '10 ^ ' + Number(to.toPrecision(5)) : String(+Number(raw).toPrecision(5))
  const cross = at(to, 0),
    tip = at(to, point ? -fs * 0.9 : offset)
  const w = Math.abs(from - to) * unit,
    half = fs * 0.68
  return (
    <g className="plot-ink-guide" pointerEvents="none">
      <g
        transform={'scale(' + z + ') translate(' + origin.x + ' ' + origin.y + ')'}
        stroke="currentColor"
        fill="none"
        strokeWidth={1.4 / z}
      >
        <g transform={'translate(' + a.x + ' ' + a.y + ')' + (m.vertical ? ' rotate(-90)' : '')}>
          {point ? (
            mode === 'tick' ? (
              <path d={'M0,' + -fs * 0.28 + 'v' + fs * 0.56} />
            ) : (
              <circle r={pointSize(mode, fs)} fill={mode === 'dot' ? 'currentColor' : 'white'} />
            )
          ) : (
            <g transform={to < from ? 'scale(-1,1)' : undefined}>
              {mode === 'bars' || mode === 'box' ? (
                <>
                  <path d={'M0,' + -half + 'h' + w + 'M0,' + half + 'h' + w} />
                  {mode === 'box' && <rect y={-half} width={w} height={2 * half} />}
                </>
              ) : mode === 'bracket' ? (
                <path d={'M0,0v' + (offset > 0 ? 1 : -1) * fs * 0.5 + 'h' + w + 'V0'} />
              ) : (
                <>
                  <path d={'M0,0h' + w} />
                  {mode === 'interval' ? (
                    <>
                      <circle r={fs * 0.185} fill="currentColor" />
                      <circle cx={w} r={fs * 0.185} fill="white" />
                    </>
                  ) : (
                    <path d={'M6,-4 0,0 6,4M' + (w - 6) + ',-4l6,4 -6,4'} />
                  )}
                </>
              )}
            </g>
          )}
        </g>
        {point && <circle cx={a.x} cy={a.y} r={Math.max(10 / z, fs * 0.27)} opacity=".6" />}
        <g opacity=".6" strokeDasharray={3 / z + ' ' + 3 / z}>
          {!point && <line x1={a.x} y1={a.y} x2={at(from).x} y2={at(from).y} />}
          <line x1={b.x} y1={b.y} x2={cross.x} y2={cross.y} />
        </g>
        {name && (
          <text
            x={tip.x}
            y={tip.y}
            dominantBaseline="central"
            textAnchor="middle"
            stroke="none"
            fill="currentColor"
            fontSize={fs}
          >
            {name}
          </text>
        )}
      </g>
      <Badge
        x={(b.x + origin.x) * z}
        y={(b.y + origin.y) * z - (point ? fs * 1.4 : fs * 0.7) * z - 18}
        kind="readout"
        text={point ? print : Number(from.toPrecision(5)) + ' → ' + Number(to.toPrecision(5))}
      />
    </g>
  )
}
export function useNumberLine({
  doc,
  id,
  svg,
  z,
  enabled,
  editPart,
}: {
  doc: Document
  id: string
  svg: SVGSVGElement
  z: number
  enabled: boolean
  editPart: (part: string, m: Scale) => void
}) {
  const mark = enabled && id ? node(doc, id) : undefined
  const m = mark?.type === 'numberLine' ? (mark as Scale) : undefined
  const origin = useLayerOrigin(m, id, svg, z)
  const [mode, choose] = useState<RulerItem>()
  const [names, setNames] = useState<Name>('letters')
  const [hover, show] = useState<Sample>()
  const active = !!m && !!mode
  const leave = () => show(undefined)
  function finish() {
    choose(undefined)
    leave()
  }
  useEffect(() => {
    finish()
  }, [id, enabled])
  useEffect(() => {
    if (!active) return
    const key = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        (e.target as Element).closest('input,textarea,select,[role=combobox],[role=menu],[role=dialog]')
      )
        return
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault()
        e.stopImmediatePropagation()
        finish()
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [active])
  const sample = (e: Press, start?: Sample) => {
    if (!mode || !m || !origin) return
    const box = svg.getBoundingClientRect(),
      x = (e.clientX - box.left) / z - origin.x,
      y = (e.clientY - box.top) / z - origin.y
    const { value, project, min, max, fs } = numberLineLayout(m)
    const free = e.ctrlKey || e.metaKey
    const n = snapNumber(m, value(x, y), z, e.shiftKey, free)
    const to = free ? n : Math.min(max, Math.max(min, n))
    const from = isLinePoint(mode) ? to : (start?.from ?? to)
    let offset = project(x, y).v
    if (!free) {
      const row = m.spans?.find((q) => Math.abs(q.offset - offset) * z < 7)
      if (row) offset = row.offset
      else if (Math.abs(offset) < fs * 0.7) offset = mode === 'interval' ? 0 : -fs * 1.55
    }
    return { from, to, offset: start?.offset ?? +offset.toFixed(3) }
  }
  function track(e: Press) {
    if (active) show(sample(e))
  }
  function start(e: Press) {
    if (!m || !mode || !origin) return
    const a = sample(e)
    if (!a) return
    const b = svg.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) {
      finish()
      return
    }
    show(a)
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: leave,
      move: (_: number, __: number, event: Press) => show(sample(event, a)),
      finish: (_: number, __: number, event: Press) => {
        const q = sample(event, a)
        leave()
        if (!q) return
        const result = addNumberItem(m, mode, q.from, q.to, q.offset, names)
        editPart(result.part, result.mark)
      },
    }
  }
  const bar = m && origin && (
    <div
      className="float plot-ink ruler-ink"
      data-slot="plot-ink"
      role="group"
      aria-label={t('수직선에 추가')}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="plot-ink-row">
        {modes.map(([k, label, Icon]) => (
          <button
            key={k}
            aria-pressed={k === mode}
            aria-label={t('{0} 놓기', label)}
            data-ui-hint=""
            onClick={() => {
              choose(mode === k ? undefined : k)
              leave()
            }}
          >
            <Icon />
            <span>{label}</span>
          </button>
        ))}
        {active && (
          <button
            className="plot-submit"
            data-ui-hint="" aria-description={t('추가 마치기 (Enter)')}
            aria-label={t('수직선 편집 완료')}
            onClick={finish}
          >
            <Check />
          </button>
        )}
      </div>
      {mode && (
        <div className="plot-ink-row plot-style">
          {(mode === 'dot' || mode === 'open') && (
            <SearchSelect value={names} aria-label={t('점 이름')} onValueChange={(next) => setNames(next as Name)}>
              {Object.entries(pointNames)
                .filter(([k]) => k !== 'coords')
                .map(([k, name]) => (
                  <option key={k} value={k}>
                    {t(name)}
                  </option>
                ))}
            </SearchSelect>
          )}
          <small>
            {t('{0} · Shift 10등분 · Ctrl/⌘ 자유 배치 · 우클릭 완료', isLinePoint(mode) ? t('축 위를 클릭') : t('시작점에서 끝점까지 드래그'))}
          </small>
        </div>
      )}
    </div>
  )
  return {
    active,
    bar,
    start,
    track,
    leave,
    finish,
    guides: mode && m && origin && hover && <RulerPreview {...{ m, z, origin, hover, mode, names }} />,
  }
}
