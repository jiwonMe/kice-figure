import { t } from '../../src/i18n/index'
import { DialPad } from 'dialkit'
import { useRef, type ReactNode } from 'react'
type Axis = [number, number, number, number]
type Point = { x: number; y: number }

/** Keep numeric fields in document units, including values off the artboard.
 * DialKit's vertical axis points up, figure coordinates point down. */
export function CoordinatePad({
  name,
  x,
  y,
  point,
  change,
  children,
}: {
  name: string
  x: Axis
  y: Axis
  point: Point
  change: (p: Point, key: string) => void
  children: ReactNode
}) {
  const gesture = useRef<string | undefined>(undefined)
  return (
    <div className="coordinate-pad" data-inspector-field="">
      <div className="coordinate-values">{children}</div>
      <div
        className="coordinate-surface"
        data-ui-hint={t('{0} · 두 축 동시 조절 · Shift 축 고정 · Home 초기화', name)}
        onPointerDownCapture={(e) => {
          if (e.button === 0 && e.isPrimary) gesture.current = 'drag-pad-' + performance.now()
        }}
        onKeyDownCapture={(e) => {
          if (e.key !== 'Escape') gesture.current = undefined
        }}
        onLostPointerCapture={() => {
          gesture.current = undefined
        }}
      >
        <DialPad
          label={name}
          value={{ x: point.x, y: -point.y }}
          x={x}
          y={[-y[0], -y[2], -y[1], y[3]]}
          onChange={(p) => change({ x: p.x, y: -p.y }, gesture.current ?? 'pad-' + name)}
        />
      </div>
    </div>
  )
}
