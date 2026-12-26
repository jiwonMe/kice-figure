import { t } from '../../../src/i18n/index'
import { memo, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Minus, Plus, RotateCcw, Move } from 'lucide-react'
import {
  cameraKey,
  choiceCamera,
  fittedCamera,
  zoomChoice,
  type ChoiceCamera,
} from '../../../src/maps/choice-camera'
import type { mapChoices, ChoiceOptions } from '../../../src/maps/map-choices'
import { koreaMap } from '../../../src/maps/korea-map'
import { worldMap } from '../../../src/maps/world-map'
import { paint, type MapMark } from '../map-preview'

type Layout = ReturnType<typeof mapChoices>
type Edit = (by: (current: ChoiceCamera) => ChoiceCamera) => void
type PanelProps = {
  map: MapMark
  name: string
  value: ChoiceCamera
  hover: boolean
  selected: boolean
  select: () => void
  edit: Edit
}

const PreviewMap = memo(
  function PreviewMap({ map }: { map: MapMark }) {
    const ref = useRef<SVGGElement>(null)
    useLayoutEffect(() => {
      const layer = map.type === 'worldMap' ? worldMap(map) : koreaMap(map)
      paint(ref.current!, layer.marks ?? [])
    }, [map])
    return <g ref={ref} data-panel-map={map.type} />
  },
  (a, b) => a.map === b.map || JSON.stringify(a.map) === JSON.stringify(b.map),
)

function Panel({ map, name, value, hover, selected, select, edit }: PanelProps) {
  const id = 'choice-' + useId().replaceAll(':', '')
  const hit = useRef<SVGRectElement>(null)
  const plane = useRef<SVGGElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; w: number; h: number } | undefined>(undefined)
  const [moving, move] = useState(false)
  const { width, height } = map
  function pan(x: number, y: number) {
    const a = drag.current!
    return choiceCamera({ ...value, x: value.x + (x - a.x) / a.w, y: value.y + (y - a.y) / a.h })
  }
  function release() {
    drag.current = undefined
    plane.current?.removeAttribute('transform')
    move(false)
  }
  useLayoutEffect(() => {
    const target = hit.current!
    function wheel(e: WheelEvent) {
      if (!e.deltaY || drag.current) return
      e.preventDefault()
      const r = target.getBoundingClientRect()
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? r.height : 1)
      const k = Math.exp(-Math.min(280, Math.max(-280, delta)) * (e.ctrlKey ? 0.008 : 0.0018))
      const x = (e.clientX - r.left) / r.width - 0.5
      const y = (e.clientY - r.top) / r.height - 0.5
      select()
      edit((c) => zoomChoice(c, k, x, y))
    }
    target.addEventListener('wheel', wheel, { passive: false })
    return () => target.removeEventListener('wheel', wheel)
  }, [select, edit])
  function key(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const step = e.shiftKey ? 0.1 : 0.02
    const x = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
    const y = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
    if (x || y) edit((c) => choiceCamera({ ...c, x: c.x + x, y: c.y + y }))
    else if (['=', '+', '-', '_'].includes(e.key))
      edit((c) => zoomChoice(c, ['-', '_'].includes(e.key) ? 1 / 1.12 : 1.12))
    else if (e.key === '0' || e.key === 'Home') edit(() => fittedCamera)
    else if (e.key !== ' ' && e.key !== 'Enter') return
    e.preventDefault()
    select()
  }
  return (
    <g transform={'translate(' + map.x + ' ' + map.y + ')'}>
      <defs>
        <clipPath id={id}>
          <rect width={width} height={height} />
        </clipPath>
      </defs>
      <g clipPath={'url(#' + id + ')'} pointerEvents="none">
        <g ref={plane}>
          <PreviewMap map={map} />
        </g>
      </g>
      <rect
        ref={hit}
        role="button"
        aria-label={t('{0} 지도 구도', name)}
        aria-pressed={selected}
        aria-describedby="choice-camera-help"
        tabIndex={0}
        className="ms-choice-hit"
        data-moving={moving || undefined}
        width={width}
        height={height}
        vectorEffect="non-scaling-stroke"
        fill={hover ? '#0d99ff17' : 'transparent'}
        stroke={hover || selected ? '#0d99ff' : 'transparent'}
        strokeWidth={1.75}
        onFocus={select}
        onKeyDown={key}
        onPointerDown={(e) => {
          if (e.button !== 0 || drag.current) return
          e.preventDefault()
          e.currentTarget.focus({ preventScroll: true })
          select()
          const r = e.currentTarget.getBoundingClientRect()
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, w: r.width, h: r.height }
          e.currentTarget.setPointerCapture(e.pointerId)
          move(true)
        }}
        onPointerMove={(e) => {
          if (drag.current?.id !== e.pointerId) return
          const q = pan(e.clientX, e.clientY)
          plane.current?.setAttribute(
            'transform',
            'translate(' + (q.x - value.x) * width + ' ' + (q.y - value.y) * height + ')',
          )
        }}
        onPointerUp={(e) => {
          if (drag.current?.id !== e.pointerId) return
          const next = pan(e.clientX, e.clientY)
          release()
          if (next.x !== value.x || next.y !== value.y) edit(() => next)
        }}
        onLostPointerCapture={(e) => {
          if (drag.current?.id === e.pointerId) release()
        }}
        onDoubleClick={() => edit(() => fittedCamera)}
      />
    </g>
  )
}

export function ChoiceSheet({
  layout,
  groups,
  options,
  names,
  over,
  active,
  activate,
  update,
}: {
  layout: Layout
  groups: string[][]
  options: ChoiceOptions
  names: string[]
  over: number
  active: number
  activate: (i: number) => void
  update: (key: string, by: Parameters<Edit>[0]) => void
}) {
  const { paper } = layout
  const i = active >= 0 ? active : 0
  const key = cameraKey(groups[i])
  const camera = options.cameras?.[key] ?? fittedCamera
  const edit: Edit = (by) => {
    activate(i)
    update(key, by)
  }
  return (
    <div className="ms-choice-preview">
      <div className="ms-choice-sheet">
        <svg
          viewBox={'0 0 ' + layout.width + ' ' + layout.height}
          role="group"
          aria-label={t('학생용 지도 보기 미리보기')}
        >
          {paper && (
            <>
              <rect
                x={0.5}
                y={paper.y}
                width={paper.width - 1}
                height={paper.height - 0.5}
                fill="white"
                stroke="#171717"
                strokeWidth={paper.strokeWidth}
              />
              <text
                x={paper.width / 2}
                y={paper.y}
                fontSize={paper.fontSize}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#111"
                stroke="white"
                strokeWidth={paper.fontSize! * 0.26}
                paintOrder="stroke"
              >
                {paper.title}
              </text>
            </>
          )}
          {layout.tiles.map((tile, j) => {
            const k = cameraKey(groups[j])
            return (
              <g key={k}>
                <text
                  fontSize={layout.fs}
                  x={tile.x}
                  y={tile.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#111"
                >
                  {tile.symbol}
                </text>
                <Panel
                  map={tile.map}
                  name={names[j]}
                  value={options.cameras?.[k] ?? fittedCamera}
                  hover={over === j}
                  selected={active === j}
                  select={() => activate(j)}
                  edit={(by) => update(k, by)}
                />
              </g>
            )
          })}
        </svg>
      </div>
      <div className="ms-row ms-choice-adjust">
        <Move />
        <small id="choice-camera-help" data-ui-hint={t('방향키로 이동 · Shift로 크게 이동 · + / − 확대·축소 · 0 맞춤')}>
          {t('지도 드래그 · 휠 확대 · 더블클릭으로 맞춤')}
        </small>
        <span data-ui-hint={names[i]}>
          {layout.tiles[i].symbol} {names[i]}
        </span>
        <button
          aria-label={t('선택 지도 축소')}
          disabled={camera.zoom <= 0.55}
          onClick={() => edit((c) => zoomChoice(c, 1 / 1.12))}
        >
          <Minus />
        </button>
        <output>{Math.round(camera.zoom * 100)}%</output>
        <button
          aria-label={t('선택 지도 확대')}
          disabled={camera.zoom >= 3.5}
          onClick={() => edit((c) => zoomChoice(c, 1.12))}
        >
          <Plus />
        </button>
        <button
          aria-label={t('선택 지도 구도 초기화')}
          data-ui-hint="" aria-description={t('이 지도 맞춤 (0)')}
          disabled={!options.cameras?.[key]}
          onClick={() => edit(() => fittedCamera)}
        >
          <RotateCcw />
        </button>
      </div>
    </div>
  )
}
