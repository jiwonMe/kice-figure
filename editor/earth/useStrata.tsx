import { t as tr } from '../../src/i18n/index'
import type { PointerEvent } from 'react'
import { Spline, ChartNoAxesColumn, Check, Plus, Split, Waves, Diamond, SwatchBook, Type } from 'lucide-react'
import { ClippedGrip } from '../drawing/ProfileGrip'
import { bedAt } from '../../src/earth/strata-fault'
import { strataLayout, fragmentLayout } from '../../src/earth/strata-geometry'
import {
  placeIntrusion,
  placeFault,
  addFragment,
  appendBed,
  splitBed,
  strataPart,
  changeContact,
  splitContact,
  moveBoundaryPoint,
} from '../../src/earth/strata-edit'
import type { StrataMark as Mark } from '../../src/earth/strata-types'
import { Badge } from '../canvas/GripPrimitives'
import { useLayerOrigin } from '../canvas/useLayerOrigin'
import { usePlacement } from '../canvas/usePlacement'
import { node, round, type Document } from '../model'

type Press = PointerEvent<HTMLDivElement>
type Mode = 'intrude' | 'fault' | 'split' | 'fragment' | 'bend'
type Ghost = {
  lines?: { d: string; clip?: string; outer?: string }[]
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
  const bodyPart =
    part && (part.kind === 'intrusions' || part.kind === 'texture' || part.kind === 'station') ? part : undefined
  const intrusion = bodyPart && m?.intrusions?.[bodyPart.i]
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
    if (mode === 'intrude') {
      const r = placeIntrusion(m, a, dragged ? { x, y } : undefined, e.shiftKey)
      if (!r) return
      return {
        key: r.key,
        next: r.next,
        x: r.body.anchor.x,
        y: r.body.anchor.y,
        d: r.body.spine,
        lines: r.body.faces,
        title: tr('암맥 너비 {0}', round(r.body.spec.sections[0].width)),
      }
    }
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
          const hit = scene.fault ? scene.fault.contactAt(k, a.x, a.y) : { original: a.x, y: q.at(a.x) }
          return {
            k,
            original: hit?.original ?? a.x,
            dist: hit === undefined ? Infinity : Math.abs(hit.y - a.y),
            value: hit?.y ?? 0,
          }
        })
        .sort((a, b) => a.dist - b.dist)[0]
      const k = nearest.k
      if (nearest.dist * z > 40) return
      const result = splitContact(m, k, nearest.original)
      if (!result) return
      const j = Number(result.key.split(':')[2])
      const next = moveBoundaryPoint(result.next, k, j, e.shiftKey ? 0 : x - a.x, y - nearest.value)
      const layout = strataLayout(next)
      const line = layout.contacts[k]
      const p = line.controls[j + 1]
      const visible = layout.fault?.edgePoint(k, p.x)
      return {
        key: result.key,
        next,
        x: visible?.x ?? p.x,
        y: visible?.y ?? line.at(p.x),
        d: line.d,
        lines: layout.lines[k],
        title: tr('굴곡점'),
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
    const origX = scene.fault?.shift(a) ? scene.fault.localX(a.x) : a.x
    const result = splitBed(m, target, origX, localY, e.shiftKey)
    if (!result) return
    const index = target + 1
    const slope = dragged && Math.abs(x - a.x) * z > 8 && !e.shiftKey ? (y - a.y) / (x - a.x) : 0
    const next = slope
      ? changeContact(result.next, index, (_, t) => ({
          y: round(localY - origX * slope * t),
          endY: round(localY + (m.width - origX) * slope * t),
        }))
      : result.next
    const layout = strataLayout(next),
      contact = layout.contacts[index]
    return {
      key: result.key,
      next,
      x: a.x,
      y: layout.fault?.edgePoint(index, origX)?.y ?? contact.at(a.x),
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
      aria-label={tr('지층 도구')}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="plot-ink-row">
        {(
          [
            ['split', tr('경계 넣기'), Split],
            ['bend', tr('굴곡점 넣기'), Waves],
            ['fault', m.fault ? tr('단층 다시 긋기') : tr('단층 긋기'), ChartNoAxesColumn],
            ['intrude', tr('암맥 그리기'), Spline],
            ['fragment', tr('암편 놓기'), Diamond],
          ] as const
        ).map(([key, title, Icon]) => (
          <button
            key={key}
            data-ui-hint=""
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
          data-ui-hint=""
          aria-label={tr('단면 아래 한 층 추가')}
          onClick={() => {
            finish()
            const { key, next } = appendBed(m)
            editPart(key, next)
          }}
        >
          <Plus />
          <span>{tr('한 층')}</span>
        </button>
        <button
          data-ui-hint=""
          aria-label={intrusion ? tr('선택한 암맥 무늬') : tr('선택한 지층 무늬')}
          onClick={() => {
            finish()
            const shared = bodyPart && scene?.bodies[bodyPart.i]?.source?.bed
            if (shared) return select(id, (shared.pattern ? 'pattern:' : 'beds:') + shared.id)
            if (intrusion) return select(id, (intrusion.pattern ? 'texture:' : 'intrusions:') + intrusion.id)
            select(id, (bed.pattern ? 'pattern:' : 'beds:') + bed.id)
          }}
        >
          <SwatchBook />
          <span>{tr('무늬')}</span>
        </button>
        <button
          aria-label={intrusion ? tr('암맥 이름 표시') : tr('지층 이름 표시')}
          data-ui-hint="" aria-description={tr('{0} 이름 표시 후 더블클릭해 편집', (intrusion ? tr('암맥') : tr('지층')))}
          onClick={() => {
            finish()
            if (intrusion && bodyPart) {
              const key = 'intrusions:' + intrusion.id
              if (intrusion.label) return select(id, key)
              const intrusions = m.intrusions!.slice()
              intrusions[bodyPart.i] = {
                ...intrusion,
                label: { text: bodyPart.i + 1 + '번 암맥', haloWidth: round(fs * 0.12) },
              }
              return editPart(key, { ...m, intrusions })
            }
            if (bed.label) return select(id, 'beds:' + bed.id)
            const beds = m.beds.slice()
            beds[i] = { ...bed, label: { text: bed.title ?? i + 1 + '층', haloWidth: round(fs * 0.12) } }
            editPart('beds:' + bed.id, { ...m, beds })
          }}
        >
          <Type />
          <span>{tr('이름')}</span>
        </button>
        {mode && (
          <button className="plot-submit" aria-label={tr('지층 편집 완료')} data-ui-hint="" aria-description={tr('완료')} onClick={finish}>
            <Check />
          </button>
        )}
      </div>
      {mode && (
        <div className="plot-ink-row plot-style">
          <small>
            {mode === 'intrude'
              ? tr('양 끝을 드래그 · Shift 수직 · 만든 뒤 각 높이에서 폭 조절')
              : mode === 'fault'
                ? tr('위 경계에서 아래 경계까지 드래그 · Shift 수직')
                : mode === 'fragment'
                  ? tr('{0}층에서 온 암편 · 클릭 또는 드래그', i + 1)
                  : mode === 'split'
                    ? tr('클릭 수평 · 드래그 경사 · Shift 경계 따라 나누기')
                    : tr('경계에서 굴곡을 만들 곳을 끄세요')}{' '}
            {mode !== 'fault' && tr('· Alt 연속 ')}{tr('· 우클릭 완료')}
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
        {(mode === 'bend' || mode === 'fault' || mode === 'intrude') &&
          scene.lines.flat().map(({ d, clip }, k) => (
            <ClippedGrip d={clip} key={k}>
              <path d={d} opacity={0.45} />
            </ClippedGrip>
          ))}
        {ghost && (
          <>
            {ghost.lines ? (
              ghost.lines.map(({ d, clip, outer }, k) => (
                <ClippedGrip d={outer} key={k}>
                  <ClippedGrip d={clip}>
                    <path d={d} fill={mode === 'intrude' ? '#0d99ff24' : 'none'} />
                  </ClippedGrip>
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
