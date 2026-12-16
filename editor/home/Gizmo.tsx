import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { NodeGrip } from '../canvas/GripPrimitives'

// One clock drives the artwork, the gizmo and the tip of its cursor. The next
// pass edits back to the initial dimensions, so the loop never resets on screen.
export const turn = 3400
export function useDemoClock(running: boolean, count: number) {
  const [time, setTime] = useState(0)
  useEffect(() => {
    if (!running) return
    let request: number
    let last: number
    function tick(now: number) {
      const elapsed = Math.max(0, Math.min(80, now - last))
      last = now
      setTime(current => (current + elapsed) % (count * turn * 2))
      request = requestAnimationFrame(tick)
    }
    function visibility() {
      cancelAnimationFrame(request)
      if (!document.hidden) {
        last = performance.now()
        request = requestAnimationFrame(tick)
      }
    }
    visibility()
    document.addEventListener('visibilitychange', visibility)
    return () => {
      cancelAnimationFrame(request)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [running, count])
  return time
}

export function gesture(t: number, back: boolean, subject: string) {
  function ease(start: number, end: number) {
    const u = Math.min(1, Math.max(0, (t - start) / (end - start)))
    return u * u * (3 - 2 * u)
  }
  const reach = ease(130, 800) - ease(2640, 3330)
  const pull = ease(960, 2130)
  const drag = pull + .045 * (pull - ease(2130, 2410))
  return {
    subject, reach, flow: 3 * (ease(840, 2520) % 1),
    value: back ? 1 - drag : drag,
    arc: 4 * reach * (1 - reach) * (t < 1500 ? 1 : -.65),
    guide: ease(260, 560) - ease(2680, 3000),
    press: ease(810, 940) - ease(2470, 2610),
    pulse: ease(820, 1350),
  }
}

export type ArtProps = { frame?: ReturnType<typeof gesture> & { adjust?: (value: number) => void } }
type GripProps = {
  frame: NonNullable<ArtProps['frame']>
  width: number
  height: number
  x: number
  y: number
  kind: 'curve' | 'rotate' | 'pin' | 'level'
  positionAt: (value: number) => number
  children: ReactNode
}

// All four handles travel monotonically along one axis. Invert the same
// projection used to draw the art, including the curved route on the globe.
function GripControl({ frame, kind, x, y, width, height, positionAt }: GripProps) {
  const start = useRef<{ pointer: number; offset: number; scale: number } | null>(null)
  const vertical = kind === 'curve' || kind === 'level'
  const increasing = positionAt(1) > positionAt(0)
  const normal = vertical ? !increasing : increasing
  const percent = normal ? frame.value : 1 - frame.value
  const id = vertical ? 'clientY' : 'clientX'
  return (
    <button type="button" role="slider" className="grip-control"
      aria-label={frame.subject} aria-orientation={vertical ? 'vertical' : 'horizontal'}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent * 100)}
      style={{ left: x / width * 100 + '%', top: y / height * 100 + '%' }}
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        const area = e.currentTarget.parentElement!.getBoundingClientRect()
        const scale = vertical ? height / area.height : width / area.width
        start.current = { pointer: e.pointerId, scale, offset: e[id] * scale - (vertical ? y : x) }
      }}
      onPointerMove={e => {
        const drag = start.current
        if (drag?.pointer !== e.pointerId) return
        const point = e[id] * drag.scale - drag.offset
        let lo = 0, hi = 1
        for (let i = 0; i < 12; i++) {
          const mid = (lo + hi) / 2
          if ((positionAt(mid) < point) === increasing) lo = mid
          else hi = mid
        }
        frame.adjust!(Math.round((lo + hi) * 500) / 1000)
      }}
      onLostPointerCapture={() => { start.current = null }}
      onKeyDown={e => {
        const step = e.shiftKey ? .1 : .02
        const keys: Record<string, number> = {
          ArrowRight: percent + step, ArrowUp: percent + step, ArrowLeft: percent - step, ArrowDown: percent - step,
          Home: 0, End: 1,
        }
        if (!(e.key in keys)) return
        e.preventDefault()
        const value = Math.max(0, Math.min(1, keys[e.key]))
        frame.adjust!(normal ? value : 1 - value)
      }} />
  )
}

export function Gizmo(props: GripProps) {
  const { frame, x, y, width, height, kind, children } = props
  const { reach, arc, guide, press, pulse, subject } = frame
  const left = x * 100 / width, top = y * 100 / height
  const direction = kind === 'rotate' || kind === 'level' ? 1 : -1
  const style = {
    '--rest': 1 - reach,
    '--x': (left * reach + direction * 8 * arc) + '%',
    '--y': (top * reach - 4 * arc) + '%',
    '--press': press,
  } as CSSProperties
  return (
    <>
      {guide > 0 && (
        <span className="demo-gizmo" style={{ opacity: guide }} aria-hidden="true">
          <svg className="demo-guides" viewBox={`0 0 ${width} ${height}`}>{children}</svg>
          <svg className="demo-handle" style={{ left: left + '%', top: top + '%' }} viewBox="-20 -20 40 40">
            <circle r={10 + 9 * pulse} fill="none" strokeWidth="1.5" opacity={pulse && 1 - pulse} />
            <circle r={8 + 3 * press} stroke="none" fill="currentColor" opacity=".19" />
            {kind === 'level' ? (
              <>
                <path className="control-surface" d="M0-7Q5-1 5 1A5 5 0 1 1 -5 1Q-5-1 0-7Z" />
                <path d="M-3 -10L0 -13L3 -10M-3 10L0 13L3 10" />
              </>
            ) : (
              <>
                <NodeGrip r={5.5} />
                {kind === 'rotate' && <path d="M-6-9A11 11 0 0 1 11 0L8-3M11 0L14-3" />}
                {kind === 'pin' && <path d="M-11 0H-7M7 0H11M0-11V-7M0 7V11" />}
                {kind === 'curve' && <path d="M-3-10L0-13L3-10M-3 10L0 13L3 10" />}
              </>
            )}
            <circle r={2.8 * press} fill="currentColor" stroke="none" />
          </svg>
        </span>
      )}
      {frame.adjust ? <GripControl {...props} /> : <span className="presenter" style={style} aria-hidden="true">
        <svg viewBox="0 0 30 32">
          <path d="M2.5 2.5 27.8 15.8 16 18.2 10 29Z" stroke="white" strokeWidth="2" strokeLinejoin="round" fill="currentColor" />
        </svg>
        <b>{subject}</b>
      </span>}
    </>
  )
}
