import { createContext, useContext, useId, useLayoutEffect, useSyncExternalStore } from 'react'

export type MixedNumbers = {
  range: readonly [number, number]
  shift: (delta: number, key?: string) => void
}
export type NumberField = {
  mixed?: MixedNumbers
  kind: 'number'
  value: number
  bounds: [number, number, number]
  change: (v: number, key?: string) => void
}
export type Field = { name: string } & (
  | NumberField
  | { kind: 'paint'; value: string; mixed?: boolean; change: (v: string, key?: string) => void }
  | { kind: 'text'; value: string; change: (v: string) => void }
  | { kind: 'choice'; value: string; choices: [string, string][]; change: (v: string) => void }
  | { kind: 'flag'; value: boolean; change: (v: boolean) => void }
)
export const keyOf = (q: { group: string; name: string }) => q.group + '\0' + q.name
export type SourceField = Field & { id: string; group: string }

/** One store per document. The inspector owns validation, dependent changes and
 * undo grouping. Its canvas controls only hold references while it is mounted.
 * A gesture can update hundreds of fields but needs just one notification. */
export function createPropertyStore() {
  const live = new Map<string, SourceField>()
  const favorites = new Map<string, string[]>()
  let show: (key: string) => void = () => {}
  let compact: boolean | undefined
  const listeners = new Set<() => void>()
  let revision = 0,
    scheduled = false
  function schedule() {
    if (scheduled) return
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      revision++
      for (const notify of listeners) notify()
    })
  }
  return {
    pinned: (scope: string) => favorites.get(scope) ?? [],
    pin(scope: string, key: string, toggle = true) {
      const pins = favorites.get(scope) ?? []
      favorites.set(
        scope,
        toggle && pins.includes(key)
          ? pins.filter((k) => k !== key)
          : [key, ...pins.filter((k) => k !== key)].slice(0, 3),
      )
      schedule()
    },
    setCompact(value: boolean) {
      compact = value
      schedule()
    },
    compact: () => compact,
    reveal: (key: string) => show(key),
    connect(action: typeof show) {
      show = action
      return () => {
        if (show === action) show = () => {}
      }
    },
    set(field: SourceField) {
      const previous = live.get(field.id)
      live.set(field.id, field)
      if (
        !previous ||
        previous.name !== field.name ||
        previous.kind !== field.kind ||
        previous.value !== field.value ||
        previous.group !== field.group ||
        (field.kind === 'number' &&
          previous.kind === 'number' &&
          (field.bounds.some((v, i) => v !== previous.bounds[i]) ||
            field.mixed?.range[0] !== previous.mixed?.range[0] ||
            field.mixed?.range[1] !== previous.mixed?.range[1])) ||
        (field.kind === 'paint' && previous.kind === 'paint' && field.mixed !== previous.mixed) ||
        (field.kind === 'choice' &&
          previous.kind === 'choice' &&
          JSON.stringify(previous.choices) !== JSON.stringify(field.choices))
      )
        schedule()
    },
    remove(id: string) {
      if (live.delete(id)) schedule()
    },
    subscribe(fn: () => void) {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
    version: () => revision,
    entries: () => Array.from(live.values()),
  }
}
export type PropertyStore = ReturnType<typeof createPropertyStore>
export const PropertySource = createContext<PropertyStore | null>(null)
export const PropertyGroup = createContext('')
export function useProperty(field: Field) {
  const id = useId()
  const store = useContext(PropertySource)
  const group = useContext(PropertyGroup)
  useLayoutEffect(() => {
    if (!store) return
    store.set({ ...field, group, id })
  })
  useLayoutEffect(
    () => () => {
      store?.remove(id)
    },
    [store, id],
  )
  return store ? () => store.reveal(keyOf({ group, name: field.name })) : undefined
}
export function useActiveProperties(store: PropertyStore) {
  useSyncExternalStore(store.subscribe, store.version)
  return store.entries()
}
