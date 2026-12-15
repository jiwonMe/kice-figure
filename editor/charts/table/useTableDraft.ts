import { useLayoutEffect, useRef, useState } from 'react'
import { apply, markPath, node, type Document, type Update } from '../../model'
import type { CommitChanges } from '../../canvas/useDropPreview'
import type { TableMark } from '../../../src/charts/table-types'

// Drawing can take longer than typing the next value. Always base a cell change
// on the most recent table, including edits for which SVG output is pending.
export function useTableDraft(source: Document, id: string, commit: CommitChanges) {
  type Draft = { source: Document; doc: Document }
  const current = useRef<Draft | undefined>(undefined)
  const [pending, show] = useState<Draft>()
  // Undo can restore the very same document object. Retire the draft when
  // its drawing arrives so going back never brings a stale value with it.
  useLayoutEffect(() => {
    if (pending && pending.source !== source) show(undefined)
    if (current.current && current.current.source !== source) current.current = undefined
  }, [source, pending])
  const doc = pending?.source === source ? pending.doc : source
  const update: Update = (changes, key) => {
    if (!changes.length) return
    const base = current.current?.source === source ? current.current.doc : source
    const draft = { source, doc: apply(base, changes) }
    const result = commit([[markPath(id), node(draft.doc, id)]], key)
    if (!result) return
    show(draft)
    current.current = draft
    void result.then((ok) => {
      if (current.current !== draft) return
      if (!ok) {
        current.current = undefined
        show(undefined)
      }
    })
  }
  return { doc, update, mark: node(doc, id) as TableMark }
}
