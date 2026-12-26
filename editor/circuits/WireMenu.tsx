import { t } from '../../src/i18n/index'
import { useEffect, useRef, useState } from 'react'
import { Popover } from 'radix-ui'
import { createPortal } from 'react-dom'
import { Scissors, Trash2 } from 'lucide-react'
import type { WireRange } from '../../src/circuits/circuit-edit'
import type { CircuitInline, CircuitMark } from '../../src/circuits/circuit-types'
import { circuitParts, partTemplate } from '../../src/circuits/circuit-palette'
import { draw } from '../render'

type Kind = CircuitInline['kind']
const kinds = Object.keys(circuitParts) as Kind[]

// One Vega render for the whole palette. Icons use exactly the same geometry
// and print typography as the document, independent of the current zoom.
let atlas: Promise<string> | undefined
function symbols() {
  if (!atlas) {
    const marks = kinds.map((kind, i): CircuitMark => {
      const mark: CircuitMark = {
        type: 'circuit',
        y: i * 56,
        strokeWidth: 2,
        nodes: [
          { id: 'a', x: 5, y: 28 },
          { id: 'b', x: 99, y: 28 },
        ],
        wires: [{ id: 'w', from: 'a', to: 'b' }],
        components: [],
      }
      mark.components.push(partTemplate(mark, kind, 'w'))
      return mark
    })
    atlas = draw({ figureVersion: 1, page: { width: 104, height: 56 * marks.length }, marks })
      .then(({ svg }) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg))
      .catch((e) => {
        atlas = undefined
        throw e
      })
  }
  return atlas
}

export function WireMenu({
  x,
  y,
  parts,
  zoom,
  hover,
  choose,
  range,
  onRangeAction,
  highlightDelete,
  close,
}: {
  x: number
  y: number
  zoom: number
  parts: CircuitInline[]
  hover: (part?: CircuitInline) => void
  choose: (part: CircuitInline) => void
  range?: WireRange
  onRangeAction: (action: 'select' | 'delete', range: WireRange) => void
  highlightDelete: (active: boolean) => void
  close: () => void
}) {
  const [image, setImage] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const offset = Math.min(140, Math.max(36, 56 * zoom))
  const room = 284 + offset + 12
  const side = x >= room ? 'left' : innerWidth - x >= room ? 'right' : y < innerHeight / 2 ? 'bottom' : 'top'
  useEffect(() => {
    let active = true
    void symbols()
      .then((url) => {
        if (active) setImage(url)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  return createPortal(
    <Popover.Root
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Popover.Anchor
        style={{ position: 'fixed', top: y, left: x, width: 1, height: 1, pointerEvents: 'none' }}
      />
      <Popover.Content
        role="menu"
        aria-label={t('도선 편집')}
        className="wire-menu"
        side={side}
        sideOffset={side === 'top' || side === 'bottom' ? Math.min(45, offset) : offset}
        collisionPadding={10}
        onPointerDown={(e) => e.stopPropagation()}
        onContextMenu={(e) => {
          e.preventDefault()
          e.stopPropagation()
        }}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          list.current?.focus({ preventScroll: true })
        }}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          const buttons = Array.from(e.currentTarget.querySelectorAll('button'))
          const offset: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }
          if (!(e.key in offset) || !buttons.length) return
          e.preventDefault()
          const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
          const step = index >= parts.length || parts.length < 3 ? Math.sign(offset[e.key]) : offset[e.key]
          buttons[index < 0 ? 0 : (index + step + buttons.length) % buttons.length].focus()
        }}
      >
        <div className="wire-menu-header">
          {t('소자 추가 ')}<span>{t('도선 위에 삽입')}</span>
        </div>
        <div className="wire-menu-grid" tabIndex={-1} ref={list} onPointerLeave={() => hover()}>
          {parts.map((part) => (
            <button
              type="button"
              key={part.kind}
              role="menuitem"
              onPointerEnter={() => hover(part)}
              onFocus={() => hover(part)}
              onClick={() => choose(part)}
            >
              <span
                className="wire-symbol"
                aria-hidden="true"
                style={
                  image
                    ? {
                        backgroundImage: 'url("' + image + '")',
                        backgroundPositionY: -35 * kinds.indexOf(part.kind),
                      }
                    : undefined
                }
              />
              {t(circuitParts[part.kind][0])}
            </button>
          ))}
        </div>
        {!parts.length && <p>{t('공간이 부족합니다. 접속점이나 다른 소자에서 조금 더 떨어진 곳을 선택하세요.')}</p>}
        {range && (
          <div className="wire-actions" onPointerEnter={() => hover()} onFocus={() => hover()}>
            <button type="button" role="menuitem" onClick={() => onRangeAction('select', range)}>
              <Scissors />{t(' 구간 선택')}
            </button>
            <button
              type="button"
              role="menuitem"
              className="wire-remove"
              onPointerEnter={() => highlightDelete(true)}
              onPointerLeave={() => highlightDelete(false)}
              onFocus={() => highlightDelete(true)}
              onBlur={() => highlightDelete(false)}
              onClick={() => onRangeAction('delete', range)}
            >
              <Trash2 />{t(' 구간 삭제')}
            </button>
          </div>
        )}
      </Popover.Content>
    </Popover.Root>,
    document.body,
  )
}
