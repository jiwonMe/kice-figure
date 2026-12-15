import { useEffect, useRef, useState, type PointerEvent } from 'react'

type Point = { x: number; y: number }
type View = { zoom: number | null; pan: Point }
type StageEvent = PointerEvent<HTMLDivElement>
type Spot = { mid: Point; distance: number }
type Area = { x: number; y: number; w: number; h: number }
const clampZoom = (z: number) => Math.min(10, Math.max(0.05, z))
function coordinates(e: StageEvent) {
  const bounds = e.currentTarget.getBoundingClientRect()
  return { x: e.clientX - bounds.x, y: e.clientY - bounds.y }
}
// Board origin is 14 px above the centre to leave room for the tool dock.
function centered(p: Point, view: { w: number; h: number }) {
  return { x: p.x - view.w / 2, y: p.y - view.h / 2 + 14 }
}
function pair(touches: Map<number, Point>): Spot {
  const [a, b] = [...touches.values()]
  return {
    mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    distance: Math.max(5, Math.hypot(a.x - b.x, a.y - b.y)),
  }
}
function rectangle(a: Point, b: Point): Area {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) }
}
function same(a: View, b: View) {
  return a.zoom === b.zoom && a.pan.x === b.pan.x && a.pan.y === b.pan.y
}

export function useCanvasZoom(
  viewport: { w: number; h: number },
  camera: View,
  z: number,
  set: (v: View) => void,
) {
  const [history, save] = useState<View[]>([])
  const [holding, hold] = useState(false)
  const [region, outline] = useState<Area>()
  const pointers = useRef(new Map<number, Point>())
  const origin = useRef<{ pair: Spot; view: View; z: number; changed: boolean } | null>(null)
  const pending = useRef<number>(0)
  const prev = history.at(-1)
  const restore = prev
    ? () => {
        save((h) => h.slice(0, -1))
        set(prev)
      }
    : undefined
  function remember(v: View) {
    save((list) => (list.length && same(list[list.length - 1], v) ? list : [...list.slice(-11), v]))
  }
  function jump(v: View) {
    if (same(v, camera)) return
    remember(camera)
    set(v)
  }
  function reset() {
    save([])
    set({ zoom: null, pan: { x: 0, y: 0 } })
  }
  function gesture(e: StageEvent) {
    const a = coordinates(e)
    const smaller = e.altKey
    const cancel = () => outline(undefined)
    return {
      x: e.clientX,
      y: e.clientY,
      cancel,
      move: (_: number, _y: number, v: StageEvent) => outline(rectangle(a, coordinates(v))),
      finish: (_: number, _y: number, v: StageEvent) => {
        cancel()
        const { x, y, w, h } = rectangle(a, coordinates(v))
        if (Math.max(w, h) < 6) {
          const p = centered(a, viewport),
            zoom = clampZoom(z * (smaller || v.altKey ? 0.5 : 2))
          jump({
            zoom,
            pan: { x: p.x + ((camera.pan.x - p.x) * zoom) / z, y: p.y + ((camera.pan.y - p.y) * zoom) / z },
          })
          return
        }
        const p = centered({ x: x + w / 2, y: y + h / 2 }, viewport)
        const zoom = clampZoom(
          z *
            Math.min(
              Math.max(60, viewport.w - 70) / Math.max(1, w),
              Math.max(60, viewport.h - 154) / Math.max(1, h),
            ),
        )
        jump({ zoom, pan: { x: ((camera.pan.x - p.x) * zoom) / z, y: ((camera.pan.y - p.y) * zoom) / z } })
      },
    }
  }
  // The first touch can select or drag. Once a second contact arrives, cancel
  // the edit and consume all contacts until the gesture has completely ended.
  function beginTouch(e: StageEvent, cancel: () => void) {
    if (e.pointerType !== 'touch' || !e.currentTarget.contains(e.target as Node)) return false
    const points = pointers.current
    if (
      !points.size &&
      (!e.isPrimary || (e.target as Element).closest('button,input,textarea,[data-slot],.float'))
    )
      return false
    if (points.size > 1) return true
    points.set(e.pointerId, coordinates(e))
    e.currentTarget.setPointerCapture(e.pointerId)
    if (points.size < 2) return false
    e.preventDefault()
    cancel()
    origin.current = { pair: pair(points), view: camera, z, changed: false }
    return true
  }
  function touch(e: StageEvent, end = false) {
    if (e.pointerType !== 'touch') return false
    const points = pointers.current
    if (!points.has(e.pointerId)) return !!origin.current
    const start = origin.current
    if (!start) {
      if (end) points.delete(e.pointerId)
      else points.set(e.pointerId, coordinates(e))
      return false
    }
    if (points.size === 2) {
      points.set(e.pointerId, coordinates(e))
      const current = pair(points)
      const from = centered(start.pair.mid, viewport),
        to = centered(current.mid, viewport)
      const zoom = clampZoom((start.z * current.distance) / start.pair.distance)
      const pan = {
        x: to.x + ((start.view.pan.x - from.x) * zoom) / start.z,
        y: to.y + ((start.view.pan.y - from.y) * zoom) / start.z,
      }
      if (
        !start.changed &&
        (Math.abs(zoom - start.z) > 0.001 || Math.hypot(pan.x - start.view.pan.x, pan.y - start.view.pan.y) > 0.5)
      ) {
        start.changed = true
        remember(start.view)
      }
      if (start.changed) {
        cancelAnimationFrame(pending.current)
        if (end) set({ zoom, pan })
        else pending.current = requestAnimationFrame(() => set({ zoom, pan }))
      }
    }
    if (end) drop(e)
    return true
  }
  function drop(e: StageEvent) {
    if (!pointers.current.delete(e.pointerId)) return
    if (!pointers.current.size) origin.current = null
  }
  useEffect(() => {
    const clear = () => {
      hold(false)
      outline(undefined)
      pointers.current.clear()
      origin.current = null
      cancelAnimationFrame(pending.current)
    }
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('blur', clear)
      cancelAnimationFrame(pending.current)
    }
  }, [])
  return { restore, jump, reset, holding, hold, region, gesture, beginTouch, touch, drop }
}
