// This is transient view state for one open file. It is deliberately separate
// from the document, undo history and drafts.
export type AssetMemory = { query?: string; group?: string; closed?: Set<string>; top?: number }
export type PanelMemory = {
  assets?: boolean
  catalog: AssetMemory
  closed?: Set<string>
  search?: string | null
  data?: { id: string; focus?: string; active: boolean }
}
