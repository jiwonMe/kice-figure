import type { PointerEvent } from 'react'
import { ChartNoAxesColumn, Check, Plus, Split, Waves, Diamond, SwatchBook, Type } from 'lucide-react'
import { ClippedGrip } from './ProfileGrip'
import { bedAt } from '../src/strata-fault'
import { strataLayout, fragmentLayout } from '../src/strata-geometry'
import {
  placeFault,
  addFragment,
  appendBed,
  splitBed,
  strataPart,
  changeContact,
  splitContact,
  moveBoundaryPoint,
} from '../src/strata-edit'
import type { StrataMark as Mark } from '../src/strata-types'
import { Badge } from './GripPrimitives'
import { useLayerOrigin } from './useLayerOrigin'
import { usePlacement } from './usePlacement'
import { node, round, type Document } from './model'

type Press = PointerEvent<HTMLDivElement>
type Mode = 'fault' | 'split' | 'fragment' | 'bend'
type Ghost = {
  lines?: { d: string; clip?: string }[]
  key: string
  next: Mark
  d: string
  x: number
  y: number
  title: string
}
type Props = {
  doc: Document
  id: string
  z: number
  svg: SVGSVGElement
  enabled: boolean
  focusPart?: string
  editPart: (key: string, m: Mark) => void
  select: (id: string, focus?: string) => void
}

export function useStrata({ doc, id, z, svg, enabled, focusPart, editPart, select }: Props) {
  const raw = enabled && id ? node(doc, id) : undefined
  const m = raw?.type === 'strata' ? (raw as Mark) : undefined
  const origin = useLayerOrigin(m, id, svg, z)
  const { mode, choose, ghost, preview, leave, finish, active } = usePlacement<Mode, Ghost>(id, !!m)
  const part = m && focusPart ? strataPart(m, focusPart) : undefined
  const floor = !!part && (part.kind === 'point' || part.kind === 'contact')
  const i = Math.max(0, Math.min((m?.beds.length ?? 1) - 1, (part?.i ?? 0) - (floor ? 1 : 0)))
  const bed = m?.beds[i],
    scene = m && strataLayout(m),
    fs = scene?.fs ?? 20
  function position(e: Press) {
    const r = svg.getBoundingClientRect()
    const unit = e.metaKey || e.ctrlKey ? 1000 : 2
    const coord = (v: number) => Math.round(v * unit) / unit
    return { x: coord((e.clientX - r.left) / z - origin!.x), y: coord((e.clientY - r.top) / z - origin!.y) }
  }
  function plan(e: Press, start?: { x: number; y: number }): Ghost | undefined {
    if (!origin || !m || !mode || !bed || !scene) return
    const { x, y } = position(e),
      a = start ?? { x, y }
    const dragged = start && Math.hypot(start.x - x, start.y - y) * z > 4
    if (a.x < 0 || a.x > m.width) return
    if (mode === 'fault') {
      const r = placeFault(m, a, dragged ? { x, y } : undefined, e.shiftKey)
      if (!r) return
      const { start, end, angle } = r.fault
      return {
        key: r.key,
        next: r.next,
        x: end.x,
        y: end.y,
        d: 'M' + [start.x, start.y] + 'L' + [end.x, end.y],
        title: round(angle) + '°',
      }
    }
    if (mode === 'bend') {
      const nearest = scene.contacts
        .map((q, k) => {
          const y = scene.fault ? scene.fault.edgePoint(k, a.x)?.y : q.at(a.x)
          return { k, dist: y === undefined ? Infinity : Math.abs(y - a.y), value: y ?? 0 }
        })
        .sort((a, b) => a.dist - b.dist)[0]
      const k = nearest.k
      if (nearest.dist * z > 40) return
      const result = splitContact(m, k, a.x)
      if (!result) return
      const j = Number(result.key.split(':')[2])
      const next = moveBoundaryPoint(result.next, k, j, e.shiftKey ? 0 : x - a.x, y - nearest.value)
      const layout = strataLayout(next)
      const line = layout.contacts[k]
      const p = line.controls[j + 1]
      return {
        key: result.key,
        next,
        x: p.x,
        y: layout.fault?.edgePoint(k, p.x)?.y ?? line.at(p.x),
        d: line.d,
        lines: layout.lines[k],
        title: '굴곡점',
      }
    }
    const target = bedAt(scene.contacts, scene.fault, a)
    if (target === -1) return
    if (mode === 'fragment') {
      const w = dragged ? Math.max(2, Math.abs(x - a.x)) : fs * 1.12
      const h = dragged ? (e.shiftKey ? w : Math.max(2, Math.abs(y - a.y))) : fs * 0.76
      const center = dragged
        ? { x: (x + a.x) / 2, y: e.shiftKey ? a.y + ((y < a.y ? -1 : 1) * w) / 2 : (a.y + y) / 2 }
        : a
      const result = addFragment(m, bed.id, center, w, h)
      const { d } = fragmentLayout(result.next.fragments.at(-1)!)
      return { ...result, ...center, d, title: round(w) + ' × ' + round(h) }
    }
    const localY = a.y - (scene.fault?.shift(a) ?? 0)
    const result = splitBed(m, target, a.x, localY, e.shiftKey)
    if (!result) return
    const index = target + 1
    const slope = dragged && Math.abs(x - a.x) * z > 8 && !e.shiftKey ? (y - a.y) / (x - a.x) : 0
    const next = slope
      ? changeContact(result.next, index, (_, t) => ({
          y: round(localY - a.x * slope * t),
          endY: round(localY + (m.width - a.x) * slope * t),
        }))
      : result.next
    const layout = strataLayout(next),
      contact = layout.contacts[index]
    return {
      key: result.key,
      next,
      x: a.x,
      y: layout.fault?.edgePoint(index, a.x)?.y ?? contact.at(a.x),
      lines: layout.lines[index],
      d: contact.d,
      title: 'Y ' + round(contact.at(0)) + (slope ? ' → ' + round(contact.at(m.width)) : ''),
    }
  }
  function track(e: Press) {
    preview(plan(e))
  }
  function start(e: Press) {
    if (!origin || !m || !mode) return
    const p = position(e)
    track(e)
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: leave,
      move: (_: number, __: number, event: Press) => preview(plan(event, p)),
      finish: (_: number, __: number, event: Press) => {
        const result = plan(event, p)
        leave()
        if (!result) return
        editPart(result.key, result.next)
        if (mode === 'fault' || !event.altKey) finish()
      },
    }
  }
  const bar = m && bed && (
    <div
      className="float plot-ink strata-ink"
      role="group"
      aria-label="지층 도구"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="plot-ink-row">
        {(
          [
            ['split', '경계 넣기', Split],
            ['bend', '굴곡점 넣기', Waves],
            ['fault', m.fault ? '단층 다시 긋기' : '단층 긋기', ChartNoAxesColumn],
            ['fragment', '암편 놓기', Diamond],
          ] as const
        ).map(([key, title, Icon]) => (
          <button
            key={key}
            title={title}
            aria-label={title}
            aria-pressed={mode === key}
            onClick={() => {
              leave()
              choose(mode === key ? undefined : key)
            }}
          >
            <Icon />
            <span>{title}</span>
          </button>
        ))}
        <i />
        <button
          title="단면 아래 한 층 추가"
          aria-label="단면 아래 한 층 추가"
          onClick={() => {
            finish()
            const { key, next } = appendBed(m)
            editPart(key, next)
          }}
        >
          <Plus />
          <span>한 층</span>
        </button>
        <button
          title="선택한 지층 무늬"
          aria-label="선택한 지층 무늬"
          onClick={() => {
            finish()
            select(id, (bed.pattern ? 'pattern:' : 'beds:') + bed.id)
          }}
        >
          <SwatchBook />
          <span>무늬</span>
        </button>
        <button
          aria-label="지층 이름 표시"
          title="지층 이름 표시 후 더블클릭해 편집"
          onClick={() => {
            finish()
            if (bed.label) return select(id, 'beds:' + bed.id)
            const beds = m.beds.slice()
            beds[i] = { ...bed, label: { text: bed.title ?? i + 1 + '층', haloWidth: round(fs * 0.12) } }
            editPart('beds:' + bed.id, { ...m, beds })
          }}
        >
          <Type />
          <span>이름</span>
        </button>
        {mode && (
          <button className="plot-submit" aria-label="지층 편집 완료" title="완료" onClick={finish}>
            <Check />
          </button>
        )}
      </div>
      {mode && (
        <div className="plot-ink-row plot-style">
          <small>
            {mode === 'fault'
              ? '위 경계에서 아래 경계까지 드래그 · Shift 수직'
              : mode === 'fragment'
                ? i + 1 + '층에서 온 암편 · 클릭 또는 드래그'
                : mode === 'split'
                  ? '클릭 수평 · 드래그 경사 · Shift 경계 따라 나누기'
                  : '경계에서 굴곡을 만들 곳을 끄세요'}{' '}
            {mode !== 'fault' && '· Alt 연속 '}· 우클릭 완료
          </small>
        </div>
      )}
    </div>
  )
  const guides = active && origin && scene && (
    <g className="plot-ink-guide" pointerEvents="none">
      <g
        transform={'translate(' + [origin.x * z, origin.y * z] + ') scale(' + z + ')'}
        stroke="#0d99ff"
        strokeWidth={1.5 / z}
        fill="none"
      >
        {mode === 'fragment' &&
          scene.sections[i].faces.map(({ d, clip }, k) => (
            <ClippedGrip d={clip} key={k}>
              <path d={d} strokeDasharray={3 / z + ' ' + 3 / z} fill="#0d99ff12" />
            </ClippedGrip>
          ))}
        {(mode === 'bend' || mode === 'fault') &&
          scene.lines.flat().map(({ d, clip }, k) => (
            <ClippedGrip d={clip} key={k}>
              <path d={d} opacity={0.45} />
            </ClippedGrip>
          ))}
        {ghost && (
          <>
            {ghost.lines ? (
              ghost.lines.map(({ d, clip }, k) => (
                <ClippedGrip d={clip} key={k}>
                  <path d={d} />
                </ClippedGrip>
              ))
            ) : (
              <path d={ghost.d} fill={mode === 'fragment' ? '#0d99ff33' : 'none'} />
            )}
            {mode !== 'fragment' && <circle cx={ghost.x} cy={ghost.y} r={3.5 / z} fill="white" />}
          </>
        )}
      </g>
      {ghost && <Badge x={(origin.x + ghost.x) * z} y={(origin.y + ghost.y) * z - 26} text={ghost.title} />}
    </g>
  )
  return { active, bar, start, track, leave, finish, guides }
}
