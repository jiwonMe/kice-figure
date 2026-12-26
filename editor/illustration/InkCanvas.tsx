import { t } from '../../src/i18n/index'
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Minus, Plus, Maximize2 } from 'lucide-react'
import type { BitmapPlateMark as Plate, DiagramPoint as Point } from '../../src/types'
import { plateGeometry } from '../../src/illustration/bitmap-geometry'
import { displayImages } from '../canvas/display-images'
import type { Size } from '../../src/illustration/bitmap-edit'
import type { Ink } from './useInk'
import { captionFamily, InkNote } from './InkNote'
import { InkMenu } from './InkMenu'
import { useInkGestures } from './useInkGestures'

function Inline({ s, m, i, z, origin, host }: { s: Ink; m: Plate; i: number; z: number; origin: Point; host: HTMLElement }) {
  const box = useRef<HTMLTextAreaElement>(null)
  const note = m.notes[i]
  const [value, type] = useState(note && 'text' in note ? note.text : '')
  const ended = useRef(false)
  useLayoutEffect(() => {
    box.current?.focus()
    box.current?.select()
  }, [])
  if (!note || !('text' in note)) return null
  const draft = { ...note, text: value }
  const q = plateGeometry(m, draft).label!
  const style: CSSProperties = {
    left: origin.x + q.x * z,
    top: origin.y + q.y * z,
    fontSize: q.size * z,
    fontFamily: captionFamily(q.font),
    fontStyle: q.italic ? 'italic' : 'normal',
    lineHeight: q.lineHeight * z + 'px',
    width: Math.max(70, (q.width + q.size) * z + 18),
    height: q.lines.length * q.lineHeight * z + 8,
  }
  function stop(save: boolean) {
    if (ended.current) return
    ended.current = true
    if (save && 'text' in note && value !== note.text) s.apply((n) => ({ ...n, text: value }), [i])
    s.edit(undefined)
  }
  const input = (
    <textarea
      className="ink-inline"
      ref={box}
      value={value}
      style={style}
      wrap="off"
      spellCheck={false}
      maxLength={2048}
      aria-label={t('주석 글자 편집')}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      onBlur={() => stop(true)}
      onChange={(e) => type(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Escape') {
          e.preventDefault()
          stop(false)
        }
        if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
          e.preventDefault()
          stop(true)
          if (e.key === 'Tab') {
            const ids = m.notes.flatMap((n, k) => ('text' in n && !n.hidden && !n.locked ? [k] : []))
            if (ids.length > 1) {
              const j = ids[(ids.indexOf(i) + ids.length + (e.shiftKey ? -1 : 1)) % ids.length]
              s.select([j])
              s.edit(j)
            }
          }
        }
      }}
    />
  )
  // Keep the draft in the same SVG slot so the caption, halo, frame and
  // leader all follow the edited text without pushing an undo step per key.
  return (
    <>
      <InkNote
        n={draft}
        i={i}
        z={z}
        width={m.width}
        height={m.height}
        fontSize={m.fontSize}
        strokeWidth={m.strokeWidth}
        active={false}
        handles={false}
        editable={false}
      />
      {createPortal(input, host)}
    </>
  )
}
export function InkCanvas({ s, m, page }: { s: Ink; m: Plate; page: Size }) {
  const host = useRef<HTMLDivElement>(null)
  const board = useRef<SVGSVGElement>(null)
  useLayoutEffect(() => displayImages(board.current!), [m.url])
  const [camera, aim] = useState({ zoom: 1, x: 0, y: 0 })
  const [size, set] = useState<Size>({ width: 1, height: 1 })
  useLayoutEffect(() => {
    const el = host.current!
    const resize = () => set({ width: el.clientWidth, height: el.clientHeight })
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()
    return () => ro.disconnect()
  }, [])
  const { width: w, height: h } = size
  const fit = Math.max(0.0001, Math.min((w - 38) / m.width, (h - 88) / m.height))
  const z = fit * camera.zoom
  const cx = w / 2,
    cy = h / 2 - 20
  const x = cx - (m.width * z) / 2 + camera.x,
    y = cy - (m.height * z) / 2 + camera.y
  const slide = (p: Point) => aim(c => ({ ...c, ...p }))
  const { guide, menu, popup, area, events, draft } = useInkGestures(s, m, z, { x, y }, camera, slide)
  const edit = s.view === 'edit'
  const active = draft ?? m
  const tool = s.holding || !edit ? 'hand' : s.tool
  function zoom(factor: number, p: Point = { x: cx, y: cy }) {
    aim(c => {
      const zoom = Math.max(0.16, Math.min(16, c.zoom * factor))
      if (zoom === c.zoom) return c
      const k = zoom / c.zoom
      return { zoom, x: (p.x - cx) * (1 - k) + c.x * k, y: (p.y - cy) * (1 - k) + c.y * k }
    })
  }
  useImperativeHandle(s.camera, () => ({ reset: () => aim({ zoom: 1, x: 0, y: 0 }), magnify: zoom }), [cx, cy])
  useEffect(() => {
    const el = host.current!
    function wheel(e: WheelEvent) {
      if (s.inline !== undefined) return
      e.preventDefault()
      const r = el.getBoundingClientRect()
      zoom(Math.exp(Math.max(-1, Math.min(1, -e.deltaY * (e.ctrlKey ? 0.011 : 0.0018)))), {
        x: e.clientX - r.left,
        y: e.clientY - r.top,
      })
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  })
  return (
    <div ref={host} className="ink-viewport" data-tool={tool}>
      <div
        aria-hidden="true"
        className="ink-paper"
        style={{ left: x - m.x * z, top: y - m.y * z, width: page.width * z, height: page.height * z }}
      />
      <svg ref={board} width="100%" height="100%" aria-label={t('삽화 주석 캔버스')} className="ink-board" {...events}>
        <g transform={`translate(${x},${y}) scale(${z})`}>
          <image
            href={m.url}
            width={m.width}
            height={m.height}
            opacity={m.opacity ?? 1}
            preserveAspectRatio="none"
            pointerEvents="none"
          />
          {edit && (
            <rect
              width={m.width}
              height={m.height}
              fill="none"
              stroke="#a6b2c4"
              strokeOpacity=".5"
              strokeWidth={1 / z}
              pointerEvents="none"
            />
          )}
          {s.view !== 'original' &&
            active.notes.map(
              (n, i) =>
                !n.hidden && (s.inline === i && host.current ? (
                  <Inline key={i} m={m} s={s} i={i} z={z} origin={{ x, y }} host={host.current} />
                ) : (
                  <InkNote
                    key={i}
                    n={n}
                    i={i}
                    width={m.width}
                    height={m.height}
                    z={z}
                    fontSize={m.fontSize}
                    strokeWidth={m.strokeWidth}
                    active={edit && s.free.includes(i)}
                    handles={edit && s.free.length === 1 && s.free[0] === i}
                    editable={tool === 'select'}
                  />
                )),
            )}
          {area && <rect {...area} fill="#0d99ff1c" stroke="#0d99ff" strokeWidth={1 / z} />}
          {guide && (
            <g transform={`translate(${guide.x},${guide.y}) scale(${1 / z})`} pointerEvents="none">
              <circle r={5} fill="#ffffff66" stroke="#e13883" strokeWidth="1.5" />
              <path d="M-9 0H9M0 -9V9" stroke="#e13883" strokeWidth="1" />
            </g>
          )}
        </g>
      </svg>
      <div className="ink-zoom">
        <button data-ui-hint="" aria-label={t('축소')} onClick={() => zoom(1 / 1.25)}>
          <Minus />
        </button>
        <button data-ui-hint="" aria-description={t('기본 배율로')} onClick={s.reset}>
          {Math.round(camera.zoom * 100)}%
        </button>
        <button data-ui-hint="" aria-label={t('확대')} onClick={() => zoom(1.25)}>
          <Plus />
        </button>
        <button data-ui-hint="" aria-label={t('화면에 맞춤')} onClick={s.reset}>
          <Maximize2 />
        </button>
      </div>
      {menu && <InkMenu s={s} at={menu} close={() => popup(undefined)} />}
    </div>
  )
}
