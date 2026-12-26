import { t } from '../i18n/index.js'
import type { CircuitInline, CircuitMark } from './circuit-types.js'
import { withoutOrphanEndpoints } from './circuit-edit.js'
import {
  componentSpan,
  distance,
  inlinePlacements,
  isTwoTerminal,
  placementSegment,
  wirePoints,
} from './circuit-geometry.js'
import type { Change, Path } from '../workspace/figure-path.js'
import { address, display, type Cell, type Sheet } from '../workspace/sheet.js'

type Entry = Cell & { path?: Path; ref?: 'node' | 'wire' | 'segment' | 'at' }
const fixed = (value: string): Entry => ({ value, locked: true })

export function wireParts(mark: CircuitMark, id: string) {
  return mark.components.filter((c): c is CircuitInline => 'wire' in c && c.wire === id)
}

// Neighbouring symbols and bends bound the interval the slider can travel.
// The centre must leave room for the complete body on either side.
export function inlineRange(mark: CircuitMark, part: CircuitInline) {
  const wire = mark.wires!.find((w) => w.id === part.wire)!
  const points = wirePoints(mark, wire)
  const cuts = inlinePlacements(points, wire, wireParts(mark, wire.id))
  const i = cuts.findIndex((cut) => cut.part.id === part.id)
  const { segment } = cuts[i]
  const length = distance(points[segment], points[segment + 1])
  const left = cuts[i - 1]?.segment === segment ? cuts[i - 1].end : 0
  const right = cuts[i + 1]?.segment === segment ? cuts[i + 1].start : length
  const half = componentSpan(part) / 2
  const center = (part.placement?.at ?? 0.5) * length
  const maxSpan = 2 * Math.min(center - left, right - center)
  return { segment, min: (left + half) / length, max: (right - half) / length, maxSpan }
}

export function removeCircuitWire(mark: CircuitMark, base: Path, id: string): Change[] {
  const wire = mark.wires?.find((w) => w.id === id)
  if (!wire) return []
  if (wireParts(mark, id).length) throw Error(t('도선 위의 소자를 먼저 옮기거나 삭제하세요.'))
  const wires = mark.wires!.filter((w) => w.id !== id)
  const nodes = withoutOrphanEndpoints({ ...mark, wires }, wire)
  const changes: Change[] = [[[...base, 'wires'], wires]]
  if (nodes.length !== mark.nodes.length) changes.push([[...base, 'nodes'], nodes])
  return changes
}

// Keep stable IDs read-only. Every terminal (including multi-port devices) is
// bound directly to its JSON field so a paste cannot flatten a route or label.
export function circuitSheets(mark: CircuitMark, base: Path) {
  const ids = new Set(mark.nodes.map((n) => n.id))
  const hosts = new Map(mark.wires?.map((w) => [w.id, w]))
  const mounted = mark.components.some((c) => 'wire' in c)
  function grid(headers: string[], rows: Entry[][]): Sheet {
    return {
      headers,
      rows,
      write({ row, col }, matrix) {
        const changes: Change[] = []
        const moved = new Map<number, CircuitInline>()
        matrix.forEach((line, dy) =>
          line.forEach((text, dx) => {
            const r = row + dy,
              c = col + dx,
              pos = address(r, c)
            const cell = rows[r]?.[c]
            if (!cell) throw Error(t('{0} 셀이 회로 표 범위를 벗어납니다.', pos))
            if (text === display(cell.value)) return
            if (!cell.path) throw Error(t('{0} 셀은 읽기 전용입니다.', pos))
            if (cell.ref === 'node' && !ids.has(text)) throw Error(t('{0}에 기존 접속점 ID를 입력하세요.', pos))
            const value = typeof cell.value === 'number' ? Number(text.trim()) : text
            if (typeof value === 'number' && (!text.trim() || !Number.isFinite(value)))
              throw Error(t('{0}에 유효한 숫자를 입력하세요.', pos))
            if (cell.ref && cell.ref !== 'node') {
              const i = Number(cell.path[1])
              const part = moved.get(i) ?? mark.components[i]
              if (!('wire' in part)) throw Error(t('{0}에 연결된 도선이 없습니다.', pos))
              if (cell.ref === 'wire') {
                if (!hosts.has(text)) throw Error(t('{0}에 기존 도선 ID를 입력하세요.', pos))
                moved.set(i, { ...part, wire: text })
              } else {
                if (cell.ref === 'segment' && (!Number.isInteger(value) || +value < 0))
                  throw Error(t('{0}에 0 이상의 구간 번호를 입력하세요.', pos))
                if (cell.ref === 'at' && (+value < 0 || +value > 1))
                  throw Error(t('{0}에 0과 1 사이의 위치를 입력하세요.', pos))
                moved.set(i, { ...part, placement: { ...part.placement, [cell.ref]: value } })
              }
            }
            // Blank object labels are legal and retain their formatting.
            const blankLabel = cell.path.at(-1) === 'label' && !text.trim()
            changes.push([[...base, ...cell.path], blankLabel ? { text: '' } : value])
          }),
        )
        // Validate the final arrangement once, so swapping two positions in
        // the same paste does not fail on a transient overlap.
        if (moved.size) {
          const next = { ...mark, components: mark.components.map((c, i) => moved.get(i) ?? c) }
          for (const id of new Set([...moved.values()].map((c) => c.wire))) {
            const wire = hosts.get(id)!
            try {
              inlinePlacements(wirePoints(mark, wire), wire, wireParts(next, id))
            } catch {
              throw Error(t('{0}의 구간과 위치를 확인하세요. 소자가 도선을 벗어나거나 겹칩니다.', id))
            }
          }
        }
        return changes
      },
    }
  }
  const nodes = grid(
    ['ID', 'X', 'Y'],
    mark.nodes.map((n, i) => [
      fixed(n.id),
      { value: n.x, path: ['nodes', i, 'x'] },
      { value: n.y, path: ['nodes', i, 'y'] },
    ]),
  )
  const components: Entry[][] = [],
    ports: Entry[][] = []
  mark.components.forEach((c, i) => {
    const path: Path = ['components', i]
    if ('from' in c || 'wire' in c) {
      let label: Entry = fixed('')
      if ('wire' in c || isTwoTerminal(c)) {
        label = typeof c.label === 'object'
          ? { value: c.label.text, path: [...path, 'label', 'text'] }
          : { value: c.label ?? '', path: [...path, 'label'] }
      }
      const row = [fixed(c.id), fixed(c.kind)]
      if ('wire' in c) {
        const wire = hosts.get(c.wire)!
        const segment = placementSegment(wirePoints(mark, wire), wire, c.placement)
        row.push(fixed(wire.from), fixed(wire.to), label,
          { value: c.wire, path: [...path, 'wire'], ref: 'wire' },
          { value: segment, path: [...path, 'placement', 'segment'], ref: 'segment' },
          { value: c.placement?.at ?? 0.5, path: [...path, 'placement', 'at'], ref: 'at' },
        )
      } else {
        row.push(
          { value: c.from, path: [...path, 'from'], ref: 'node' },
          { value: c.to, path: [...path, 'to'], ref: 'node' },
          label,
        )
        if (mounted) row.push(fixed(''), fixed(''), fixed(''))
      }
      components.push(row)
    }
    function port(key: string, value: string, field: Path) {
      ports.push([fixed(c.id), fixed(key), { value, path: [...path, ...field], ref: 'node' }])
    }
    if ('ports' in c) for (const [key, value] of Object.entries(c.ports)) port(key, value, ['ports', key])
    if ('tap' in c && c.tap) port('tap', c.tap, ['tap'])
    if ('terminal' in c) port('terminal', c.terminal, ['terminal'])
  })
  const wires = grid(
    ['ID', '시작', '끝'],
    (mark.wires ?? []).map((w, i) => [
      fixed(w.id),
      { value: w.from, path: ['wires', i, 'from'], ref: 'node' },
      { value: w.to, path: ['wires', i, 'to'], ref: 'node' },
    ]),
  )
  const extra = mounted ? ['도선', '구간 (0부터)', '위치 (0~1)'] : []
  return {
    소자: grid(['ID', '종류', '시작', '끝', '라벨', ...extra], components),
    단자: grid(['소자', '단자', '접속점'], ports),
    접속점: nodes,
    도선: wires,
  }
}
