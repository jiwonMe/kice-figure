import { memo, useLayoutEffect, useMemo, useRef } from 'react'
type Region = { id: string; d: string }
type Props = {
  paths: Region[]
  district?: boolean
  painting?: boolean
  selected: readonly string[]
  hover?: string
  strokes?: ReadonlySet<string>
  locked?: ReadonlySet<string>
}

/** The geometry changes with the camera, not with the pointer. Keep its
 * nodes mounted and only touch the attributes whose membership changes. */
export const RegionLayer = memo(function RegionLayer({
  paths,
  district,
  painting,
  selected,
  hover,
  strokes,
  locked,
}: Props) {
  const nodes = useMemo(() => new Map<string, SVGPathElement>(), [paths])
  const before = useRef<{ nodes: typeof nodes; groups: Map<string, ReadonlySet<string>> } | undefined>(undefined)
  const chosen = useMemo(() => new Set(selected), [selected])
  useLayoutEffect(() => {
    const groups = new Map<string, ReadonlySet<string>>([['active', chosen]])
    if (hover) groups.set('highlight', new Set([hover]))
    if (strokes) groups.set('stroke', strokes)
    if (locked) groups.set('protected', locked)
    const old = before.current?.nodes === nodes ? before.current.groups : undefined
    for (const [key, prev] of old ?? []) {
      const next = groups.get(key)
      if (next === prev) continue
      for (const id of prev) if (!next?.has(id)) nodes.get(id)?.removeAttribute('data-' + key)
    }
    for (const [key, ids] of groups) {
      const prev = old?.get(key)
      if (ids === prev) continue
      for (const id of ids) if (!prev?.has(id)) nodes.get(id)?.setAttribute('data-' + key, 'true')
    }
    before.current = { nodes, groups }
  })
  return useMemo(
    () =>
      paths.map((p) => (
        <path
          key={p.id}
          ref={(node) => {
            if (node) nodes.set(p.id, node)
            else nodes.delete(p.id)
          }}
          data-ms={district ? 'district' : 'region'}
          data-key={p.id}
          data-region-id={district ? undefined : p.id}
          data-paint-id={painting ? p.id : undefined}
          className="ms-zone"
          d={p.d}
          vectorEffect="non-scaling-stroke"
        />
      )),
    [paths, nodes, district, painting],
  )
})
