import { t } from '../../../src/i18n/index'
import { memo, useRef, useState, type ReactNode } from 'react'
import { MoveHorizontal } from 'lucide-react'
import { limits, type RoadInput, type SuspensionLabMark as Lab } from '../../../src/physics/suspension/types'
import { fixed, type Series } from '../../../src/physics/suspension/model'
import { scene, sceneHeight, sceneWidth } from '../../../src/physics/suspension/scene'
import type { VehiclePath } from '../../../src/physics/suspension/vehicle'
import { fields } from './measurements'

const Paths = memo(function Paths({ paths, weight }: {paths: VehiclePath[]; weight: number}) {
  return paths.map(({ d, pen, fill }, i) => <path d={d} fill={fill ?? 'none'} strokeWidth={pen * weight} key={i} />)
})

export function VehicleScene({ m, result, time, paper, children }: {
  m: RoadInput; result: Series; time: number
  paper?: { pen: number; size: number }
  children?: (detail: ReturnType<typeof scene>['detail']) => ReactNode
}) {
  const { parts, lines, labels, detail } = scene(m, result, time)
  const size = paper?.size ?? 1, pen = paper?.pen ?? 1
  return (
    <g fill="none" stroke="black" strokeLinejoin="round" strokeLinecap="round">
      {parts.map(({ paths, at: {x, y, scale, rotation} }, i) =>
        <g key={i} transform={'translate(' + x + ' ' + y + ') rotate(' + (rotation ?? 0) + ') scale(' + scale + ')'}>
          <Paths paths={paths} weight={pen} />
        </g>,
      )}
      {lines.map(({ d, stroke, pen: width, fill, dash }, i) =>
        <path key={i} d={d} stroke={stroke ?? 'black'} strokeWidth={width * pen} fill={fill ?? 'none'} strokeDasharray={dash?.join(' ')} />,
      )}
      <g stroke="none" fill="#111" dominantBaseline="central" fontFamily="Pretendard Variable, Apple SD Gothic Neo, sans-serif">
        {labels.map(({x, y, text, size: font, align}, i) =>
          <text key={i} x={x} y={y} fontSize={font * size} textAnchor={align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle'}>{text}</text>,
        )}
        {paper && <text x={8} y={26} fontSize={19.2 * size} fontFamily="Times New Roman, serif">{fixed(time, 3)} s</text>}
      </g>
      {children?.(detail)}
    </g>
  )
}

type Variable = 'mass' | 'stiffness' | 'dampingRatio' | 'speed'

// Hit regions live in the same SVG coordinates as the moving end plates.
// The static scene renderer never includes these editing controls.
export function RoadPaper({m, result, time, change, focus}: {
  m: Lab; result: Series; time: number
  change: (patch: Partial<Lab>, merge: string) => void
  focus: (field: Variable) => void
}) {
  const [hot, highlight] = useState<Variable>()
  const drag = useRef<{x: number; value: number; key: string; moved: boolean}>(undefined)
  function handle(field: Variable, x: number, y: number, width: number, height: number) {
    const [min, max] = limits[field]
    const [name, , step] = fields[field]
    function cancel(element: SVGRectElement) {
      const d = drag.current
      drag.current = undefined
      delete element.dataset.labDragging
      highlight(undefined)
      if (d?.moved) change({[field]:d.value}, d.key)
    }
    return <rect x={x} y={y} width={width} height={height} rx="5" tabIndex={0} role="button"
      className="lab-target" data-hit={field} aria-label={t('그림에서 {0} 조절', t(name))}
      onPointerEnter={() => highlight(field)} onPointerLeave={() => { if (!drag.current) highlight(undefined) }}
      onFocus={() => highlight(field)} onBlur={() => highlight(undefined)}
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return
        e.currentTarget.focus({preventScroll:true})
        e.currentTarget.dataset.labDragging = ''
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = {x: e.clientX, value: m[field], key: 'drag:scene:' + e.timeStamp, moved: false}
        highlight(field)
      }}
      onPointerMove={e => {
        const d = drag.current
        if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return
        const dx = e.clientX - d.x
        if (!d.moved && Math.abs(dx) < 3) return
        d.moved = true
        const scale = (max - min) / (e.shiftKey ? 2400 : 240)
        const value = d.value + step * Math.round(dx * scale / step)
        change({[field]: Math.max(min, Math.min(max, +value.toFixed(3)))}, d.key)
      }}
      onPointerUp={e => {
        if (!drag.current || !e.isPrimary) return
        if (!drag.current.moved) focus(field)
        drag.current = undefined
        delete e.currentTarget.dataset.labDragging
        highlight(undefined)
      }}
      onLostPointerCapture={e => cancel(e.currentTarget)}
      onKeyDown={e => {
        if (e.key === 'Escape' && drag.current) {
          e.preventDefault()
          cancel(e.currentTarget)
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          focus(field)
        }
      }} />
  }
  return (
    <div className="lab-road">
      <svg viewBox={'0 0 ' + sceneWidth + ' ' + sceneHeight} role="group" aria-label={t('주행 중인 자동차와 앞바퀴의 용수철·감쇠기 모형')}>
        <VehicleScene m={m} result={result} time={time}>{({top, bottom}) => <>
          {handle('mass', 678, top - 29, 142, 31)}
          {handle('stiffness', 628, top + 2, 118, bottom - top - 3)}
          {handle('dampingRatio', 752, top + 2, 121, bottom - top - 3)}
          {handle('speed', 449, 53, 117, 58)}
        </>}</VehicleScene>
      </svg>
      <div className="lab-distance" data-active={!!hot}>
        {hot ? <><MoveHorizontal />{t(fields[hot][0])} {m[hot]} {fields[hot][1]}</> :
          <><span>{t('이동 거리')}</span> {fixed(time * m.speed / 3.6, 1)} m</>}
      </div>
    </div>
  )
}
