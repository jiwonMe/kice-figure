import { t as tr } from '../../src/i18n/index'
import { memo, useEffect, useRef, useState, type ReactNode } from 'react'
import { gesture, turn, useDemoClock } from './Gizmo'
import { Circle, Eraser, MousePointer2, MoveUpRight, Pencil, Redo2, RotateCcw, Square, Undo2 } from 'lucide-react'
import { sheets } from './examples'
import { shortcuts, useSketch } from './useSketch'

const tools = [
  ['select', tr('선택 및 이동'), MousePointer2],
  ['pencil', tr('연필'), Pencil],
  ['line', tr('화살표'), MoveUpRight],
  ['rectangle', tr('사각형'), Square],
  ['circle', tr('타원'), Circle],
  ['eraser', tr('지우개'), Eraser],
] as const

type Example = typeof sheets[number]
type Sketch = ReturnType<typeof useSketch>
type SpecimensProps = {
  running: boolean
  positions: Sketch['sheet']['positions']
  moving: Sketch['moving']
  nudge: Sketch['nudge']
}

function Lettering({ id }: { id: Example['id'] }) {
  if (id === 'globe') return (
    <>
      <span className="atlas-title">World<br />Atlas.</span>
      <span className="coordinates">124° E<br />16° N</span>
      <span className="projection">ORTHOGRAPHIC<br />PROJECTION</span>
      <span className="selection-frame"><i /><i /><i /><i /></span>
    </>
  )
  if (id === 'graph') return (
    <>
      <span className="equation">f(x)</span>
      <span className="folio">{tr('2024학년도 6월')}<br />{tr('수학 10번')}</span>
    </>
  )
  return null
}

// The art and the cursor share a local coordinate system inside each sheet.
const Illustration = memo(function Illustration({ example, t, back }: {
  example: Example
  t: number
  back: boolean
}) {
  return (
    <span className="ink">
      <example.Art frame={gesture(t, back, example.subject)} />
    </span>
  )
})

function Specimens({ running, positions, moving, nudge }: SpecimensProps) {
  const time = useDemoClock(running, sheets.length)
  const pass = sheets.length * turn
  return sheets.map((example, index) => {
    const { id, href, subject, title } = example
    const position = positions[id]
    const t = Math.max(0, Math.min(turn, time % pass - index * turn))
    return (
      <a key={id} data-example={id} href={href} className={'specimen ' + id}
        style={position && { left: position.x * 100 + '%', top: position.y * 100 + '%' }}
        draggable={false} data-moving={moving === id} onKeyDown={nudge}
        data-current={Math.floor(time % pass / turn) === index}
        aria-label={tr('{0} · {1} 편집하기', subject, title)}>
        <span className="sheet-name" aria-hidden="true">{title}</span>
        <span className="lettering" aria-hidden="true"><Lettering id={id} /></span>
        <Illustration example={example} t={t} back={time >= pass} />
      </a>
    )
  })
}

type CanvasProps = {
  playback: ReactNode
  help: () => void
  running: boolean
}

export function Canvas({ help, running, playback }: CanvasProps) {
  const canvas = useRef<HTMLElement>(null)
  const [visible, show] = useState(true)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => show(entry.isIntersecting))
    observer.observe(canvas.current!)
    return () => observer.disconnect()
  }, [])
  const { sheet, tool, select, events, nudge, moving, undo, redo, reset, canUndo, canRedo } = useSketch(visible)
  return (
    <section className="playground" ref={canvas} data-playing={running} aria-label={tr('도판 예제 캔버스')}>
      <div className="canvas-heading"><span>{tr('도판 모음')}</span>{playback}</div>
      <div className="workarea" data-tool={tool} {...events}>
        <Specimens running={visible && running && tool === 'select' && !moving}
          positions={sheet.positions} moving={moving} nudge={nudge} />
        <svg className="sketches" aria-hidden="true">
          {sheet.strokes.map(({ d, viewBox }, index) => (
            <svg key={index} viewBox={viewBox} preserveAspectRatio="none">
              <path d={d} vectorEffect="non-scaling-stroke" />
              {tool === 'eraser' && <path data-stroke={index} d={d} vectorEffect="non-scaling-stroke" />}
            </svg>
          ))}
        </svg>
      </div>
      <div className="home-dock" role="group" aria-label={tr('캔버스 도구')}>
        {tools.map(([key, name, Icon]) => (
          <button key={key} aria-label={name} aria-pressed={key === tool} onClick={() => select(key)}
            aria-keyshortcuts={shortcuts[key]} data-key={shortcuts[key]}>
            <Icon />
          </button>
        ))}
        <i />
        <button aria-label={tr('실행 취소')} disabled={!canUndo} onClick={undo}><Undo2 /></button>
        <button aria-label={tr('다시 실행')} disabled={!canRedo} onClick={redo}><Redo2 /></button>
        <button aria-label={tr('초기화')} onClick={reset}><RotateCcw /></button>
      </div>
      <button className="home-help" aria-label={tr('도움말')} onClick={help}>?</button>
    </section>
  )
}
