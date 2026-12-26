import { t } from '../../src/i18n/index'
import { spacingLayout, type LayerBox } from '../../src/workspace/layer-geometry'
import { Badge, formatSize } from './GripPrimitives'

export function SpacingOverlay({
  boxes,
  z,
  value,
  edit,
}: {
  boxes: LayerBox[]
  z: number
  value?: number
  edit: (n: number) => void
}) {
  const layout = spacingLayout(boxes)
  if (!layout?.uniform) return null
  const { vertical, gap, gaps } = layout
  const pitch = value ?? gap,
    shifts = layout.offsets(pitch)
  return (
    <g className="spacing-overlay" data-dragging={value !== undefined || undefined}>
      {value !== undefined &&
        boxes.map((b, i) => (
          <rect
            key={i}
            className="gap-preview"
            x={(b.x + shifts[i].x) * z}
            y={(b.y + shifts[i].y) * z}
            width={b.w * z}
            height={b.h * z}
          />
        ))}
      {gaps.map(({ at, start }, i) => {
        const pos = (start + pitch / 2 + (pitch - gap) * i) * z,
          span = pitch * z
        if (value === undefined && span < 10) return null
        const x = vertical ? at * z : pos,
          y = vertical ? pos : at * z
        return (
          <g
            className="gap-control"
            key={'gap-' + i}
            transform={'translate(' + x + ' ' + y + ')'}
            tabIndex={0}
            role="slider"
            data-gap={i}
            aria-description={t('드래그해 간격 조절 · Shift 10씩 · Ctrl/⌘ 미세 조정')}
            data-value={formatSize(pitch)}
            aria-valuenow={pitch}
            aria-valuemin={0}
            aria-valuemax={2000}
            aria-orientation={vertical ? 'vertical' : 'horizontal'}
            aria-label={t('{0}번 {1} 간격', i + 1, (vertical ? t('세로') : t('가로')))}
            style={{ cursor: vertical ? 'ns-resize' : 'ew-resize' }}
            onKeyDown={(e) => {
              const sign =
                e.key === 'ArrowRight' || e.key === 'ArrowUp'
                  ? 1
                  : e.key === 'ArrowLeft' || e.key === 'ArrowDown'
                    ? -1
                    : 0
              if (!sign) return
              e.preventDefault()
              edit(Math.max(0, gap + sign * (e.shiftKey ? 10 : 1)))
            }}
          >
            <g transform={vertical ? 'rotate(90)' : undefined}>
              <rect
                x={-Math.min(10, span / 2)}
                y={-12}
                width={Math.min(span, 20)}
                height={24}
                className="gap-hit"
              />
              <rect x={-span / 2} y={-10} height={20} width={span} className="gap-zone" />
              <path className="gap-line" d={'M' + -span / 2 + ',-5v10m0,-5h' + span + 'm0,-5v10'} />
              <rect x={-2} y={-6} width={4} height={12} rx={2} className="gap-knob" />
            </g>
            <g className="gap-label">
              <Badge x={vertical ? 27 : 0} y={vertical ? 0 : -24} text={formatSize(pitch)} />
            </g>
          </g>
        )
      })}
    </g>
  )
}
