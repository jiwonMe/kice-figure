import type { Point } from '../src/workspace/sheet'

// This is transient view state for one open file. It is deliberately separate
// from the document, undo history and drafts.
export type AssetMemory = { query?: string; group?: string; closed?: Set<string>; top?: number }
export type PanelMemory = {
  assets?: boolean
  catalog: AssetMemory
  closed?: Set<string>
  search?: string | null
  data?: { id: string; focus?: string; active: boolean }
  inspector?: InspectorPages
}
/** Only retain the active layer's inspector. Namespacing by section path
 * keeps identical headings in two nested groups independent. */
export type PropertyPage = {
  top: number
  expanded: Map<string, boolean>
  sheets: Map<string, { anchor: Point; focus: Point }>
}

export function propertyPage(): PropertyPage {
  return { top: 0, expanded: new Map(), sheets: new Map() }
}

export function inspectorPages(key: string) {
  return {
    key,
    properties: propertyPage(),
    data: propertyPage(),
    pendingText: new Map<string, { source: string; text: string }>(),
  }
}
export type InspectorPages = ReturnType<typeof inspectorPages>
