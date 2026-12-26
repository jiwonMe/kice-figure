import { inject, pageview, track } from '@vercel/analytics'
import { useEffect, useRef } from 'react'
import {
  elementType,
  elapsedGroup,
  eventValues,
  type Dimensions,
  type Metric,
  type EntryPoint,
} from '../../src/workspace/product-events'
import { hostedStudios } from '../../src/assistant/protocol'

const preference = 'kice-figure.analytics.off'
export const productionAnalytics = import.meta.env.PROD && hostedStudios.includes(location.origin)
export function privacySignal() {
  return (
    navigator.doNotTrack === '1' ||
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true
  )
}
let enabled = false
let installed = false
let pageSeen = false
const once = new Set<string>()
export function allowed() {
  if (!productionAnalytics || privacySignal()) return false
  try {
    return localStorage.getItem(preference) !== '1'
  } catch {
    return false
  }
}
export function initAnalytics() {
  enabled = allowed()
  if (!enabled) return
  try {
    if (!installed) {
      inject({
        mode: 'production',
        framework: 'react',
        disableAutoTrack: true,
        beforeSend: (event) => (enabled && allowed() ? { ...event, url: location.origin + '/' } : null),
      })
      installed = true
      window.addEventListener('storage', (e) => {
        if (e.key === preference || e.key === null) enabled = allowed()
      })
    }
    if (!pageSeen) {
      pageview({ route: '/', path: '/' })
      pageSeen = true
    }
  } catch {
    enabled = false
  }
}
export function allowAnalytics(on: boolean) {
  try {
    if (on) localStorage.removeItem(preference)
    else localStorage.setItem(preference, '1')
    initAnalytics()
    return enabled === on
  } catch {
    enabled = false
    return false
  }
}
export function metric<E extends Metric>(name: E, props: Dimensions<E>, oncePerPage = false) {
  if (!enabled || !allowed()) return
  try {
    const data = eventValues(name, props)
    if (!data) return
    const key = name + JSON.stringify(data)
    if (oncePerPage && once.has(key)) return
    // A blocked script leaves the SDK in queueing mode. Bound memory and
    // never re-send the backlog via a different endpoint.
    if ((window.vaq?.length ?? 0) > 60) return
    track(name, data)
    if (oncePerPage) once.add(key)
  } catch {
    /* analytics must never interrupt authoring */
  }
}
export function editorError(area: Dimensions<'Editor Error'>['area']) {
  metric('Editor Error', { area }, true)
}
export function workspaceEvent(action: Dimensions<'Workspace'>['action']) {
  metric('Workspace', { action }, true)
}

// Active time and one-time milestones exist only in this mounted tab.
// Opening several files in the background does not count as editing them.
export function useDocumentEvents(source: EntryPoint, active: boolean) {
  const stats = useRef({
    opened: false,
    edited: false,
    exported: false,
    editedExport: false,
    tools: new Set<string>(),
    elapsed: 0,
    since: undefined as number | undefined,
  })
  useEffect(() => {
    const d = stats.current
    function pause() {
      if (d.since !== undefined) d.elapsed += performance.now() - d.since
      d.since = undefined
    }
    function resume() {
      pause()
      if (active && !document.hidden) {
        d.since = performance.now()
        if (!d.opened) {
          metric('Document Open', { source })
          d.opened = true
        }
      }
    }
    resume()
    document.addEventListener('visibilitychange', resume)
    return () => {
      document.removeEventListener('visibilitychange', resume)
      pause()
    }
  }, [active, source])
  function edit(kind?: unknown) {
    const d = stats.current
    if (!d.opened) return
    if (!d.edited) {
      const elapsed = elapsedGroup(d.elapsed + (d.since === undefined ? 0 : performance.now() - d.since))
      metric('First Edit', { source, elapsed })
      d.edited = true
    }
    if (kind) {
      const tool = elementType(kind)
      if (!d.tools.has(tool)) {
        d.tools.add(tool)
        metric('Element Added', { source, tool })
      }
    }
  }
  function exported(format: 'json' | 'svg') {
    const d = stats.current
    if (!d.exported) {
      metric('First Export', { source, format })
      d.exported = true
    }
    if (d.edited && !d.editedExport) {
      metric('Export Edited', { source, format })
      d.editedExport = true
    }
  }
  return { edit, exported }
}
