import { t as tr } from '../../src/i18n/index'
import { usePointLinks } from './PointLinks'
import { canEditLabel, labelPosition } from './labelEditing'
import { SnapOverlay, snapCaption } from '../canvas/snapping/SnapOverlay'
import { useMathSnapping, type Alignment, type Intent, type Keys } from './useMathSnapping'
import type { Boundary } from '../../src/graphics/snap/pick'
import { HoldOverlay, type HoldPreview } from './holds/HoldOverlay'
import type { HoldTools } from './holds/HoldAction'
import { gripReadout, seedReadout } from './grip-readout'
import type { PointView } from './PointView'
import type { DriveChoices } from './MathProvider'
import { EditProposal } from './EditProposal'
import { useRef, useEffect, useState, useMemo, type PointerEvent as Pointer, type MouseEvent } from 'react'
import { type Vec, type MathDiagramMark as Sheet, type Frame } from '../../src/math/types'
import { useGripHint } from '../canvas/GripHint'
import { AxisGrips } from './MathAxes'
import { axesInfo, editAxisLabel, stretchAxis, type Endpoint } from '../../src/math/axes'
import { pointSize } from '../../src/math/dials'
import { readSource, pointKinds, pathKinds, setFields, setAnnotation, unquote, quote } from '../../src/math/source'
import { coordinates, length } from '../../src/math/coordinates'
import { rowLabel, translate, displayLabel, updateLabel, type Edit } from '../../src/math/edit'
import { pointT } from '../../src/math/motion/path'
import { toggleIds, constrained, centerOf, type Handle } from '../../src/math/manipulate'
import { canPick, nextSlot, type Tool, type Hit } from '../../src/math/construction'
import { usePointMotions } from './usePointMotions'
import { connectConstant, functionConstants } from '../../src/math/motion/constants'
import { cyclePoint, nearestPoint, pointStack } from '../../src/math/motion/stack'
import { choice } from '../../src/math/motion/inputs'
import type { MotionRequest } from '../../src/math/motion/solve'
import { usePointKeys } from './usePointKeys'
import { pointIntent } from '../../src/math/motion/intent'
import { FillPicker } from './FillPicker'
import { PointSelection } from './PointSelection'
import { relationPick } from '../../src/math/relations/edit'
import { isRelation } from '../../src/math/relations/spec'
import { EdgeRelations } from './relations/EdgeRelations'
import { GroupMotionPicker } from './GroupMotionPicker'
import { MotionPicker } from './MotionPicker'
import type { DrivePreview } from './DriveOptions'
import { MathPreview } from './MathPreview'
import { MathInk, MathGizmos, Sketch } from './MathInk'
import { DiagramError, loadMath, previewMath, type Output } from './math-runtime'
import { frameOption, nearbyOption, possiblyClipped, type EditOption } from './frame-recovery'
import './math-paper.css'

export type MathMenu = { x: number; y: number; hit: Hit; ids: string[] }
type Props = {
  mark: Sheet
  choices: DriveChoices
  output: Output
  z: number
  tool: Tool
  hits: Hit[]
  step: number
  external?: () => Boundary[]
  grid?: number
  underlay?: string
  select: (ids: string[]) => void
  selected: string[]
  pick: (hit: Hit) => void
  context: (m: MathMenu) => void
  warn: (e: unknown) => void
  commit: (next: Edit) => Promise<unknown>
  rename: (id?: string) => void
  renaming?: string
  direct?: boolean
  ink?: SVGGElement | null
  pointView?: PointView
  labels?: boolean
  disabled?: boolean
  escape?: number
}
const byEvent = (target: EventTarget | null): (Handle & { locus?: boolean }) | undefined => {
  if (!(target instanceof Element)) return
  const el = target.closest('[data-mid]')
  if (!el) return
  const id = el.getAttribute('data-mid')!
  const part = el.getAttribute('data-part')
  if (part === 'locus') return { id, part: 'point', locus: true }
  return { id, part: part as Handle['part'] }
}
type Action = {
  from: Vec
  handle?: Handle
  ids: string[]
  prev: string[]
  moved?: boolean
  last?: { p: Vec; keys: Keys }
  queued?: Keys & { clientX: number; clientY: number }
  multi: boolean
  origin: Output
}
function pos(svg: SVGSVGElement, e: { clientX: number; clientY: number }) {
  const box = svg.getBoundingClientRect()
  const r = svg.viewBox.baseVal
  return { x: ((e.clientX - box.left) * r.width) / box.width, y: ((e.clientY - box.top) * r.height) / box.height }
}
function overlap(a: Vec, b: Vec) {
  const x = Math.min(a.x, b.x),
    y = Math.min(a.y, b.y)
  return { x, y, width: Math.max(a.x, b.x) - x, height: Math.max(a.y, b.y) - y }
}
export function MathPaper(props: Props) {
  const { mark, output, z, select, selected, pick, hits, tool, step, rename, renaming, commit, direct, disabled } =
    props
  const { inspection: ins, scene } = output
  const src = useMemo(() => readSource(output.dsl), [output])
  const [hover, aim] = useState<string>()
  const { drivers, prefer } = props.choices
  const [anchor, spotlight] = useState<string>()
  const focus = props.pointView?.highlighted ?? anchor
  const [expanded, expand] = useState(false)
  const [inspecting, inspectDrive] = useState<DrivePreview>()
  const sample = expanded && inspecting && selected.includes(inspecting.id) ? inspecting : undefined
  const guides = sample ? new Map(drivers).set(sample.id, sample.name) : drivers
  const study = focus ?? sample?.id ?? (selected.length === 1 ? selected[0] : hover)
  const motions = usePointMotions(
    mark,
    output,
    src,
    tool === 'select' ? study : undefined,
    !focus && (selected.length === 1 || sample) ? z : undefined,
    study ? guides.get(study) : undefined,
    expanded && selected.length === 1,
  )
  const [holdPreview, showHold] = useState<HoldPreview>()
  const [waitingForConstant, deferGesture] = useState<MotionRequest>()
  useEffect(() => {
    if (!expanded) {
      deferGesture(undefined)
      inspectDrive(undefined)
    }
  }, [expanded])
  const [initial, picking] = useState<string[]>()
  const addPoints = () => {
    expand(false)
    picking(selected)
  }
  const done = () => picking(undefined)
  const cancelPick = () => {
    if (initial) select(initial)
    done()
  }
  const edges = useMemo(() => (ins.frame ? relationPick(src, selected) : undefined), [src, ins.frame, selected])
  const selectedPoint = selected.length === 1 ? motions.get(selected[0]) : undefined
  const fills = !!ins.frame && selected.length > 0 && selected.every((id) => ins.seeds?.[id])
  const group = selected.length > 1 && selected.every((id) => ins.points[id] && motions.has(id)) && !!ins.frame
  const drive = selectedPoint ? choice(selectedPoint, drivers.get(selectedPoint.id))?.name : undefined
  useEffect(() => {
    if (!selectedPoint && !group && !fills && !edges) expand(false)
  }, [selectedPoint, group, fills, edges])
  const [draft, show] = useState<Output>()
  const [positionPreview, previewPosition] = useState<Output>()
  const [drill, dive] = useState(false)
  useEffect(() => {
    const key = (e: KeyboardEvent) => dive(e.ctrlKey || e.metaKey)
    const reset = () => {
      dive(false)
      if (action.current) stop()
    }
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', key)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', key)
      window.removeEventListener('blur', reset)
    }
  }, [direct])
  const paper = useRef<SVGSVGElement>(null)
  const gripHint = useGripHint()
  const magnet = useMathSnapping(src, output, z, motions, drivers, props.external)
  const [cursor, point] = useState<Vec>()
  const placement = useRef<{ p: Vec; h?: Handle; pointerType: string } | undefined>(undefined)
  const [readout, measure] = useState('')
  const [box, outline] = useState<Frame>()
  const action = useRef<Action | undefined>(undefined),
    version = useRef(0)
  const frame = ins.frame
  const c = frame && coordinates(frame, scene)
  const mod = (e: Keys) => e.ctrlKey || e.metaKey
  const tick = (e: Keys) => (mod(e) ? 0 : step)
  const allow = (id: string) => tool === 'select' || canPick(src, tool, hits, id)
  const [invalid, alert] = useState('')
  const [alternative, offer] = useState<EditOption>()
  const [pending, request] = useState(false)
  const skip = disabled || pending || !!renaming
  const pathLinks = usePointLinks(
    src,
    output,
    mark,
    tool === 'select' && !cursor && !skip ? selectedPoint?.id : undefined,
    z,
    magnet.targets,
  )
  const queue = useRef<{ busy: boolean; next?: { dsl: Intent; alignment?: Alignment } }>({ busy: false }).current
  const movement = useRef(0)
  function stop() {
    cancelAnimationFrame(movement.current)
    movement.current = 0
    gripHint.clear()
    magnet.clear()
    expand(false)
    action.current = undefined
    version.current++
    queue.next = undefined
    show(undefined)
    previewPosition(undefined)
    outline(undefined)
    point(undefined)
    placement.current = undefined
    measure('')
    alert('')
    offer(undefined)
  }
  useEffect(() => {
    stop()
    picking(undefined)
    if (direct && selected.some((id) => !src.byId.has(id))) select(selected.filter((id) => src.byId.has(id)))
  }, [output, tool, props.escape])
  useEffect(
    () => () => {
      cancelAnimationFrame(movement.current)
      action.current = undefined
      queue.next = undefined
      version.current++
    },
    [],
  )
  function compute(value: string | MotionRequest) {
    return typeof value === 'string' ? loadMath({ ...mark, dsl: value }) : loadMath(mark, false, false, value)
  }
  function preview(dsl: Intent, alignment?: Alignment) {
    if (queue.busy) {
      queue.next = { dsl, alignment }
      return
    }
    const seq = version.current
    queue.busy = true
    magnet
      .resolve((value) => previewMath(mark, value), dsl, alignment)
      .then(
        (r) => {
          if (seq === version.current) {
            show(r)
            const handle = action.current?.handle,
              { frame, seeds } = r.inspection
            if (handle?.part === 'seed' && frame && seeds?.[handle.id])
              measure(seedReadout(coordinates(frame, r.scene).world(seeds[handle.id])))
            if (typeof dsl !== 'string' && r.motion)
              measure(
                r.motion.distance < 0.001 && !r.motion.choose ? tr('이 방향으로는 이동할 수 없어요') : r.motion.detail,
              )
            alert('')
          }
        },
        (e) => {
          if (seq === version.current)
            alert(possiblyClipped(e) ? tr('놓으면 필요한 여백을 확인합니다') : tr('이 위치에서는 작도할 수 없어요'))
        },
      )
      .finally(() => {
        queue.busy = false
        const next = queue.next
        queue.next = undefined
        if (next && action.current) preview(next.dsl, next.alignment)
      })
  }
  async function submitEdit(value: Intent, ids: string[], anchor?: string, alignment?: Alignment) {
    action.current = undefined
    queue.next = undefined
    const seq = ++version.current
    const current = () => seq === version.current
    let option: EditOption | undefined
    let held: MotionRequest | undefined
    offer(undefined)
    request(true)
    try {
      const result = await magnet.resolve(compute, value, alignment)
      if (!current()) return
      show(result)
      if (result.motion?.choose && typeof value !== 'string') held = value
      else if (result.dsl !== mark.dsl) {
        const changed = await commit({ dsl: result.dsl, ids })
        if (direct && changed && ids.some((id) => !src.byId.has(id))) select(ids)
      } else if (result.motion?.distance !== undefined && result.motion.distance < 0.001)
        props.warn(tr('이 방향으로는 움직이지 않습니다. 표시된 경로나 다른 이동 기준을 선택하세요.'))
    } catch (e) {
      if (current() && frame && e instanceof DiagramError) {
        const dsl = typeof value === 'string' ? value : e.proposed
        if (dsl && dsl !== mark.dsl) {
          if (possiblyClipped(e)) option = await frameOption({ ...mark, dsl }, frame, ids, current)
          if (anchor && !option && current())
            option = await nearbyOption(mark, output, dsl, ids, anchor, z, e, current)
        }
      }
      if (current() && !option) props.warn(e)
    } finally {
      request(false)
      if (current()) {
        stop()
        offer(option)
        if (held) {
          deferGesture(held)
          expand(true)
        }
      }
    }
  }
  const hold: HoldTools = {
    show: showHold,
    apply: (dsl, id) => {
      props.choices.reset([id])
      select([id])
      if (dsl !== mark.dsl) void submitEdit(dsl, [id])
    },
  }
  function apply(edit: Edit) {
    return submitEdit(edit.dsl, edit.ids)
  }
  const accept = alternative ? () => void submitEdit(alternative.result.dsl, alternative.ids) : undefined
  usePointKeys({
    accept: initial ? done : accept,
    cycle,
    picking: !!initial,
    paper,
    motions,
    selected,
    direct,
    scale: c?.scale ?? 1,
    active: tool === 'select' && !renaming && !!c,
    busy: !!(skip || expanded),
    cancel: initial ? cancelPick : action.current || alternative || pending ? stop : undefined,
    select,
    open: () => expand(true),
    group,
    edges: !!edges,
    fills,
    rename,
    move: (ids, delta) => {
      if (c && ids.length && ids.every((id) => ins.seeds?.[id])) {
        const dsl = translate(mark.dsl, ids, { x: delta.x / c.scale, y: -delta.y / c.scale })
        if (dsl !== mark.dsl) void submitEdit(dsl, ids)
        return
      }
      const id = ids[0],
        from = ins.points[id]
      if (!from) return
      const next = pointIntent(
        src,
        motions,
        output,
        { id, part: 'point' },
        ids,
        id === selectedPoint?.id ? drive : drivers.get(id),
        from,
        { x: from.x + delta.x, y: from.y + delta.y },
        false,
        0,
        z,
        drivers,
      )
      if (next !== mark.dsl) void submitEdit(next, ids, id)
    },
  })
  function worldPoint(e: Keys, p: Vec, h?: Handle): Hit {
    const q = h && src.byId.get(h.id)
    const at = c?.world(p) ?? { x: 0, y: 0 }
    if (c && tool === 'intersect') {
      const first = hits[0]?.id
      const cross = magnet.crossing(p, e, first)
      if (cross) {
        const [a, b] = cross.contacts.map((q) => q.target.id)
        return {
          ...c.world(cross.at),
          id: first === a ? b : a,
          withPath: first ? undefined : b,
          tolerance: 1.25 / (c.scale * z),
        }
      }
      return h && allow(h.id) ? { ...at, id: h.id } : at
    }
    if (c && tool !== 'select' && nextSlot(tool, hits.length) === 'point') {
      if (mod(e)) {
        magnet.clear()
        return at
      }
      const snap = magnet.place(p, e)
      if (snap) {
        const here = ins.points[h?.id ?? ''] && h?.id
        const found = here ?? (snap.kind === 'point' ? snap.contacts[0].target.id : undefined)
        if (found && ins.points[found]) return { ...c.world(ins.points[found]), id: found }
        const route = src.byId.get(snap.contacts[0].target.id)
        if (tool === 'point' && route && pathKinds.has(route.kind) && snap.kind !== 'intersection')
          return { ...c.world(snap.at), id: route.id, t: pointT(route, ins, c, snap.at) }
        return c.world(snap.at)
      }
    }
    if (h && q && ins.points[h.id] && c) return { ...c.world(ins.points[h.id]), id: h.id }
    if (q && pathKinds.has(q.kind) && c) {
      const t = pointT(q, ins, c, p)
      return { ...at, id: q.id, t }
    }
    if (c && q?.kind === 'Text' && ins.labels[q.id]) return { ...c.world(centerOf(ins.labels[q.id])), id: q.id }
    return constrained(
      at,
      hits.at(-1) ?? { x: 0, y: 0 },
      e.shiftKey && !!hits.length,
      e.metaKey || e.ctrlKey ? 0 : step,
    )
  }
  function handleAt(e: MouseEvent<SVGSVGElement>, target = e.target) {
    const hit = byEvent(target)
    if (hit?.part !== 'point' || hit.locus || !ins.points[hit.id]) return hit
    const p = pos(e.currentTarget, e)
    const id = nearestPoint(
      ins.points,
      p,
      z,
      hit.id,
      selected,
      (key) => !!e.currentTarget.querySelector('[data-part="point"][data-mid="' + CSS.escape(key) + '"]'),
    )
    return { ...hit, id }
  }
  function selectPoint(id: string, multi = false) {
    aim(undefined)
    select(toggleIds(selected, id, multi))
  }
  function cycle(id: string, direction: number, multi = false) {
    if (!ins.points[id]) return false
    const stack = pointStack(ins.points, ins.points[id], z)
    if (stack.length <= 1) return false
    const current = selected.length === 1 && stack.includes(selected[0]) ? selected[0] : id
    selectPoint(cyclePoint(stack, current, direction), multi)
    return true
  }
  function down(e: Pointer<SVGSVGElement>) {
    if (skip || e.button !== 0) return
    const h = handleAt(e)
    if (direct && !h) return
    if (alternative) stop()
    e.preventDefault()
    e.stopPropagation()
    const p = pos(e.currentTarget, e)
    if (initial) {
      if (h?.part === 'point' && !h.locus) selectPoint(h.id, true)
      return
    }
    if (tool !== 'select') {
      if (!c) {
        props.warn(tr('작도 영역을 먼저 설정하세요.'))
        return
      }
      pick(worldPoint(e, p, h))
      return
    }
    if (h && (h.part === 'axisEnd' || h.part === 'axisLabel')) {
      select([])
      action.current = { from: p, handle: h, ids: [], prev: selected, multi: false, origin: output }
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    const multi = mod(e) || e.shiftKey
    if (h?.part === 'point' && !h.locus && e.altKey && cycle(h.id, 1, multi)) return
    const ids = h ? (selected.includes(h.id) ? selected : toggleIds(selected, h.id, multi)) : multi ? selected : []
    if (h && !selected.includes(h.id)) select(ids)
    else if (!h && !multi) select([])
    // A click on a selected point's guide aims at that location. Picking
    // up the point itself still preserves its original cursor offset.
    const from = h?.locus ? ins.points[h.id] : p
    action.current = { from, handle: h, ids, prev: selected, multi, origin: output }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function update(e: Pointer<SVGSVGElement>, finish = false) {
    const a = action.current
    if (!a) {
      const h = handleAt(e)
      aim(h?.id)
      if (c && !skip && tool !== 'select') {
        const p = pos(e.currentTarget, e)
        placement.current = { p, h, pointerType: e.pointerType }
        point(c.canvas(worldPoint(e, p, h)))
      }
      return
    }
    e.stopPropagation()
    if (finish) {
      cancelAnimationFrame(movement.current)
      movement.current = 0
      a.queued = undefined
      moveTo(a, pos(e.currentTarget, e), e, true)
      return
    }
    // Read bounds, solve snapping and build the new DSL at most once per
    // display frame. The final pointerup above is always applied immediately.
    const { clientX, clientY, ctrlKey, metaKey, shiftKey, pointerType } = e
    a.queued = { clientX, clientY, ctrlKey, metaKey, shiftKey, pointerType }
    if (movement.current) return
    movement.current = requestAnimationFrame(() => {
      movement.current = 0
      const sample = a.queued
      a.queued = undefined
      if (a !== action.current || !paper.current || !sample) return
      moveTo(a, pos(paper.current, sample), sample, false)
    })
  }
  function moveTo(a: Action, p: Vec, e: Keys, finish: boolean) {
    if (!a.moved && length(p, a.from) * z < 3) {
      if (finish) {
        const id = a.handle?.id
        if (
          id &&
          a.handle &&
          ![
            'lightFocus',
            'lightRadius',
            'direction',
            'depth',
            'labelSize',
            'pointSize',
            'lineWidth',
            'axisEnd',
            'axisLabel',
          ].includes(a.handle.part)
        )
          select(toggleIds(a.prev, id, a.multi))
        stop()
      }
      return
    }
    a.moved = true
    const h = a.handle
    if (!h) {
      const rect = overlap(a.from, p)
      outline(rect)
      if (finish) {
        const inside = ({ x, y }: Vec) =>
          x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height
        const ids = Object.keys(ins.points).filter((k) => inside(ins.points[k]))
        for (const [k, r] of Object.entries(ins.labels)) if (!ins.points[k] && inside(centerOf(r))) ids.push(k)
        select(a.multi ? ids.reduce((arr, id) => toggleIds(arr, id, true), a.prev) : ids)
        stop()
      }
      return
    }
    if (
      h.part === 'point' &&
      a.ids.length === 1 &&
      motions.get(h.id)?.fixed &&
      !functionConstants(src, h.id).length
    ) {
      if (finish) {
        props.warn(tr('이 점은 고정된 식과 조건으로 결정됩니다. 연결된 경로나 함수식을 편집하세요.'))
        stop()
      }
      return
    }
    if (!c) {
      if (finish) {
        props.warn(tr('기준점이 없는 도면입니다. 먼저 작도 영역을 지정하세요.'))
        stop()
      }
      return
    }
    if (h.part === 'axisEnd' || h.part === 'axisLabel') {
      const axes = axesInfo(src, output.labels)
      if (!frame || !axes) {
        stop()
        return
      }
      const delta = { x: p.x - a.from.x, y: p.y - a.from.y }
      let edit: Edit
      if (h.part === 'axisEnd') {
        const key = h.id as Endpoint
        const v = axes.bounds[key] + (key[0] === 'x' ? delta.x : -delta.y) / c.scale
        const dsl = stretchAxis(mark.dsl, key, v, e.shiftKey ? 0.5 : tick(e))
        edit = { dsl, ids: [] }
        measure(key[0] + ' = ' + Number(axesInfo(readSource(dsl), [])!.bounds[key].toFixed(4)))
      } else {
        const caption = axes.labels.find((q) => q.key === h.id)
        if (!caption) {
          stop()
          return
        }
        edit = editAxisLabel(mark.dsl, caption, frame, scene, caption.value, delta)
      }
      point(p)
      if (finish) {
        action.current = undefined
        version.current++
        queue.next = undefined
        if (edit.dsl !== mark.dsl) void apply(edit)
        else stop()
      } else preview(edit.dsl)
      return
    }
    dragHandle(a, h, p, e, finish)
  }
  function dragHandle(a: Action, h: Handle, p: Vec, e: Keys, finish: boolean) {
    const intent = (to: Vec, snapping = false) =>
      pointIntent(
        src,
        motions,
        a.origin,
        h,
        a.ids,
        h.id === selectedPoint?.id ? drive : drivers.get(h.id),
        a.from,
        to,
        !snapping && e.shiftKey,
        snapping ? 0 : tick(e),
        z,
        drivers,
      )
    if (h.part === 'point')
      a.last = {
        p,
        keys: { ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, pointerType: e.pointerType },
      }
    const hit = h.part === 'point' ? magnet.drag(h.id, a.ids, a.from, p, e) : undefined
    const dsl = hit ? intent(hit.to, true) : intent(p)
    const alignment = hit ? { hit, raw: intent(p) } : undefined
    point(hit?.snap.at ?? p)
    if (typeof dsl !== 'string') {
      if (finish) void submitEdit(dsl, a.ids, h.id, alignment)
      else preview(dsl, alignment)
      return
    }
    if (src.byId.has(h.id) && h.part !== 'seed') measure(gripReadout(readSource(dsl), h))
    if (finish) {
      action.current = undefined
      version.current++
      queue.next = undefined
      if (dsl !== mark.dsl) void submitEdit(dsl, a.ids, h.part === 'point' ? h.id : undefined, alignment)
      else stop()
    } else preview(dsl, alignment)
  }
  // Releasing Ctrl/⌘ without moving the pointer must also restore the
  // guide and preview that will be committed on pointerup.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.type === 'keydown' && e.key === 'Escape' && action.current) {
        e.preventDefault()
        e.stopPropagation()
        stop()
        return
      }
      if (e.repeat || !['Shift', 'Control', 'Meta'].includes(e.key)) return
      const a = action.current
      if (a?.queued) {
        // A modifier may change after pointermove but before its frame.
        a.queued = { ...a.queued, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }
        return
      }
      if (!a && placement.current && c && !skip && tool !== 'select') {
        const { p, h, pointerType } = placement.current
        point(c.canvas(worldPoint({ pointerType, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }, p, h)))
        return
      }
      if (!a?.moved || !a.last || a.handle?.part !== 'point') return
      const { p, keys } = a.last
      if (keys.shiftKey === e.shiftKey && keys.ctrlKey === e.ctrlKey && keys.metaKey === e.metaKey) return
      dragHandle(a, a.handle, p, { ...keys, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey }, false)
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('keyup', key, true)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('keyup', key, true)
    }
  })
  function menu(e: MouseEvent<SVGSVGElement>) {
    if (skip) return
    if (initial) {
      e.preventDefault()
      e.stopPropagation()
      cancelPick()
      return
    }
    if (alternative) stop()
    const h = handleAt(e),
      p = pos(e.currentTarget, e)
    if (direct && !h) return
    e.preventDefault()
    e.stopPropagation()
    const ids = h && !selected.includes(h.id) ? [h.id] : selected
    if (h) select(ids)
    if (h?.part === 'seed' && ids.every((id) => ins.seeds?.[id])) {
      expand(true)
      return
    }
    if (edges && ids === selected && h?.part === 'body') {
      expand(true)
      return
    }
    if (direct && group && ids.length > 1 && h?.part === 'point') {
      expand(true)
      return
    }
    const motion = h && motions.get(h.id)
    if (
      h &&
      h.part === 'point' &&
      ids.length === 1 &&
      motion &&
      (direct ||
        src.rows.some((r) => isRelation(r) && r.positional.includes(h.id)) ||
        pathLinks?.id === h.id ||
        motion.drives.some((d) => d.held) ||
        (motion.local !== 'free' && motion.local !== 'space') ||
        pointStack(ins.points, ins.points[h.id], z).length > 1)
    ) {
      expand(true)
      return
    }
    props.context({ x: e.clientX, y: e.clientY, hit: worldPoint(e, p, h), ids })
  }
  function startLabel(e: MouseEvent<SVGSVGElement>) {
    const h = handleAt(e, document.elementFromPoint(e.clientX, e.clientY) ?? e.target)
    if (initial || tool !== 'select' || !h || e.altKey || h.locus || skip) return
    e.stopPropagation()
    e.preventDefault()
    if (h.part === 'axisLabel') {
      rename('@axis:' + h.id)
      return
    }
    if (h.part === 'axisEnd' || h.part === 'depth' || h.part === 'direction') return
    const q = src.byId.get(h.id)
    if (q && (h.part === 'lineWidth' || h.part === 'pointSize')) {
      const n = src.notes.get(q.id)?.fields
      const fields =
        h.part === 'lineWidth'
          ? { lineDash: n?.lineDash ? undefined : '[4,3]' }
          : { pointSize: pointSize(src, q) > 0 ? 0 : 3 }
      const group = h.part === 'lineWidth' ? pathKinds : pointKinds
      const ids = selected.includes(h.id) ? selected : [h.id]
      const dsl = ids.reduce(
        (out, id) => (group.has(src.byId.get(id)?.kind ?? '') ? setAnnotation(out, id, fields) : out),
        mark.dsl,
      )
      void apply({ dsl, ids })
      return
    }
    if (q && (h.part === 'xMin' || h.part === 'xMax')) {
      const key = h.part === 'xMin' ? 'startMark' : 'endMark'
      const old = unquote(q.fields[key])
      const value = old === 'closed' ? undefined : quote(old === 'open' ? 'closed' : 'open')
      void apply({ dsl: setFields(mark.dsl, q.id, { [key]: value }), ids: [q.id] })
      return
    }
    if (q && (h.part === 'label' || pointKinds.has(q.kind) || q.kind === 'AngleAnnotation' ||
      (h.part === 'body' && canEditLabel(q)))) {
      select([h.id])
      rename(h.id)
    } else
      props.context({ x: e.clientX, y: e.clientY, hit: worldPoint(e, pos(e.currentTarget, e), h), ids: [h.id] })
  }
  const highlight = focus && ins.points[focus]
  const displayed = draft ?? positionPreview
  const visible = displayed ?? output
  const visibleSource = useMemo(() => displayed ? readSource(displayed.dsl) : src, [displayed, src])
  const activeDrive = selectedPoint && choice(selectedPoint, guides.get(selectedPoint.id))
  const locks =
    holdPreview ??
    (activeDrive?.held && selectedPoint
      ? { id: selectedPoint.id, held: activeDrive.held, drive: activeDrive }
      : undefined)
  const name = renaming ? src.byId.get(renaming) : undefined
  const axis = renaming?.startsWith('@axis:')
    ? axesInfo(src, output.labels)?.labels.find((q) => '@axis:' + q.key === renaming)
    : undefined
  const target = (name && labelPosition(src, ins, name)) ?? { x: scene.width / 2, y: scene.height / 2 }
  const spacing = (c?.scale ?? 1) * (props.grid || 1)
  const origin = c?.canvas({ x: 0, y: 0 })
  const id = props.direct ? 'paper-direct' : 'paper-studio'
  return (
    <div
      className={'mc-paper' + (direct ? ' mc-direct' : '')}
      data-slot="math-paper"
      style={{ width: scene.width * z, height: scene.height * z }}
      data-tool={tool}
      data-wait={skip || undefined}
    >
      <svg
        ref={paper}
        {...gripHint.events}
        className="mc-surface"
        aria-label={direct ? tr('도판 수학 손잡이') : tr('수학 작도판')}
        viewBox={'0 0 ' + scene.width + ' ' + scene.height}
        onPointerDown={down}
        onPointerMove={(e) => update(e)}
        onPointerUp={(e) => {
          if (action.current) update(e, true)
        }}
        onPointerCancel={stop}
        onLostPointerCapture={() => { if (action.current) stop() }}
        onPointerLeave={() => {
          if (!action.current) {
            aim(undefined)
            point(undefined)
            placement.current = undefined
            magnet.clear()
          }
        }}
        onContextMenu={menu}
        onDoubleClick={startLabel}
      >
        {!direct && props.underlay && (
          <image
            href={props.underlay} width={scene.width} height={scene.height} opacity={0.35}
            aria-hidden="true" pointerEvents="none" preserveAspectRatio="xMidYMid meet"
          />
        )}
        {!direct && !!props.grid && origin && spacing * z >= 5 && (
          <>
            <defs>
              <pattern
                id={id}
                x={origin.x}
                y={origin.y}
                width={spacing}
                height={spacing}
                patternUnits="userSpaceOnUse"
              >
                <path d={'M0 ' + spacing + 'V0H' + spacing} fill="none" stroke="#2e7cac48" strokeWidth={1 / z} />
              </pattern>
            </defs>
            <rect width={scene.width} height={scene.height} fill={'url(#' + id + ')'} pointerEvents="none" />
          </>
        )}
        {!direct && <MathInk scene={visible.scene} />}
        {direct && displayed && props.ink && <MathPreview target={props.ink} scene={visible.scene} />}
        {!initial && tool === 'select' && src.meta.has('axes') && (
          <AxisGrips
            source={visibleSource}
            output={visible}
            z={z}
            show={drill || (!direct && !selected.length)}
          />
        )}
        {tool === 'intersect' && magnet.targets().map((t) => {
          if (t.kind !== 'axis' || !t.edges.length) return null
          const { a, b } = t.edges[0]
          return (
            <g key={t.id} data-mid={t.id} data-part="body" aria-label={t.label} cursor="crosshair">
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={14 / z} pointerEvents="stroke" />
              {(hover === t.id || hits[0]?.id === t.id) && (
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#0d99ff" strokeWidth={1.6 / z} pointerEvents="none" />
              )}
            </g>
          )
        })}
        <MathGizmos
          source={src}
          output={visible}
          basis={output}
          z={z}
          selected={[...selected, ...hits.flatMap((h) => (h.id ? [h.id] : []))]}
          hover={focus ?? sample?.id ?? hover}
          mode={props.pointView?.mode}
          allow={allow}
          direct={!!direct}
          drill={drill}
          motions={motions}
          drivers={guides}
          picking={!!initial || !!holdPreview}
          tool={tool}
        />
        {locks && tool === 'select' && !initial && (
          <HoldOverlay output={visible} z={z} preview={!!holdPreview} view={locks} />
        )}
        {box && <rect {...box} fill="#0d99ff18" stroke="#0d99ff" strokeWidth={1 / z} pointerEvents="none" />}
        <Sketch tool={tool} hits={hits} cursor={cursor} output={output} z={z} />
        {pathLinks?.snap && <SnapOverlay snap={pathLinks.snap} z={z} />}
        {magnet.snap && cursor && (!invalid || magnet.snap.kind === 'border') && (
          <SnapOverlay snap={magnet.snap} z={z} />
        )}
      </svg>
      {highlight && (
        <span
          className="mc-point-tag"
          data-slot="point-spotlight"
          style={{ left: highlight.x * z, top: highlight.y * z + (highlight.y * z < 35 ? 24 : -24) }}
        >
          {focus}
        </span>
      )}
      {!skip && alternative && accept && (
        <EditProposal option={alternative} show={show} apply={accept} dismiss={stop} />
      )}
      {initial && (
        <PointSelection
          initial={initial}
          count={selected.length}
          output={output}
          source={src}
          z={z}
          done={done}
          cancel={cancelPick}
        />
      )}
      {!initial && !skip && !cursor && !alternative && tool === 'select' && fills && (
        <FillPicker
          live={positionPreview}
          ids={selected}
          mark={mark}
          source={src}
          output={output}
          z={z}
          open={expanded}
          expand={expand}
          preview={previewPosition}
          apply={apply}
        />
      )}
      {!initial && !skip && !cursor && !alternative && tool === 'select' && edges && (
        <EdgeRelations
          key={selected.join(',')}
          parts={edges}
          z={z}
          opened={expanded}
          set={expand}
          source={src}
          mark={mark}
          output={output}
          preview={previewPosition}
          apply={(dsl, ids) => {
            props.choices.reset(ids)
            const retained =
              edges.rule && !readSource(dsl).byId.has(edges.rule) ? [...new Set(edges.ids)] : selected
            void submitEdit(dsl, retained)
          }}
        />
      )}
      {!initial && !skip && !cursor && !alternative && tool === 'select' && group && (
        <GroupMotionPicker
          hold={hold}
          mark={mark}
          labels={props.labels}
          apply={(value) => (value.dsl === mark.dsl ? select(value.ids) : void apply(value))}
          preview={previewPosition}
          selected={selected}
          choices={props.choices}
          motions={motions}
          source={src}
          output={output}
          z={z}
          open={expanded}
          expand={expand}
          inspect={inspectDrive}
          focus={aim}
          more={addPoints}
        />
      )}
      {!initial && !skip && !cursor && !alternative && tool === 'select' && selectedPoint && (
        <MotionPicker
          pathLinks={pathLinks}
          hold={hold}
          m={selectedPoint}
          pick={selectPoint}
          more={addPoints}
          row={src.byId.get(selectedPoint.id)!}
          key={selectedPoint.id}
          source={src}
          output={output}
          mark={mark}
          proposal={positionPreview}
          preview={previewPosition}
          apply={(dsl) => void submitEdit(dsl, [selectedPoint.id])}
          z={z}
          drive={drive}
          open={expanded}
          expand={expand}
          direct={!!direct}
          choose={(name) => prefer(selectedPoint.id, name)}
          inspect={inspectDrive}
          highlight={spotlight}
          reset={(ids) => props.choices.reset(ids ?? [selectedPoint.id])}
          held={waitingForConstant?.ids[0] === selectedPoint.id}
          connect={(item) => {
            const held = waitingForConstant?.ids[0] === selectedPoint.id && waitingForConstant
            if (held) void submitEdit({ ...held, constant: item }, [selectedPoint.id], selectedPoint.id)
            else {
              prefer(selectedPoint.id, tr('변수 {0}', item.variable))
              void submitEdit(connectConstant(output.dsl, item), [selectedPoint.id])
            }
          }}
          rename={() => rename(selectedPoint.id)}
          edit={() => {
            const p = ins.points[selectedPoint.id]
            if (!p || !c) return
            if (direct) props.context({ x: 0, y: 0, hit: { ...c.world(p), id: selectedPoint.id }, ids: selected })
            else select(selectedPoint.sources.length ? selectedPoint.sources : selected)
          }}
        />
      )}
      {!initial && !skip && !cursor && !alternative && !expanded && tool === 'select' && gripHint.hint}
      {cursor && c && (
        <small
          className={'mc-coord' + (invalid ? ' mc-invalid' : '')}
          data-magnet={(!!magnet.snap && !invalid) || undefined}
          style={{
            left: Math.max(0, Math.min(cursor.x * z + 13, scene.width * z - (magnet.snap ? 160 : 72))),
            top: cursor.y * z + 18,
          }}
        >
          {magnet.snap && !invalid && <b>{snapCaption(magnet.snap)}</b>}
          {invalid ||
            (!magnet.snap && readout) ||
            [c.world(cursor).x, c.world(cursor).y].map((a) => +a.toFixed(2)).join(', ')}
        </small>
      )}
      {axis && frame && (
        <LabelInput
          key={renaming}
          left={centerOf(axis.box).x * z}
          top={centerOf(axis.box).y * z}
          width={scene.width * z}
          value={axis.value}
          done={(v) => {
            rename()
            if (v !== undefined && v !== axis.value) void apply(editAxisLabel(mark.dsl, axis, frame, scene, v))
          }}
        />
      )}
      {name && (
        <LabelInput
          key={name.id}
          left={target.x * z}
          top={target.y * z}
          width={scene.width * z}
          value={displayLabel(rowLabel(src, name))}
          done={(value) => {
            rename()
            if (value !== undefined && value !== displayLabel(rowLabel(src, name)))
              void apply({ dsl: updateLabel(mark.dsl, name.id, value), ids: [name.id] })
          }}
        />
      )}
    </div>
  )
}
function LabelInput({
  value,
  done,
  left,
  top,
  width,
}: {
  value: string
  done: (v?: string) => void
  left: number
  top: number
  width: number
}) {
  const [text, change] = useState(value)
  const size = Math.min(width, 360, Math.max(116, text.length * 10 + 48))
  const ended = useRef(false)
  const ok = (v?: string) => {
    if (!ended.current) {
      ended.current = true
      done(v)
    }
  }
  return (
    <input
      className="mc-inline"
      data-slot="math-label"
      aria-label={tr('작도 라벨 수정')}
      autoFocus
      value={text}
      placeholder={tr('A 또는 $x^2$')}
      autoComplete="off"
      spellCheck={false}
      onChange={(e) => change(e.target.value)}
      style={{
        left: Math.max(size / 2, Math.min(left, width - size / 2)),
        top,
        width: size,
      }}
      onFocus={(e) => e.target.select()}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onBlur={(e) => ok(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.nativeEvent.isComposing || e.keyCode === 229) return
        if (e.key === 'Enter') {
          e.preventDefault()
          ok(e.currentTarget.value)
        }
        if (e.key === 'Escape') {
          e.preventDefault()
          ok()
        }
      }}
    />
  )
}
